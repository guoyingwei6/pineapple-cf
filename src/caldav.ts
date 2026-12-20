import { stripEtag } from "./auth";
import { SqliteDb } from "./db";
import { MAX_TEXT_BODY_BYTES, readJsonObject, readTextWithLimit, safeDecodeURIComponent } from "./http";
import {
  extractAllTagTexts,
  extractCompFilter,
  extractCompNames,
  extractTagText,
  extractTimeRange,
  hasXmlTag,
  xmlEscape,
  xmlResponse,
} from "./xml";

const CALDAV_ALLOW = "OPTIONS, GET, HEAD, PUT, DELETE, PROPFIND, PROPPATCH, MKCOL, REPORT";
const CALDAV_HEADER = "1, 2, 3, access-control, calendar-access, extended-mkcol";
const MULTISTATUS_OPEN =
  '<D:multistatus xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav" xmlns:CS="http://calendarserver.org/ns/" xmlns:A="http://apple.com/ns/ical/">';
const OWNER_PRIVILEGES_REPORTS_XML = `        <D:owner><D:href>/dav/principals/user/</D:href></D:owner>
        <D:current-user-privilege-set>
          <D:privilege><D:all/></D:privilege>
          <D:privilege><D:read/></D:privilege>
          <D:privilege><D:write/></D:privilege>
          <D:privilege><D:write-content/></D:privilege>
          <D:privilege><D:write-properties/></D:privilege>
          <D:privilege><D:bind/></D:privilege>
          <D:privilege><D:unbind/></D:privilege>
        </D:current-user-privilege-set>
        <D:supported-report-set>
          <D:supported-report><D:report><C:calendar-multiget/></D:report></D:supported-report>
          <D:supported-report><D:report><C:calendar-query/></D:report></D:supported-report>
          <D:supported-report><D:report><D:sync-collection/></D:report></D:supported-report>
        </D:supported-report-set>`;
const encoder = new TextEncoder();

interface CalCollectionRow {
  id: string;
  slug: string;
  display_name: string;
  description: string;
  color: string;
  components: string;
  ctag: number;
  created_at: number;
  updated_at: number;
}

interface CalItemRow {
  id: string;
  collection_slug: string;
  href_name: string;
  uid: string;
  component_type: string;
  ical_data: string;
  etag: string;
  dtstart: string | null;
  dtend: string | null;
  summary: string;
  created_at: number;
  updated_at: number;
}

interface CalChangeRow {
  seq: number;
  href_name: string;
  deleted: number;
}

function normalizeSlug(raw: string): string | null {
  const decoded = safeDecodeURIComponent(raw);
  if (decoded === null) return null;
  const s = decoded.trim();
  return s && /^[a-zA-Z0-9._@-]+$/.test(s) && s !== "." && s !== ".." ? s : null;
}

const FLOATING_TZ_PAD_MS = 14 * 3600_000;

function formatUtcCompact(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
}

function normalizeIcalDate(raw: string | undefined, tzid?: string): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[^0-9TZ]/gi, "").toUpperCase();
  if (!digits) return null;
  if (digits.length === 8) return `${digits}T000000Z`;
  if (digits.endsWith("Z")) return digits;

  const m = digits.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/);
  if (!m) return digits;

  if (tzid) {
    try {
      const y = Number(m[1]);
      const mo = Number(m[2]);
      const d = Number(m[3]);
      const h = Number(m[4]);
      const mi = Number(m[5]);
      const s = Number(m[6]);
      const guess = Date.UTC(y, mo - 1, d, h, mi, s);
      const fmt = new Intl.DateTimeFormat("en-US", {
        timeZone: tzid,
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      const parts = fmt.formatToParts(new Date(guess));
      const getPart = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
      const tzAsUtc = Date.UTC(
        getPart("year"),
        getPart("month") - 1,
        getPart("day"),
        getPart("hour") % 24,
        getPart("minute"),
        getPart("second"),
      );
      return formatUtcCompact(guess - (tzAsUtc - guess));
    } catch {
      // Non-IANA or unsupported TZID: keep floating rather than forcing UTC.
    }
  }
  return digits;
}

function parseIcalCompactMs(raw: string | null): { ms: number; floating: boolean } | null {
  if (!raw) return null;
  const m = raw.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/i);
  if (!m) return null;
  const hasTime = m[4] !== undefined;
  const ms = Date.UTC(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    hasTime ? Number(m[4]) : 0,
    hasTime ? Number(m[5]) : 0,
    hasTime ? Number(m[6]) : 0,
  );
  return { ms, floating: hasTime && !m[7] };
}

