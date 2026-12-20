import { stripEtag } from "./auth";
import { SqliteDb } from "./db";
import { MAX_TEXT_BODY_BYTES, readJsonObject, readTextWithLimit, safeDecodeURIComponent } from "./http";

export interface NoteRow {
  id: string;
  folder: string;
  filename: string;
  title: string;
  content: string;
  pinned: number;
  etag: string;
  deleted_at: number | null;
  created_at: number;
  updated_at: number;
}

export interface RevisionRow {
  id: string;
  note_id: string;
  title: string;
  content: string;
  saved_at: number;
}

export function normalizeFolderName(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "." || trimmed === ".." || /[\\/\0]/.test(trimmed)) {
    return null;
  }
  return trimmed.slice(0, 80);
}

export function normalizeFilename(raw: string): string {
  const base = raw.trim().replace(/[\\/\0]/g, "-").replace(/^\.+/, "");
  if (!base) return `${crypto.randomUUID()}.md`;
  return /\.(md|txt)$/i.test(base) ? base : `${base}.md`;
}

export function deriveNoteTitle(content: string, fallbackName: string): string {
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const cleaned = line.replace(/^#{1,6}\s+/, "").trim();
    if (cleaned) return cleaned.slice(0, 120);
  }
  return fallbackName.replace(/\.(md|txt)$/i, "") || "无标题备忘录";
}

export async function ensureFolder(db: SqliteDb, folder: string, now: number): Promise<void> {
  await db
    .prepare("INSERT OR IGNORE INTO note_folders (name, created_at) VALUES (?, ?)")
    .bind(folder, now)
    .run();
}

export async function resolveUniqueFilename(
  db: SqliteDb,
  folder: string,
  desiredFilename: string,
  excludeNoteId?: string,
): Promise<string> {
  const normalized = normalizeFilename(desiredFilename);
  const extMatch = normalized.match(/^(.*?)(\.(?:md|txt))$/i);
  const stem = extMatch ? extMatch[1] : normalized;
  const ext = extMatch ? extMatch[2] : ".md";

  let candidate = normalized;
  for (let i = 1; i <= 50; i++) {
    const row = excludeNoteId
      ? await db
          .prepare("SELECT id FROM notes WHERE folder = ? AND filename = ? AND deleted_at IS NULL AND id != ?")
          .bind(folder, candidate, excludeNoteId)
          .first<{ id: string }>()
      : await db
          .prepare("SELECT id FROM notes WHERE folder = ? AND filename = ? AND deleted_at IS NULL")
          .bind(folder, candidate)
          .first<{ id: string }>();
    if (!row) return candidate;
    candidate = `${stem}-${i}${ext}`;
  }
  return `${stem}-${crypto.randomUUID().slice(0, 8)}${ext}`;
}

/** Saves an immutable snapshot before overwriting a note and trims beyond 20 versions. */
export async function saveRevision(
  db: SqliteDb,
  noteId: string,
  title: string,
  content: string,
  now: number,
): Promise<void> {
  await db.batch([
    db
      .prepare("INSERT INTO note_revisions (id, note_id, title, content, saved_at) VALUES (?, ?, ?, ?, ?)")
      .bind(crypto.randomUUID(), noteId, title, content, now),
    db
      .prepare(
        `DELETE FROM note_revisions
         WHERE note_id = ? AND id NOT IN (
           SELECT id FROM note_revisions WHERE note_id = ? ORDER BY saved_at DESC LIMIT 20
         )`,
      )
      .bind(noteId, noteId),
  ]);
}

async function moveFolderNotesToInbox(db: SqliteDb, folder: string, now: number): Promise<void> {
  const { results } = await db
    .prepare("SELECT * FROM notes WHERE folder = ? AND deleted_at IS NULL")
    .bind(folder)
    .all<NoteRow>();
  await ensureFolder(db, "Inbox", now);
  for (const note of results) {
    const uniqueName = await resolveUniqueFilename(db, "Inbox", note.filename, note.id);
    await db
      .prepare("UPDATE notes SET folder = 'Inbox', filename = ?, updated_at = ? WHERE id = ?")
      .bind(uniqueName, now, note.id)
      .run();
  }
  await db
    .prepare("UPDATE notes SET folder = 'Inbox' WHERE folder = ? AND deleted_at IS NOT NULL")
    .bind(folder)
    .run();
}

