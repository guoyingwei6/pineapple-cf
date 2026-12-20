import { stripEtag } from "./auth";
import { SqliteDb, SqlStatement } from "./db";
import { MAX_TEXT_BODY_BYTES, readTextWithLimit, safeDecodeURIComponent } from "./http";
import {
  deriveNoteTitle,
  ensureFolder,
  normalizeFilename,
  normalizeFolderName,
  NoteRow,
  resolveUniqueFilename,
  saveRevision,
} from "./notes-api";
import { xmlEscape, xmlResponse } from "./xml";

const WEBDAV_ALLOW = "OPTIONS, GET, HEAD, PUT, DELETE, PROPFIND, MKCOL, MOVE";
const encoder = new TextEncoder();

function formatHttpDate(unixSec: number): string {
  return new Date(unixSec * 1000).toUTCString();
}

function parseWebDavPath(pathname: string): { folder?: string; filename?: string } | null {
  const rest = pathname.replace(/^\/notes\/?/, "");
  if (!rest) return {};
  const parts = rest.split("/").filter(Boolean);
  if (parts.length === 1) {
    const rawFolder = safeDecodeURIComponent(parts[0]);
    if (rawFolder === null) return null;
    const folder = normalizeFolderName(rawFolder);
    return folder ? { folder } : null;
  }
  if (parts.length === 2) {
    const rawFolder = safeDecodeURIComponent(parts[0]);
    const rawFile = safeDecodeURIComponent(parts[1]);
    if (rawFolder === null || rawFile === null) return null;
    const folder = normalizeFolderName(rawFolder);
    const filename = normalizeFilename(rawFile);
    return folder ? { folder, filename } : null;
  }
  return null;
}

function folderResponseXml(folder: string, createdAt: number): string {
  const href = `/notes/${encodeURIComponent(folder)}/`;
  return `  <D:response>
    <D:href>${href}</D:href>
    <D:propstat>
      <D:prop>
        <D:resourcetype><D:collection/></D:resourcetype>
        <D:displayname>${xmlEscape(folder)}</D:displayname>
        <D:getlastmodified>${formatHttpDate(createdAt)}</D:getlastmodified>
      </D:prop>
      <D:status>HTTP/1.1 200 OK</D:status>
    </D:propstat>
  </D:response>`;
}

function fileResponseXml(note: NoteRow): string {
  const href = `/notes/${encodeURIComponent(note.folder)}/${encodeURIComponent(note.filename)}`;
  const len = encoder.encode(note.content).byteLength;
  return `  <D:response>
    <D:href>${href}</D:href>
    <D:propstat>
      <D:prop>
        <D:resourcetype/>
        <D:displayname>${xmlEscape(note.filename)}</D:displayname>
        <D:getetag>"${xmlEscape(note.etag)}"</D:getetag>
        <D:getcontentlength>${len}</D:getcontentlength>
        <D:getcontenttype>text/markdown; charset=utf-8</D:getcontenttype>
        <D:getlastmodified>${formatHttpDate(note.updated_at)}</D:getlastmodified>
      </D:prop>
      <D:status>HTTP/1.1 200 OK</D:status>
    </D:propstat>
  </D:response>`;
}