function parseIcalMeta(ical: string, fallbackHref: string): {
  uid: string;
  componentType: string;
  dtstart: string | null;
  dtend: string | null;
  summary: string;
} {
  const unfolded = ical.replace(/\r?\n[ \t]/g, "");
  const lines = unfolded.split(/\r?\n/);

  let uid = "";
  let summary = "";
  let dtstart: string | null = null;
  let dtend: string | null = null;
  let due: string | null = null;
  let hasVEvent = false;
  let hasVTodo = false;
  const stack: string[] = [];

  for (const line of lines) {
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    const rawKeyPart = line.slice(0, colon);
    const keyName = rawKeyPart.split(";")[0].toUpperCase();
    const value = line.slice(colon + 1).trim();

    if (keyName === "BEGIN") {
      const comp = value.toUpperCase();
      stack.push(comp);
      if (comp === "VEVENT") hasVEvent = true;
      if (comp === "VTODO") hasVTodo = true;
      continue;
    }
    if (keyName === "END") {
      stack.pop();
      continue;
    }

    const cur = stack[stack.length - 1];
    if (cur !== "VEVENT" && cur !== "VTODO") continue;

    const tzMatch = rawKeyPart.match(/;TZID=([^;:]+)/i);
    const tzid = tzMatch ? tzMatch[1].replace(/^"|"$/g, "").trim() : undefined;

    if (keyName === "UID" && !uid) {
      uid = value;
    } else if (keyName === "SUMMARY" && !summary) {
      summary = value;
    } else if (keyName === "DTSTART" && !dtstart) {
      dtstart = normalizeIcalDate(value, tzid);
    } else if (keyName === "DTEND" && !dtend) {
      dtend = normalizeIcalDate(value, tzid);
    } else if (keyName === "DUE" && !due) {
      due = normalizeIcalDate(value, tzid);
    }
  }

  return {
    uid: uid || fallbackHref.replace(/\.ics$/i, ""),
    componentType: hasVTodo && !hasVEvent ? "VTODO" : "VEVENT",
    dtstart,
    dtend: dtend ?? due,
    summary,
  };
}

function matchesTimeRange(item: CalItemRow, range: { start?: string; end?: string } | null): boolean {
  if (!range) return true;
  if (/\bRRULE:/i.test(item.ical_data)) return true;
  const itemStart = parseIcalCompactMs(item.dtstart ?? item.dtend);
  const itemEnd = parseIcalCompactMs(item.dtend ?? item.dtstart);
  if (!itemStart || !itemEnd) return true;

  const rStart = parseIcalCompactMs(normalizeIcalDate(range.start));
  const rEnd = parseIcalCompactMs(normalizeIcalDate(range.end));
  const itemStartMs = itemStart.floating ? itemStart.ms - FLOATING_TZ_PAD_MS : itemStart.ms;
  const itemEndMs = itemEnd.floating ? itemEnd.ms + FLOATING_TZ_PAD_MS : itemEnd.ms;
  if (rStart && itemEndMs < rStart.ms) return false;
  if (rEnd && itemStartMs > rEnd.ms) return false;
  return true;
}