export async function exportVaultJson(db: SqliteDb): Promise<string> {
  const [foldersRes, notesRes, revisionsRes, calCollectionsRes, calItemsRes] = await Promise.all([
    db.prepare("SELECT * FROM note_folders ORDER BY name").all(),
    db.prepare("SELECT * FROM notes ORDER BY updated_at DESC").all<NoteRow>(),
    db.prepare("SELECT * FROM note_revisions ORDER BY saved_at DESC").all<RevisionRow>(),
    db.prepare("SELECT * FROM cal_collections ORDER BY created_at ASC").all(),
    db.prepare("SELECT * FROM cal_items ORDER BY collection_slug ASC, updated_at DESC").all(),
  ]);
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      folders: foldersRes.results,
      notes: notesRes.results,
      revisions: revisionsRes.results,
      calCollections: calCollectionsRes.results,
      calItems: calItemsRes.results,
    },
    null,
    2,
  );
}

export async function handleQuickNote(request: Request, db: SqliteDb): Promise<Response> {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  let title = "";
  let content = "";
  let folder = "Inbox";
  let pinned = 0;

  const contentType = (request.headers.get("Content-Type") ?? "").toLowerCase();
  if (contentType.includes("application/json")) {
    const parsed = await readJsonObject(request, MAX_TEXT_BODY_BYTES);
    if (!parsed.ok) return Response.json({ error: parsed.error }, { status: parsed.status });
    const body = parsed.data;
    content = typeof body.content === "string" ? body.content : "";
    title = typeof body.title === "string" ? body.title.trim() : "";
    if (typeof body.folder === "string") {
      const normalizedFolder = normalizeFolderName(body.folder);
      if (!normalizedFolder) return Response.json({ error: "Invalid folder name" }, { status: 400 });
      folder = normalizedFolder;
    }
    pinned = body.pinned ? 1 : 0;
  } else {
    const bodyRes = await readTextWithLimit(request, MAX_TEXT_BODY_BYTES);
    if (!bodyRes.ok) return Response.json({ error: "Payload too large" }, { status: 413 });
    content = bodyRes.text;
  }

  if (!content.trim() && !title) {
    return Response.json({ error: "Content or title is required" }, { status: 400 });
  }

  const now = Math.floor(Date.now() / 1000);
  await ensureFolder(db, folder, now);

  const id = crypto.randomUUID();
  const etag = crypto.randomUUID();
  const finalTitle = title || deriveNoteTitle(content, "快捷笔记");
  const safeStem = finalTitle.replace(/[^a-zA-Z0-9\u4e00-\u9fa5._-]+/g, "-").replace(/^-+|-+$/g, "") || id.slice(0, 8);
  const filename = await resolveUniqueFilename(db, folder, `${safeStem.slice(0, 48)}.md`);

  await db
    .prepare(
      `INSERT INTO notes (id, folder, filename, title, content, pinned, etag, deleted_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
    )
    .bind(id, folder, filename, finalTitle, content, pinned, etag, now, now)
    .run();

  const note = await db.prepare("SELECT * FROM notes WHERE id = ?").bind(id).first<NoteRow>();
  return Response.json({ ok: true, note }, { status: 201 });
}

export async function handleNotesApi(request: Request, db: SqliteDb, url: URL): Promise<Response> {
  const path = url.pathname;
  const method = request.method.toUpperCase();
  const now = Math.floor(Date.now() / 1000);

  if (path === "/api/folders") {
    if (method === "GET") {
      const { results } = await db
        .prepare(
          `SELECT f.name, f.created_at,
                  (SELECT COUNT(*) FROM notes n WHERE n.folder = f.name AND n.deleted_at IS NULL) AS count
           FROM note_folders f
           ORDER BY CASE WHEN f.name = 'Inbox' THEN 0 ELSE 1 END, f.name ASC`,
        )
        .all();
      return Response.json({ folders: results });
    }
    if (method === "POST") {
      const parsed = await readJsonObject(request, MAX_TEXT_BODY_BYTES);
      if (!parsed.ok) return Response.json({ error: parsed.error }, { status: parsed.status });
      const body = parsed.data;
      const name = typeof body.name === "string" ? normalizeFolderName(body.name) : null;
      if (!name) return Response.json({ error: "Invalid folder name" }, { status: 400 });
      await ensureFolder(db, name, now);
      return Response.json({ name, created_at: now }, { status: 201 });
    }
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const folderMatch = path.match(/^\/api\/folders\/([^/]+)$/);
  if (folderMatch && method === "DELETE") {
    const rawName = safeDecodeURIComponent(folderMatch[1]);
    if (rawName === null) {
      return Response.json({ error: "Invalid URL encoding" }, { status: 400 });
    }
    const name = normalizeFolderName(rawName);
    if (!name || name === "Inbox") {
      return Response.json({ error: "Cannot delete Inbox or invalid folder" }, { status: 400 });
    }
    await moveFolderNotesToInbox(db, name, now);
    await db.prepare("DELETE FROM note_folders WHERE name = ?").bind(name).run();
    return Response.json({ ok: true });
  }

  if (path === "/api/export" && method === "GET") {
    const payload = await exportVaultJson(db);
    return new Response(payload, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="pineapple-backup.json"',
      },
    });
  }

  if (path === "/api/notes") {
    if (method === "GET") {
      const trash = url.searchParams.get("trash") === "1";
      const folder = url.searchParams.get("folder");
      const q = (url.searchParams.get("q") ?? "").trim();

      const conditions: string[] = [trash ? "deleted_at IS NOT NULL" : "deleted_at IS NULL"];
      const binds: unknown[] = [];
      if (!trash && folder) {
        conditions.push("folder = ?");
        binds.push(folder);
      }
      if (q) {
        conditions.push("(title LIKE ? OR content LIKE ?)");
        const like = `%${q}%`;
        binds.push(like, like);
      }
      const sql = `SELECT id, folder, filename, title, substr(content, 1, 160) AS content, pinned, etag, deleted_at, created_at, updated_at FROM notes WHERE ${conditions.join(" AND ")} ORDER BY pinned DESC, updated_at DESC`;
      const { results } = await db.prepare(sql).bind(...binds).all<NoteRow>();
      return Response.json({ notes: results });
    }

    if (method === "POST") {
      const parsed = await readJsonObject(request, MAX_TEXT_BODY_BYTES);
      if (!parsed.ok) return Response.json({ error: parsed.error }, { status: parsed.status });
      const body = parsed.data;
      const folder = typeof body.folder === "string" ? normalizeFolderName(body.folder) ?? "Inbox" : "Inbox";
      await ensureFolder(db, folder, now);
      const content = typeof body.content === "string" ? body.content : "";
      const rawTitle = typeof body.title === "string" ? body.title.trim() : "";
      const title = rawTitle || deriveNoteTitle(content, "新建备忘录");
      const rawFile = typeof body.filename === "string" && body.filename.trim()
        ? body.filename
        : `${title.replace(/[\\/\0:#]+/g, "-").slice(0, 48) || "note"}.md`;
      const filename = await resolveUniqueFilename(db, folder, rawFile);
      const id = crypto.randomUUID();
      const etag = crypto.randomUUID();
      const pinned = body.pinned ? 1 : 0;

      await db
        .prepare(
          `INSERT INTO notes (id, folder, filename, title, content, pinned, etag, deleted_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
        )
        .bind(id, folder, filename, title, content, pinned, etag, now, now)
        .run();

      const note = await db.prepare("SELECT * FROM notes WHERE id = ?").bind(id).first<NoteRow>();
      return Response.json({ note }, { status: 201, headers: { ETag: `"${etag}"` } });
    }
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const restoreMatch = path.match(/^\/api\/notes\/([^/]+)\/restore$/);
  if (restoreMatch && method === "POST") {
    const id = safeDecodeURIComponent(restoreMatch[1]);
    if (id === null) return Response.json({ error: "Invalid URL encoding" }, { status: 400 });
    const note = await db.prepare("SELECT * FROM notes WHERE id = ?").bind(id).first<NoteRow>();
    if (!note) return Response.json({ error: "Not found" }, { status: 404 });
    await ensureFolder(db, note.folder, now);
    const uniqueFilename = await resolveUniqueFilename(db, note.folder, note.filename, note.id);
    const newEtag = crypto.randomUUID();
    await db
      .prepare("UPDATE notes SET deleted_at = NULL, filename = ?, etag = ?, updated_at = ? WHERE id = ?")
      .bind(uniqueFilename, newEtag, now, id)
      .run();
    const updated = await db.prepare("SELECT * FROM notes WHERE id = ?").bind(id).first<NoteRow>();
    return Response.json({ note: updated });
  }

  const revRestoreMatch = path.match(/^\/api\/notes\/([^/]+)\/restore-revision\/([^/]+)$/);
  if (revRestoreMatch && method === "POST") {
    const noteId = safeDecodeURIComponent(revRestoreMatch[1]);
    const revId = safeDecodeURIComponent(revRestoreMatch[2]);
    if (noteId === null || revId === null) {
      return Response.json({ error: "Invalid URL encoding" }, { status: 400 });
    }
    const note = await db.prepare("SELECT * FROM notes WHERE id = ? AND deleted_at IS NULL").bind(noteId).first<NoteRow>();
    const rev = await db
      .prepare("SELECT * FROM note_revisions WHERE id = ? AND note_id = ?")
      .bind(revId, noteId)
      .first<RevisionRow>();
    if (!note || !rev) return Response.json({ error: "Not found" }, { status: 404 });

    await saveRevision(db, note.id, note.title, note.content, now);
    const newEtag = crypto.randomUUID();
    await db
      .prepare("UPDATE notes SET title = ?, content = ?, etag = ?, updated_at = ? WHERE id = ?")
      .bind(rev.title, rev.content, newEtag, now, noteId)
      .run();
    const updated = await db.prepare("SELECT * FROM notes WHERE id = ?").bind(noteId).first<NoteRow>();
    return Response.json({ note: updated });
  }

  const revMatch = path.match(/^\/api\/revisions\/([^/]+)$/);
  if (revMatch && method === "GET") {
    const revId = safeDecodeURIComponent(revMatch[1]);
    if (revId === null) return Response.json({ error: "Invalid URL encoding" }, { status: 400 });
    const revision = await db.prepare("SELECT * FROM note_revisions WHERE id = ?").bind(revId).first<RevisionRow>();
    if (!revision) return Response.json({ error: "Not found" }, { status: 404 });
    return Response.json({ revision });
  }

  const noteMatch = path.match(/^\/api\/notes\/([^/]+)$/);
  if (noteMatch) {
    const id = safeDecodeURIComponent(noteMatch[1]);
    if (id === null) return Response.json({ error: "Invalid URL encoding" }, { status: 400 });

    if (method === "GET") {
      const note = await db.prepare("SELECT * FROM notes WHERE id = ?").bind(id).first<NoteRow>();
      if (!note) return Response.json({ error: "Not found" }, { status: 404 });
      const { results: revisions } = await db
        .prepare("SELECT id, note_id, title, saved_at, substr(content, 1, 140) AS preview FROM note_revisions WHERE note_id = ? ORDER BY saved_at DESC")
        .bind(id)
        .all();
      return Response.json({ note, revisions });
    }

    if (method === "PUT") {
      const current = await db
        .prepare("SELECT * FROM notes WHERE id = ? AND deleted_at IS NULL")
        .bind(id)
        .first<NoteRow>();
      if (!current) return Response.json({ error: "Not found" }, { status: 404 });

      const parsed = await readJsonObject(request, MAX_TEXT_BODY_BYTES);
      if (!parsed.ok) return Response.json({ error: parsed.error }, { status: parsed.status });
      const body = parsed.data;

      const expected = typeof body.expectedEtag === "string" ? stripEtag(body.expectedEtag) : "";
      if (expected && !body.force && expected !== current.etag) {
        return Response.json({ error: "Conflict", note: current }, { status: 409 });
      }

      const nextContent = typeof body.content === "string" ? body.content : current.content;
      const nextFolder = typeof body.folder === "string"
        ? normalizeFolderName(body.folder) ?? current.folder
        : current.folder;
      await ensureFolder(db, nextFolder, now);

      const nextTitle = typeof body.title === "string"
        ? body.title.trim() || deriveNoteTitle(nextContent, current.filename)
        : current.title;
      const nextPinned = typeof body.pinned === "boolean" ? (body.pinned ? 1 : 0) : current.pinned;
      let nextFilename = typeof body.filename === "string" ? normalizeFilename(body.filename) : current.filename;
      if (nextFolder !== current.folder || nextFilename !== current.filename) {
        nextFilename = await resolveUniqueFilename(db, nextFolder, nextFilename, current.id);
      }

      if (nextTitle !== current.title || nextContent !== current.content) {
        await saveRevision(db, current.id, current.title, current.content, now);
      }

      const newEtag = crypto.randomUUID();
      await db
        .prepare(
          `UPDATE notes
           SET folder = ?, filename = ?, title = ?, content = ?, pinned = ?, etag = ?, updated_at = ?
           WHERE id = ?`,
        )
        .bind(nextFolder, nextFilename, nextTitle, nextContent, nextPinned, newEtag, now, id)
        .run();

      const updated = await db.prepare("SELECT * FROM notes WHERE id = ?").bind(id).first<NoteRow>();
      return Response.json({ note: updated }, { headers: { ETag: `"${newEtag}"` } });
    }

    if (method === "DELETE") {
      const permanent = url.searchParams.get("permanent") === "1";
      const existing = await db.prepare("SELECT id FROM notes WHERE id = ?").bind(id).first<{ id: string }>();
      if (!existing) return Response.json({ error: "Not found" }, { status: 404 });

      if (permanent) {
        await db.batch([
          db.prepare("DELETE FROM note_revisions WHERE note_id = ?").bind(id),
          db.prepare("DELETE FROM notes WHERE id = ?").bind(id),
        ]);
      } else {
        await db
          .prepare("UPDATE notes SET deleted_at = ?, updated_at = ? WHERE id = ?")
          .bind(now, now, id)
          .run();
      }
      return Response.json({ ok: true });
    }
  }

  return Response.json({ error: "Not found" }, { status: 404 });
}