/** Handles WebDAV operations under /notes/ backed by the shared SQLite notes tables. */
export async function handleWebDAV(request: Request, db: SqliteDb, url: URL): Promise<Response> {
  const method = request.method.toUpperCase();
  const parsed = parseWebDavPath(url.pathname);
  if (!parsed) return new Response("Invalid WebDAV path", { status: 400 });

  if (method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: {
        DAV: "1",
        Allow: WEBDAV_ALLOW,
        "MS-Author-Via": "DAV",
      },
    });
  }

  const now = Math.floor(Date.now() / 1000);
  const depth = request.headers.get("Depth") ?? "1";

  // Root /notes/
  if (!parsed.folder) {
    if (method === "PROPFIND") {
      const responses: string[] = [
        `  <D:response>
    <D:href>/notes/</D:href>
    <D:propstat>
      <D:prop>
        <D:resourcetype><D:collection/></D:resourcetype>
        <D:displayname>notes</D:displayname>
      </D:prop>
      <D:status>HTTP/1.1 200 OK</D:status>
    </D:propstat>
  </D:response>`,
      ];
      if (depth !== "0") {
        const { results } = await db
          .prepare("SELECT name, created_at FROM note_folders ORDER BY name ASC")
          .all<{ name: string; created_at: number }>();
        for (const f of results) {
          responses.push(folderResponseXml(f.name, f.created_at));
        }
      }
      return xmlResponse(`<D:multistatus xmlns:D="DAV:">\n${responses.join("\n")}\n</D:multistatus>`, 207, {
        DAV: "1",
      });
    }
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "OPTIONS, PROPFIND" } });
  }

  // Folder /notes/<folder>/
  if (!parsed.filename) {
    if (method === "MKCOL") {
      await ensureFolder(db, parsed.folder, now);
      return new Response(null, { status: 201 });
    }

    if (method === "DELETE") {
      if (parsed.folder === "Inbox") return new Response("Cannot delete Inbox", { status: 403 });
      await ensureFolder(db, "Inbox", now);
      const { results } = await db
        .prepare("SELECT * FROM notes WHERE folder = ? AND deleted_at IS NULL")
        .bind(parsed.folder)
        .all<NoteRow>();
      for (const note of results) {
        const uniqueName = await resolveUniqueFilename(db, "Inbox", note.filename, note.id);
        await db
          .prepare("UPDATE notes SET folder = 'Inbox', filename = ?, updated_at = ? WHERE id = ?")
          .bind(uniqueName, now, note.id)
          .run();
      }
      await db.prepare("UPDATE notes SET folder = 'Inbox' WHERE folder = ? AND deleted_at IS NOT NULL").bind(parsed.folder).run();
      await db.prepare("DELETE FROM note_folders WHERE name = ?").bind(parsed.folder).run();
      return new Response(null, { status: 204 });
    }

    if (method === "PROPFIND") {
      const folderRow = await db
        .prepare("SELECT name, created_at FROM note_folders WHERE name = ?")
        .bind(parsed.folder)
        .first<{ name: string; created_at: number }>();
      if (!folderRow) return new Response("Not Found", { status: 404 });

      const responses = [folderResponseXml(folderRow.name, folderRow.created_at)];
      if (depth !== "0") {
        const { results } = await db
          .prepare("SELECT * FROM notes WHERE folder = ? AND deleted_at IS NULL ORDER BY filename ASC")
          .bind(parsed.folder)
          .all<NoteRow>();
        for (const note of results) {
          responses.push(fileResponseXml(note));
        }
      }
      return xmlResponse(`<D:multistatus xmlns:D="DAV:">\n${responses.join("\n")}\n</D:multistatus>`, 207, {
        DAV: "1",
      });
    }

    return new Response("Method Not Allowed", { status: 405, headers: { Allow: WEBDAV_ALLOW } });
  }

  // File /notes/<folder>/<filename>
  const { folder, filename } = parsed;
  const existing = await db
    .prepare("SELECT * FROM notes WHERE folder = ? AND filename = ? AND deleted_at IS NULL")
    .bind(folder, filename)
    .first<NoteRow>();

  if (method === "PROPFIND") {
    if (!existing) return new Response("Not Found", { status: 404 });
    return xmlResponse(`<D:multistatus xmlns:D="DAV:">\n${fileResponseXml(existing)}\n</D:multistatus>`, 207, {
      DAV: "1",
    });
  }

  if (method === "GET" || method === "HEAD") {
    if (!existing) return new Response("Not Found", { status: 404 });
    return new Response(method === "HEAD" ? null : existing.content, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        ETag: `"${existing.etag}"`,
        "Last-Modified": formatHttpDate(existing.updated_at),
      },
    });
  }

  if (method === "PUT") {
    const ifMatch = request.headers.get("If-Match");
    const ifNoneMatch = request.headers.get("If-None-Match");
    if (ifNoneMatch?.trim() === "*" && existing) {
      return new Response("Precondition Failed", { status: 412 });
    }
    if (ifMatch) {
      const target = stripEtag(ifMatch);
      if (!existing || (target !== "*" && target !== existing.etag)) {
        return new Response("Precondition Failed", { status: 412 });
      }
    }

    const bodyRes = await readTextWithLimit(request, MAX_TEXT_BODY_BYTES);
    if (!bodyRes.ok) {
      return new Response("Payload Too Large", { status: 413 });
    }
    const content = bodyRes.text;
    const title = deriveNoteTitle(content, filename);
    const newEtag = crypto.randomUUID();
    await ensureFolder(db, folder, now);

    if (existing) {
      if (title !== existing.title || content !== existing.content) {
        await saveRevision(db, existing.id, existing.title, existing.content, now);
      }
      await db
        .prepare("UPDATE notes SET title = ?, content = ?, etag = ?, updated_at = ? WHERE id = ?")
        .bind(title, content, newEtag, now, existing.id)
        .run();
      return new Response(null, { status: 204, headers: { ETag: `"${newEtag}"` } });
    }

    await db
      .prepare(
        `INSERT INTO notes (id, folder, filename, title, content, pinned, etag, deleted_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, NULL, ?, ?)`,
      )
      .bind(crypto.randomUUID(), folder, filename, title, content, newEtag, now, now)
      .run();
    return new Response(null, { status: 201, headers: { ETag: `"${newEtag}"` } });
  }

  if (method === "DELETE") {
    if (!existing) return new Response("Not Found", { status: 404 });
    const ifMatch = request.headers.get("If-Match");
    if (ifMatch && stripEtag(ifMatch) !== "*" && stripEtag(ifMatch) !== existing.etag) {
      return new Response("Precondition Failed", { status: 412 });
    }
    await db
      .prepare("UPDATE notes SET deleted_at = ?, updated_at = ? WHERE id = ?")
      .bind(now, now, existing.id)
      .run();
    return new Response(null, { status: 204 });
  }

  if (method === "MOVE") {
    if (!existing) return new Response("Not Found", { status: 404 });
    const destHeader = request.headers.get("Destination");
    if (!destHeader) return new Response("Missing Destination", { status: 400 });

    let destPath: string;
    try {
      destPath = new URL(destHeader, url.origin).pathname;
    } catch {
      return new Response("Invalid Destination", { status: 400 });
    }

    const dst = parseWebDavPath(destPath);
    if (!dst?.folder || !dst.filename) {
      return new Response("Destination must be /notes/<folder>/<filename>", { status: 400 });
    }
    if (dst.folder === folder && dst.filename === filename) {
      return new Response(null, { status: 204 });
    }

    const overwrite = (request.headers.get("Overwrite") ?? "T").toUpperCase() !== "F";
    const conflict = await db
      .prepare("SELECT id FROM notes WHERE folder = ? AND filename = ? AND deleted_at IS NULL")
      .bind(dst.folder, dst.filename)
      .first<{ id: string }>();

    if (conflict && !overwrite) return new Response("Precondition Failed", { status: 412 });

    await ensureFolder(db, dst.folder, now);
    const newEtag = crypto.randomUUID();
    const stmts: SqlStatement[] = [];
    if (conflict) {
      stmts.push(
        db.prepare("UPDATE notes SET deleted_at = ?, updated_at = ? WHERE id = ?").bind(now, now, conflict.id),
      );
    }
    stmts.push(
      db
        .prepare("UPDATE notes SET folder = ?, filename = ?, etag = ?, updated_at = ? WHERE id = ?")
        .bind(dst.folder, dst.filename, newEtag, now, existing.id),
    );
    await db.batch(stmts);
    return new Response(null, { status: conflict ? 204 : 201, headers: { ETag: `"${newEtag}"` } });
  }

  return new Response("Method Not Allowed", { status: 405, headers: { Allow: WEBDAV_ALLOW } });
}