function renderCollectionXml(col: CalCollectionRow, maxSeq: number): string {
  const href = `/dav/calendars/user/${encodeURIComponent(col.slug)}/`;
  const comps = col.components
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean)
    .map((c) => `<C:comp name="${xmlEscape(c)}"/>`)
    .join("");

  return `  <D:response>
    <D:href>${href}</D:href>
    <D:propstat>
      <D:prop>
        <D:resourcetype><D:collection/><C:calendar/></D:resourcetype>
        <D:displayname>${xmlEscape(col.display_name)}</D:displayname>
        <C:calendar-description>${xmlEscape(col.description)}</C:calendar-description>
        <A:calendar-color>${xmlEscape(col.color)}</A:calendar-color>
        <CS:getctag>${col.ctag}</CS:getctag>
        <D:sync-token>http://pineapple-cf/sync/${maxSeq}</D:sync-token>
        <C:supported-calendar-component-set>${comps}</C:supported-calendar-component-set>
        <C:schedule-calendar-transp><C:opaque/></C:schedule-calendar-transp>
        <D:current-user-principal><D:href>/dav/principals/user/</D:href></D:current-user-principal>
${OWNER_PRIVILEGES_REPORTS_XML}
      </D:prop>
      <D:status>HTTP/1.1 200 OK</D:status>
    </D:propstat>
  </D:response>`;
}

function renderItemXml(item: CalItemRow, includeData: boolean): string {
  const href = `/dav/calendars/user/${encodeURIComponent(item.collection_slug)}/${encodeURIComponent(item.href_name)}`;
  const byteLen = encoder.encode(item.ical_data).byteLength;
  const calDataTag = includeData ? `\n        <C:calendar-data>${xmlEscape(item.ical_data)}</C:calendar-data>` : "";
  return `  <D:response>
    <D:href>${href}</D:href>
    <D:propstat>
      <D:prop>
        <D:resourcetype/>
        <D:getetag>"${xmlEscape(item.etag)}"</D:getetag>
        <D:getcontenttype>text/calendar; charset=utf-8</D:getcontenttype>
        <D:getcontentlength>${byteLen}</D:getcontentlength>${calDataTag}
      </D:prop>
      <D:status>HTTP/1.1 200 OK</D:status>
    </D:propstat>
  </D:response>`;
}

async function getMaxSeq(db: SqliteDb, slug: string): Promise<number> {
  const row = await db
    .prepare("SELECT COALESCE(MAX(seq), 0) AS max_seq FROM cal_changes WHERE collection_slug = ?")
    .bind(slug)
    .first<{ max_seq: number }>();
  return row?.max_seq ?? 0;
}

async function fetchCalItemsByHrefs(
  db: SqliteDb,
  slug: string,
  hrefNames: string[],
): Promise<Map<string, CalItemRow>> {
  const unique = [...new Set(hrefNames.filter(Boolean))];
  const map = new Map<string, CalItemRow>();
  for (let i = 0; i < unique.length; i += 400) {
    const chunk = unique.slice(i, i + 400);
    const placeholders = chunk.map(() => "?").join(",");
    const { results } = await db
      .prepare(`SELECT * FROM cal_items WHERE collection_slug = ? AND href_name IN (${placeholders})`)
      .bind(slug, ...chunk)
      .all<CalItemRow>();
    for (const row of results) {
      map.set(row.href_name, row);
    }
  }
  return map;
}

/** Handles Apple Calendar (VEVENT) and Reminders (VTODO) CalDAV protocol routes. */
export async function handleCalDAV(request: Request, db: SqliteDb, authUser: string, url: URL): Promise<Response> {
  const method = request.method.toUpperCase();
  const path = url.pathname;
  const depth = request.headers.get("Depth") ?? "1";
  const now = Math.floor(Date.now() / 1000);

  if (method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: {
        DAV: CALDAV_HEADER,
        Allow: CALDAV_ALLOW,
      },
    });
  }

  // Root / /dav discovery
  if ((path === "/" || path === "/dav" || path === "/dav/") && method === "PROPFIND") {
    const body = `${MULTISTATUS_OPEN}
  <D:response>
    <D:href>${xmlEscape(path === "/" ? "/" : "/dav/")}</D:href>
    <D:propstat>
      <D:prop>
        <D:resourcetype><D:collection/></D:resourcetype>
        <D:current-user-principal><D:href>/dav/principals/user/</D:href></D:current-user-principal>
      </D:prop>
      <D:status>HTTP/1.1 200 OK</D:status>
    </D:propstat>
  </D:response>
</D:multistatus>`;
    return xmlResponse(body, 207, { DAV: CALDAV_HEADER });
  }

  // Principal discovery
  if (/^\/dav\/principals\/(?:user\/?)?$/.test(path) && method === "PROPFIND") {
    const user = authUser || "user";
    const mailAddr = `${user}@${url.hostname}`;
    const body = `${MULTISTATUS_OPEN}
  <D:response>
    <D:href>/dav/principals/user/</D:href>
    <D:propstat>
      <D:prop>
        <D:resourcetype><D:collection/><D:principal/></D:resourcetype>
        <D:displayname>${xmlEscape(user)}</D:displayname>
        <D:current-user-principal><D:href>/dav/principals/user/</D:href></D:current-user-principal>
        <D:principal-URL><D:href>/dav/principals/user/</D:href></D:principal-URL>
        <D:principal-collection-set><D:href>/dav/principals/</D:href></D:principal-collection-set>
        <C:calendar-home-set><D:href>/dav/calendars/user/</D:href></C:calendar-home-set>
        <C:calendar-user-address-set>
          <D:href>mailto:${xmlEscape(mailAddr)}</D:href>
          <D:href>/dav/principals/user/</D:href>
        </C:calendar-user-address-set>
        <CS:email-address-set>
          <CS:email-address>${xmlEscape(mailAddr)}</CS:email-address>
        </CS:email-address-set>
        <D:current-user-privilege-set>
          <D:privilege><D:all/></D:privilege>
          <D:privilege><D:read/></D:privilege>
          <D:privilege><D:write/></D:privilege>
        </D:current-user-privilege-set>
        <D:supported-report-set>
          <D:supported-report><D:report><C:calendar-multiget/></D:report></D:supported-report>
          <D:supported-report><D:report><C:calendar-query/></D:report></D:supported-report>
          <D:supported-report><D:report><D:sync-collection/></D:report></D:supported-report>
        </D:supported-report-set>
      </D:prop>
      <D:status>HTTP/1.1 200 OK</D:status>
    </D:propstat>
  </D:response>
</D:multistatus>`;
    return xmlResponse(body, 207, { DAV: CALDAV_HEADER });
  }

  // Calendar home-set
  if (/^\/dav\/calendars\/(?:user\/?)?$/.test(path) && method === "PROPFIND") {
    const responses: string[] = [
      `  <D:response>
    <D:href>/dav/calendars/user/</D:href>
    <D:propstat>
      <D:prop>
        <D:resourcetype><D:collection/></D:resourcetype>
        <D:displayname>Calendars</D:displayname>
        <D:current-user-principal><D:href>/dav/principals/user/</D:href></D:current-user-principal>
${OWNER_PRIVILEGES_REPORTS_XML}
      </D:prop>
      <D:status>HTTP/1.1 200 OK</D:status>
    </D:propstat>
  </D:response>`,
    ];
    if (depth !== "0") {
      const { results: cols } = await db
        .prepare("SELECT * FROM cal_collections ORDER BY created_at ASC")
        .all<CalCollectionRow>();
      const { results: seqs } = await db
        .prepare("SELECT collection_slug, MAX(seq) AS max_seq FROM cal_changes GROUP BY collection_slug")
        .all<{ collection_slug: string; max_seq: number }>();
      const seqMap = new Map(seqs.map((s) => [s.collection_slug, s.max_seq]));
      for (const col of cols) {
        responses.push(renderCollectionXml(col, seqMap.get(col.slug) ?? 0));
      }
    }
    return xmlResponse(`${MULTISTATUS_OPEN}\n${responses.join("\n")}\n</D:multistatus>`, 207, { DAV: CALDAV_HEADER });
  }

  // Collection /dav/calendars/user/<slug>/
  const colMatch = path.match(/^\/dav\/calendars\/user\/([^/]+)\/?$/);
  if (colMatch) {
    const slug = normalizeSlug(colMatch[1]);
    if (!slug) return new Response("Invalid collection name", { status: 400 });

    if (method === "MKCOL" || method === "MKCALENDAR") {
      const existing = await db
        .prepare("SELECT id FROM cal_collections WHERE slug = ?")
        .bind(slug)
        .first<{ id: string }>();
      if (existing) return new Response("Already exists", { status: 405 });

      const bodyRes = await readTextWithLimit(request, MAX_TEXT_BODY_BYTES);
      if (!bodyRes.ok) return new Response("Payload Too Large", { status: 413 });
      const body = bodyRes.text;
      const displayName = extractTagText(body, "displayname") || slug;
      const color = extractTagText(body, "calendar-color") || "#007AFF";
      const description = extractTagText(body, "calendar-description") || "";
      const comps = extractCompNames(body);
      const components = comps.length > 0 ? comps.join(",") : "VEVENT";

      await db
        .prepare(
          `INSERT INTO cal_collections (id, slug, display_name, description, color, components, ctag, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        )
        .bind(crypto.randomUUID(), slug, displayName, description, color, components, now, now)
        .run();
      return new Response(null, { status: 201 });
    }

    const col = await db
      .prepare("SELECT * FROM cal_collections WHERE slug = ?")
      .bind(slug)
      .first<CalCollectionRow>();
    if (!col) return new Response("Collection not found", { status: 404 });

    if (method === "PROPPATCH") {
      const bodyRes = await readTextWithLimit(request, MAX_TEXT_BODY_BYTES);
      if (!bodyRes.ok) return new Response("Payload Too Large", { status: 413 });
      const body = bodyRes.text;
      const displayName = extractTagText(body, "displayname") ?? col.display_name;
      const color = extractTagText(body, "calendar-color") ?? col.color;
      const description = extractTagText(body, "calendar-description") ?? col.description;
      await db
        .prepare("UPDATE cal_collections SET display_name = ?, color = ?, description = ?, ctag = ctag + 1, updated_at = ? WHERE slug = ?")
        .bind(displayName, color, description, now, slug)
        .run();
      const resBody = `${MULTISTATUS_OPEN}
  <D:response>
    <D:href>/dav/calendars/user/${encodeURIComponent(slug)}/</D:href>
    <D:propstat>
      <D:prop><D:displayname/><A:calendar-color/><C:calendar-description/></D:prop>
      <D:status>HTTP/1.1 200 OK</D:status>
    </D:propstat>
  </D:response>
</D:multistatus>`;
      return xmlResponse(resBody, 207, { DAV: CALDAV_HEADER });
    }

    if (method === "DELETE") {
      if (slug === "calendar" || slug === "reminders") {
        return new Response("Cannot delete default collection", { status: 403 });
      }
      await db.batch([
        db.prepare("DELETE FROM cal_items WHERE collection_slug = ?").bind(slug),
        db.prepare("DELETE FROM cal_changes WHERE collection_slug = ?").bind(slug),
        db.prepare("DELETE FROM cal_collections WHERE slug = ?").bind(slug),
      ]);
      return new Response(null, { status: 204 });
    }

    if (method === "PROPFIND") {
      const bodyRes = await readTextWithLimit(request, MAX_TEXT_BODY_BYTES);
      if (!bodyRes.ok) return new Response("Payload Too Large", { status: 413 });
      const body = bodyRes.text;
      const includeData = hasXmlTag(body, "calendar-data") || hasXmlTag(body, "allprop");
      const maxSeq = await getMaxSeq(db, slug);
      const responses = [renderCollectionXml(col, maxSeq)];
      if (depth !== "0") {
        const { results } = await db
          .prepare("SELECT * FROM cal_items WHERE collection_slug = ? ORDER BY updated_at DESC")
          .bind(slug)
          .all<CalItemRow>();
        for (const item of results) {
          responses.push(renderItemXml(item, includeData));
        }
      }
      return xmlResponse(`${MULTISTATUS_OPEN}\n${responses.join("\n")}\n</D:multistatus>`, 207, { DAV: CALDAV_HEADER });
    }

    if (method === "REPORT") {
      const bodyRes = await readTextWithLimit(request, MAX_TEXT_BODY_BYTES);
      if (!bodyRes.ok) return new Response("Payload Too Large", { status: 413 });
      const body = bodyRes.text;
      const includeData = hasXmlTag(body, "calendar-data") || hasXmlTag(body, "allprop") || !hasXmlTag(body, "prop");

      if (hasXmlTag(body, "calendar-multiget")) {
        const prefix = `/dav/calendars/user/${slug}/`;
        const hrefs = extractAllTagTexts(body, "href");
        const targets = hrefs.map((rawHref) => {
          const decoded = safeDecodeURIComponent(rawHref);
          if (decoded === null) return { rawHref, name: null as string | null };
          const name = decoded.startsWith(prefix) ? decoded.slice(prefix.length) : decoded.split("/").pop() ?? "";
          return { rawHref, name };
        });
        const byHref = await fetchCalItemsByHrefs(
          db,
          slug,
          targets.map((t) => t.name ?? ""),
        );

        const responses: string[] = [];
        for (const { rawHref, name } of targets) {
          const item = name ? byHref.get(name) : undefined;
          if (item) {
            responses.push(renderItemXml(item, includeData));
          } else {
            responses.push(
              `  <D:response><D:href>${xmlEscape(rawHref)}</D:href><D:status>HTTP/1.1 404 Not Found</D:status></D:response>`,
            );
          }
        }
        return xmlResponse(`${MULTISTATUS_OPEN}\n${responses.join("\n")}\n</D:multistatus>`, 207, { DAV: CALDAV_HEADER });
      }

      if (hasXmlTag(body, "sync-collection")) {
        const tokenText = extractTagText(body, "sync-token") ?? "";
        const m = tokenText.match(/\/sync\/(\d+)$/);
        const sinceSeq = m ? Number(m[1]) : 0;
        const maxSeq = await getMaxSeq(db, slug);

        const responses: string[] = [];
        if (sinceSeq <= 0) {
          const { results } = await db
            .prepare("SELECT * FROM cal_items WHERE collection_slug = ?")
            .bind(slug)
            .all<CalItemRow>();
          for (const item of results) {
            responses.push(renderItemXml(item, includeData));
          }
        } else {
          const { results: changes } = await db
            .prepare("SELECT seq, href_name, deleted FROM cal_changes WHERE collection_slug = ? AND seq > ? ORDER BY seq ASC")
            .bind(slug, sinceSeq)
            .all<CalChangeRow>();
          const latestState = new Map<string, number>();
          for (const ch of changes) {
            latestState.set(ch.href_name, ch.deleted);
          }
          if (latestState.size > 0) {
            const liveNames = [...latestState.entries()].filter(([, deleted]) => !deleted).map(([name]) => name);
            const itemMap = await fetchCalItemsByHrefs(db, slug, liveNames);
            for (const [hrefName, deleted] of latestState) {
              const item = itemMap.get(hrefName);
              if (deleted || !item) {
                const href = `/dav/calendars/user/${encodeURIComponent(slug)}/${encodeURIComponent(hrefName)}`;
                responses.push(
                  `  <D:response><D:href>${href}</D:href><D:status>HTTP/1.1 404 Not Found</D:status></D:response>`,
                );
              } else {
                responses.push(renderItemXml(item, includeData));
              }
            }
          }
        }

        const inner = responses.length ? `${responses.join("\n")}\n` : "";
        return xmlResponse(
          `${MULTISTATUS_OPEN}\n${inner}  <D:sync-token>http://pineapple-cf/sync/${maxSeq}</D:sync-token>\n</D:multistatus>`,
          207,
          { DAV: CALDAV_HEADER },
        );
      }

      // Default: calendar-query
      const compFilters = extractCompFilter(body);
      const timeRange = extractTimeRange(body);
      const { results } = await db
        .prepare("SELECT * FROM cal_items WHERE collection_slug = ?")
        .bind(slug)
        .all<CalItemRow>();

      const responses: string[] = [];
      for (const item of results) {
        if (compFilters.length > 0 && !compFilters.includes(item.component_type.toUpperCase())) continue;
        if (!matchesTimeRange(item, timeRange)) continue;
        responses.push(renderItemXml(item, includeData));
      }
      return xmlResponse(`${MULTISTATUS_OPEN}\n${responses.join("\n")}\n</D:multistatus>`, 207, { DAV: CALDAV_HEADER });
    }

    return new Response("Method Not Allowed", { status: 405, headers: { Allow: CALDAV_ALLOW } });
  }

  // Item /dav/calendars/user/<slug>/<href_name>
  const itemMatch = path.match(/^\/dav\/calendars\/user\/([^/]+)\/([^/]+)$/);
  if (itemMatch) {
    const slug = normalizeSlug(itemMatch[1]);
    const hrefName = normalizeSlug(itemMatch[2]);
    if (!slug || !hrefName) return new Response("Invalid item path", { status: 400 });

    const col = await db
      .prepare("SELECT slug FROM cal_collections WHERE slug = ?")
      .bind(slug)
      .first<{ slug: string }>();
    if (!col) return new Response("Collection not found", { status: 404 });

    const existing = await db
      .prepare("SELECT * FROM cal_items WHERE collection_slug = ? AND href_name = ?")
      .bind(slug, hrefName)
      .first<CalItemRow>();

    if (method === "GET" || method === "HEAD") {
      if (!existing) return new Response("Not Found", { status: 404 });
      return new Response(method === "HEAD" ? null : existing.ical_data, {
        status: 200,
        headers: {
          "Content-Type": `text/calendar; charset=utf-8; component=${existing.component_type}`,
          ETag: `"${existing.etag}"`,
        },
      });
    }

    if (method === "PUT") {
      const ifNoneMatch = request.headers.get("If-None-Match");
      const ifMatch = request.headers.get("If-Match");
      if (ifNoneMatch?.trim() === "*" && existing) {
        return new Response("Precondition Failed", { status: 412 });
      }
      if (ifMatch) {
        const expected = stripEtag(ifMatch);
        if (!existing || (expected !== "*" && expected !== existing.etag)) {
          return new Response("Precondition Failed", { status: 412 });
        }
      }

      const bodyRes = await readTextWithLimit(request, MAX_TEXT_BODY_BYTES);
      if (!bodyRes.ok) return new Response("Payload Too Large", { status: 413 });
      const icalData = bodyRes.text;
      if (!/BEGIN:VCALENDAR/i.test(icalData)) {
        return new Response("Invalid iCalendar payload", { status: 400 });
      }
      const meta = parseIcalMeta(icalData, hrefName);
      const newEtag = crypto.randomUUID();
      const id = existing?.id ?? crypto.randomUUID();

      await db.batch([
        db
          .prepare(
            `INSERT INTO cal_items (
               id, collection_slug, href_name, uid, component_type, ical_data, etag, dtstart, dtend, summary, created_at, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(collection_slug, href_name) DO UPDATE SET
               uid = excluded.uid,
               component_type = excluded.component_type,
               ical_data = excluded.ical_data,
               etag = excluded.etag,
               dtstart = excluded.dtstart,
               dtend = excluded.dtend,
               summary = excluded.summary,
               updated_at = excluded.updated_at`,
          )
          .bind(id, slug, hrefName, meta.uid, meta.componentType, icalData, newEtag, meta.dtstart, meta.dtend, meta.summary, now, now),
        db
          .prepare("UPDATE cal_collections SET ctag = ctag + 1, updated_at = ? WHERE slug = ?")
          .bind(now, slug),
        db
          .prepare("INSERT INTO cal_changes (collection_slug, href_name, deleted, created_at) VALUES (?, ?, 0, ?)")
          .bind(slug, hrefName, now),
      ]);

      return new Response(null, { status: existing ? 204 : 201, headers: { ETag: `"${newEtag}"` } });
    }

    if (method === "DELETE") {
      if (!existing) return new Response("Not Found", { status: 404 });
      const ifMatch = request.headers.get("If-Match");
      if (ifMatch && stripEtag(ifMatch) !== "*" && stripEtag(ifMatch) !== existing.etag) {
        return new Response("Precondition Failed", { status: 412 });
      }
      await db.batch([
        db.prepare("DELETE FROM cal_items WHERE id = ?").bind(existing.id),
        db.prepare("UPDATE cal_collections SET ctag = ctag + 1, updated_at = ? WHERE slug = ?").bind(now, slug),
        db
          .prepare("INSERT INTO cal_changes (collection_slug, href_name, deleted, created_at) VALUES (?, ?, 1, ?)")
          .bind(slug, hrefName, now),
      ]);
      return new Response(null, { status: 204 });
    }

    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "OPTIONS, GET, HEAD, PUT, DELETE" } });
  }

  return new Response("Not Found", { status: 404 });
}

/** Manages CalDAV collections over HTTP JSON so users can add/remove calendars and reminder lists from PWA/API. */
export async function handleCalendarsApi(request: Request, db: SqliteDb, url: URL): Promise<Response> {
  const path = url.pathname;
  const method = request.method.toUpperCase();
  const now = Math.floor(Date.now() / 1000);

  if (path === "/api/calendars") {
    if (method === "GET") {
      const { results } = await db
        .prepare("SELECT * FROM cal_collections ORDER BY created_at ASC")
        .all<CalCollectionRow>();
      return Response.json({ calendars: results });
    }

    if (method === "POST") {
      const parsed = await readJsonObject(request, MAX_TEXT_BODY_BYTES);
      if (!parsed.ok) return Response.json({ error: parsed.error }, { status: parsed.status });
      const body = parsed.data;

      const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
      if (!displayName) return Response.json({ error: "displayName is required" }, { status: 400 });

      const typeRaw = typeof body.type === "string" ? body.type.trim().toUpperCase() : "VEVENT";
      if (typeRaw !== "VEVENT" && typeRaw !== "VTODO") {
        return Response.json({ error: "type must be VEVENT or VTODO" }, { status: 400 });
      }

      const rawSlug = typeof body.slug === "string" && body.slug.trim()
        ? body.slug
        : `${typeRaw === "VTODO" ? "todo" : "cal"}-${crypto.randomUUID().slice(0, 8)}`;
      const slug = normalizeSlug(rawSlug);
      if (!slug) return Response.json({ error: "Invalid slug" }, { status: 400 });

      const existing = await db
        .prepare("SELECT id FROM cal_collections WHERE slug = ?")
        .bind(slug)
        .first<{ id: string }>();
      if (existing) return Response.json({ error: "Calendar slug already exists" }, { status: 409 });

      const color = typeof body.color === "string" && body.color.trim()
        ? body.color.trim()
        : (typeRaw === "VTODO" ? "#FF9500" : "#007AFF");
      const description = typeof body.description === "string" ? body.description.trim() : "";

      await db
        .prepare(
          `INSERT INTO cal_collections (id, slug, display_name, description, color, components, ctag, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        )
        .bind(crypto.randomUUID(), slug, displayName, description, color, typeRaw, now, now)
        .run();

      const collection = await db
        .prepare("SELECT * FROM cal_collections WHERE slug = ?")
        .bind(slug)
        .first<CalCollectionRow>();
      return Response.json({ calendar: collection }, { status: 201 });
    }

    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const delMatch = path.match(/^\/api\/calendars\/([^/]+)$/);
  if (delMatch && method === "DELETE") {
    const slug = normalizeSlug(delMatch[1]);
    if (!slug || slug === "calendar" || slug === "reminders") {
      return Response.json({ error: "Cannot delete default calendar or reminders collection" }, { status: 400 });
    }
    const existing = await db
      .prepare("SELECT id FROM cal_collections WHERE slug = ?")
      .bind(slug)
      .first<{ id: string }>();
    if (!existing) return Response.json({ error: "Not found" }, { status: 404 });

    await db.batch([
      db.prepare("DELETE FROM cal_items WHERE collection_slug = ?").bind(slug),
      db.prepare("DELETE FROM cal_changes WHERE collection_slug = ?").bind(slug),
      db.prepare("DELETE FROM cal_collections WHERE slug = ?").bind(slug),
    ]);
    return Response.json({ ok: true });
  }

  return Response.json({ error: "Not found" }, { status: 404 });
}
