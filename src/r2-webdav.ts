import { stripEtag } from "./auth";
import { MAX_CHUNKED_R2_PUT_BYTES, readBytesWithLimit } from "./http";
import { xmlEscape, xmlResponse } from "./xml";

const WEBDAV_ALLOW = "OPTIONS, GET, HEAD, PUT, DELETE, PROPFIND, MKCOL, MOVE, COPY";
const DIR_CONTENT_TYPE = "application/x-directory";
const DELETE_BATCH_LIMIT = 1000;
const RESERVED_BACKUP_PREFIX = "_backups";
const MAX_DIR_COPY_OBJECTS = 18;

interface DirInfo {
  exists: boolean;
  modified: Date;
}

/** Parses a /webdav/* pathname into an R2 key ("" for root), rejecting traversal segments. */
function parseR2WebDavPath(pathname: string): string | null {
  const rest = pathname.replace(/^\/webdav\/?/, "");
  if (!rest) return "";

  const segments: string[] = [];
  for (const raw of rest.split("/")) {
    if (!raw) continue;
    let seg: string;
    try {
      seg = decodeURIComponent(raw);
    } catch {
      return null;
    }
    if (!seg || seg === "." || seg === ".." || seg.includes("/") || seg.includes("\\") || seg.includes("\0")) {
      return null;
    }
    segments.push(seg);
  }
  if (segments[0] === RESERVED_BACKUP_PREFIX) return null;
  return segments.join("/");
}

function encodeHref(key: string, isDir: boolean): string {
  if (!key) return "/webdav/";
  return "/webdav/" + key.split("/").map(encodeURIComponent).join("/") + (isDir ? "/" : "");
}

function baseName(key: string): string {
  if (!key) return "webdav";
  const idx = key.lastIndexOf("/");
  return idx === -1 ? key : key.slice(idx + 1);
}

function dirResponseXml(dirKey: string, modified: Date): string {
  return `  <D:response>
    <D:href>${xmlEscape(encodeHref(dirKey, true))}</D:href>
    <D:propstat>
      <D:prop>
        <D:resourcetype><D:collection/></D:resourcetype>
        <D:displayname>${xmlEscape(baseName(dirKey))}</D:displayname>
        <D:getlastmodified>${modified.toUTCString()}</D:getlastmodified>
      </D:prop>
      <D:status>HTTP/1.1 200 OK</D:status>
    </D:propstat>
  </D:response>`;
}

function fileResponseXml(obj: R2Object): string {
  const contentType = obj.httpMetadata?.contentType || "application/octet-stream";
  return `  <D:response>
    <D:href>${xmlEscape(encodeHref(obj.key, false))}</D:href>
    <D:propstat>
      <D:prop>
        <D:resourcetype/>
        <D:displayname>${xmlEscape(baseName(obj.key))}</D:displayname>
        <D:getetag>${xmlEscape(obj.httpEtag)}</D:getetag>
        <D:getcontentlength>${obj.size}</D:getcontentlength>
        <D:getcontenttype>${xmlEscape(contentType)}</D:getcontenttype>
        <D:getlastmodified>${obj.uploaded.toUTCString()}</D:getlastmodified>
      </D:prop>
      <D:status>HTTP/1.1 200 OK</D:status>
    </D:propstat>
  </D:response>`;
}

async function listAllPrefix(
  bucket: R2Bucket,
  options: Omit<R2ListOptions, "cursor">,
): Promise<{ objects: R2Object[]; delimitedPrefixes: string[] }> {
  const objects: R2Object[] = [];
  const prefixSet = new Set<string>();
  let cursor: string | undefined;

  do {
    const page = await bucket.list({ ...options, cursor });
    objects.push(...page.objects);
    for (const p of page.delimitedPrefixes) prefixSet.add(p);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  return { objects, delimitedPrefixes: [...prefixSet] };
}

async function findDirInfo(bucket: R2Bucket, dirKey: string): Promise<DirInfo> {
  if (!dirKey) return { exists: true, modified: new Date() };

  const marker = await bucket.head(`${dirKey}/`);
  if (marker) return { exists: true, modified: marker.uploaded };

  const listed = await bucket.list({ prefix: `${dirKey}/`, limit: 1 });
  if (listed.objects.length > 0) return { exists: true, modified: listed.objects[0].uploaded };

  return { exists: false, modified: new Date(0) };
}

async function putDirMarker(bucket: R2Bucket, dirKey: string): Promise<void> {
  await bucket.put(`${dirKey}/`, new Uint8Array(0), {
    httpMetadata: { contentType: DIR_CONTENT_TYPE },
    customMetadata: { webdav_dir: "1" },
  });
}

async function deleteKeys(bucket: R2Bucket, keys: string[]): Promise<void> {
  for (let i = 0; i < keys.length; i += DELETE_BATCH_LIMIT) {
    await bucket.delete(keys.slice(i, i + DELETE_BATCH_LIMIT));
  }
}

async function copyR2Object(bucket: R2Bucket, srcKey: string, dstKey: string): Promise<R2Object | null> {
  const srcObj = await bucket.get(srcKey);
  if (!srcObj) return null;
  const body = srcObj.size === 0 ? await srcObj.arrayBuffer() : srcObj.body;
  return await bucket.put(dstKey, body, {
    httpMetadata: srcObj.httpMetadata,
    customMetadata: srcObj.customMetadata,
  });
}

function formatRangeHeaders(obj: R2Object, headers: Headers): number {
  if (obj.range && obj.size > 0) {
    let start = 0;
    let end = obj.size - 1;
    if ("suffix" in obj.range) {
      start = Math.max(0, obj.size - obj.range.suffix);
    } else {
      start = obj.range.offset ?? 0;
      const len = obj.range.length ?? obj.size - start;
      end = Math.min(obj.size - 1, start + len - 1);
    }
    if (end >= start) {
      headers.set("Content-Range", `bytes ${start}-${end}/${obj.size}`);
      headers.set("Content-Length", String(end - start + 1));
      return 206;
    }
  }
  headers.set("Content-Length", String(obj.size));
  return 200;
}

function buildFileHeaders(obj: R2Object): Headers {
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/octet-stream");
  }
  headers.set("ETag", obj.httpEtag);
  headers.set("Last-Modified", obj.uploaded.toUTCString());
  headers.set("Accept-Ranges", "bytes");
  return headers;
}

async function handlePropfind(request: Request, bucket: R2Bucket, key: string): Promise<Response> {
  const depth = (request.headers.get("Depth") ?? "1").trim().toLowerCase();

  if (key) {
    const fileObj = await bucket.head(key);
    if (fileObj) {
      return xmlResponse(`<D:multistatus xmlns:D="DAV:">\n${fileResponseXml(fileObj)}\n</D:multistatus>`, 207, {
        DAV: "1",
      });
    }
  }

  const dirInfo = await findDirInfo(bucket, key);
  if (!dirInfo.exists) return new Response("Not Found", { status: 404 });

  const responses: string[] = [dirResponseXml(key, dirInfo.modified)];
  const prefix = key ? `${key}/` : "";

  if (depth === "infinity") {
    const { objects } = await listAllPrefix(bucket, { prefix, include: ["httpMetadata"] });
    const dirMap = new Map<string, Date>();

    const addAncestors = (targetDir: string, date: Date, overwriteDate: boolean) => {
      let cur = targetDir;
      while (cur && cur.length > key.length) {
        if (overwriteDate && cur === targetDir) {
          dirMap.set(cur, date);
        } else if (!dirMap.has(cur)) {
          dirMap.set(cur, date);
        }
        const slash = cur.lastIndexOf("/");
        cur = slash === -1 ? "" : cur.slice(0, slash);
      }
    };

    const files: R2Object[] = [];
    for (const obj of objects) {
      if (obj.key === RESERVED_BACKUP_PREFIX || obj.key.startsWith(`${RESERVED_BACKUP_PREFIX}/`)) continue;
      if (obj.key.endsWith("/")) {
        addAncestors(obj.key.slice(0, -1), obj.uploaded, true);
      } else {
        files.push(obj);
        const slash = obj.key.lastIndexOf("/");
        if (slash !== -1) {
          addAncestors(obj.key.slice(0, slash), obj.uploaded, false);
        }
      }
    }

    for (const dirKey of [...dirMap.keys()].sort()) {
      responses.push(dirResponseXml(dirKey, dirMap.get(dirKey)!));
    }
    for (const fileObj of files) {
      responses.push(fileResponseXml(fileObj));
    }
  } else if (depth !== "0") {
    const { objects, delimitedPrefixes } = await listAllPrefix(bucket, {
      prefix,
      delimiter: "/",
      include: ["httpMetadata"],
    });
    for (const p of delimitedPrefixes.sort()) {
      if (p === `${RESERVED_BACKUP_PREFIX}/`) continue;
      const childDir = p.slice(0, -1);
      if (childDir && childDir !== key) {
        responses.push(dirResponseXml(childDir, new Date()));
      }
    }
    for (const obj of objects) {
      if (obj.key === RESERVED_BACKUP_PREFIX || obj.key.startsWith(`${RESERVED_BACKUP_PREFIX}/`)) continue;
      if (obj.key === prefix || obj.key.endsWith("/")) continue;
      responses.push(fileResponseXml(obj));
    }
  }

  return xmlResponse(`<D:multistatus xmlns:D="DAV:">\n${responses.join("\n")}\n</D:multistatus>`, 207, {
    DAV: "1",
  });
}

async function handleGetOrHead(request: Request, bucket: R2Bucket, key: string, isHead: boolean): Promise<Response> {
  if (!key) {
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "OPTIONS, PROPFIND" } });
  }

  if (isHead) {
    const headObj = await bucket.head(key);
    if (!headObj) {
      return (await findDirInfo(bucket, key)).exists
        ? new Response("Method Not Allowed", { status: 405, headers: { Allow: WEBDAV_ALLOW } })
        : new Response("Not Found", { status: 404 });
    }
    const headers = buildFileHeaders(headObj);
    headers.set("Content-Length", String(headObj.size));
    return new Response(null, { status: 200, headers });
  }

  const hasConditional =
    request.headers.has("If-Match") ||
    request.headers.has("If-None-Match") ||
    request.headers.has("If-Modified-Since") ||
    request.headers.has("If-Unmodified-Since");
  const hasRange = request.headers.has("Range");

  const opts: R2GetOptions = {};
  if (hasConditional) opts.onlyIf = request.headers;
  if (hasRange) opts.range = request.headers;

  const obj = (await bucket.get(key, opts)) as R2ObjectBody | R2Object | null;
  if (!obj) {
    return (await findDirInfo(bucket, key)).exists
      ? new Response("Method Not Allowed", { status: 405, headers: { Allow: WEBDAV_ALLOW } })
      : new Response("Not Found", { status: 404 });
  }

  if (!("body" in obj)) {
    const isPrecondition = request.headers.has("If-Match") || request.headers.has("If-Unmodified-Since");
    if (isPrecondition) return new Response("Precondition Failed", { status: 412 });
    return new Response(null, {
      status: 304,
      headers: { ETag: obj.httpEtag, "Last-Modified": obj.uploaded.toUTCString() },
    });
  }

  const headers = buildFileHeaders(obj);
  const status = hasRange ? formatRangeHeaders(obj, headers) : (headers.set("Content-Length", String(obj.size)), 200);
  return new Response(obj.body, { status, headers });
}

async function handlePut(request: Request, bucket: R2Bucket, key: string): Promise<Response> {
  if (!key) return new Response("Method Not Allowed", { status: 405, headers: { Allow: "OPTIONS, PROPFIND" } });
  if ((await findDirInfo(bucket, key)).exists) return new Response("Conflict", { status: 409 });

  const existing = await bucket.head(key);
  const ifNoneMatch = request.headers.get("If-None-Match");
  const ifMatch = request.headers.get("If-Match");

  if (ifNoneMatch?.trim() === "*" && existing) {
    return new Response("Precondition Failed", { status: 412 });
  }
  if (ifMatch) {
    const target = stripEtag(ifMatch);
    if (!existing || (target !== "*" && target !== existing.etag)) {
      return new Response("Precondition Failed", { status: 412 });
    }
  }

  const contentLength = request.headers.get("Content-Length");
  let body: ReadableStream | Uint8Array;
  if (!request.body || contentLength === "0") {
    body = new Uint8Array(0);
  } else if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength.trim())) {
      return new Response("Invalid Content-Length", { status: 400 });
    }
    body = request.body;
  } else {
    const readRes = await readBytesWithLimit(request, MAX_CHUNKED_R2_PUT_BYTES);
    if (!readRes.ok) {
      return new Response("Payload Too Large", { status: 413 });
    }
    body = readRes.bytes;
  }

  const contentType = request.headers.get("Content-Type") || "application/octet-stream";
  const putObj = await bucket.put(key, body, { httpMetadata: { contentType } });
  return new Response(null, { status: existing ? 204 : 201, headers: { ETag: putObj.httpEtag } });
}

async function handleDelete(request: Request, bucket: R2Bucket, key: string): Promise<Response> {
  if (!key) return new Response("Cannot delete WebDAV root", { status: 403 });

  const fileObj = await bucket.head(key);
  if (fileObj) {
    const ifMatch = request.headers.get("If-Match");
    if (ifMatch && stripEtag(ifMatch) !== "*" && stripEtag(ifMatch) !== fileObj.etag) {
      return new Response("Precondition Failed", { status: 412 });
    }
    await bucket.delete(key);
    return new Response(null, { status: 204 });
  }

  const { objects } = await listAllPrefix(bucket, { prefix: `${key}/` });
  if (objects.length === 0) return new Response("Not Found", { status: 404 });

  await deleteKeys(
    bucket,
    objects.map((o) => o.key),
  );
  return new Response(null, { status: 204 });
}

async function handleMoveOrCopy(
  request: Request,
  bucket: R2Bucket,
  key: string,
  url: URL,
  isMove: boolean,
): Promise<Response> {
  if (!key) return new Response("Cannot move or copy WebDAV root", { status: 403 });

  const destHeader = request.headers.get("Destination");
  if (!destHeader) return new Response("Missing Destination", { status: 400 });

  let destPath: string;
  try {
    destPath = new URL(destHeader, url.origin).pathname;
  } catch {
    return new Response("Invalid Destination", { status: 400 });
  }

  if (destPath !== "/webdav" && !destPath.startsWith("/webdav/")) {
    return new Response("Destination must be under /webdav/", { status: 400 });
  }

  const dstKey = parseR2WebDavPath(destPath);
  if (!dstKey) return new Response("Invalid Destination", { status: 400 });
  if (dstKey === key) return new Response(null, { status: 204 });
  if (dstKey.startsWith(`${key}/`)) return new Response("Conflict", { status: 409 });

  const overwrite = (request.headers.get("Overwrite") ?? "T").toUpperCase() !== "F";
  const [dstFile, dstDir] = await Promise.all([bucket.head(dstKey), findDirInfo(bucket, dstKey)]);
  const dstExisted = Boolean(dstFile || dstDir.exists);
  if (dstExisted && !overwrite) return new Response("Precondition Failed", { status: 412 });

  const srcHead = await bucket.head(key);
  if (srcHead) {
    if (dstDir.exists) {
      const { objects } = await listAllPrefix(bucket, { prefix: `${dstKey}/` });
      await deleteKeys(
        bucket,
        objects.map((o) => o.key),
      );
    }
    const putObj = await copyR2Object(bucket, key, dstKey);
    if (!putObj) return new Response("Not Found", { status: 404 });
    if (isMove) await bucket.delete(key);
    return new Response(null, { status: dstExisted ? 204 : 201, headers: { ETag: putObj.httpEtag } });
  }

  const srcDir = await findDirInfo(bucket, key);
  if (!srcDir.exists) return new Response("Not Found", { status: 404 });

  const depth = (request.headers.get("Depth") ?? "infinity").trim().toLowerCase();
  const isShallowCopy = !isMove && depth === "0";
  let objects: R2Object[] = [];
  if (!isShallowCopy) {
    ({ objects } = await listAllPrefix(bucket, { prefix: `${key}/` }));
    if (objects.length > MAX_DIR_COPY_OBJECTS) {
      return new Response(
        `Directory has too many items for single-request MOVE/COPY (max ${MAX_DIR_COPY_OBJECTS})`,
        { status: 413 },
      );
    }
  }

  if (dstFile) await bucket.delete(dstKey);
  if (dstDir.exists) {
    const { objects: dstObjects } = await listAllPrefix(bucket, { prefix: `${dstKey}/` });
    await deleteKeys(
      bucket,
      dstObjects.map((o) => o.key),
    );
  }

  if (isShallowCopy) {
    await putDirMarker(bucket, dstKey);
    return new Response(null, { status: dstExisted ? 204 : 201 });
  }

  const oldKeys: string[] = [];
  for (const item of objects) {
    oldKeys.push(item.key);
    const suffix = item.key.slice(key.length + 1);
    const targetKey = suffix ? `${dstKey}/${suffix}` : `${dstKey}/`;
    if (item.key.endsWith("/")) {
      await bucket.put(targetKey, new Uint8Array(0), {
        httpMetadata: item.httpMetadata,
        customMetadata: item.customMetadata,
      });
    } else {
      await copyR2Object(bucket, item.key, targetKey);
    }
  }

  if (isMove) await deleteKeys(bucket, oldKeys);
  return new Response(null, { status: dstExisted ? 204 : 201 });
}

/** Handles generic R2-backed WebDAV operations under /webdav/. */
export async function handleR2WebDAV(request: Request, bucket: R2Bucket, url: URL): Promise<Response> {
  const method = request.method.toUpperCase();
  const key = parseR2WebDavPath(url.pathname);
  if (key === null) return new Response("Invalid WebDAV path", { status: 400 });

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

  if (method === "PROPFIND") return await handlePropfind(request, bucket, key);
  if (method === "GET" || method === "HEAD") return await handleGetOrHead(request, bucket, key, method === "HEAD");
  if (method === "PUT") return await handlePut(request, bucket, key);
  if (method === "DELETE") return await handleDelete(request, bucket, key);
  if (method === "MOVE" || method === "COPY") return await handleMoveOrCopy(request, bucket, key, url, method === "MOVE");

  if (method === "MKCOL") {
    if (!key) return new Response("Method Not Allowed", { status: 405, headers: { Allow: WEBDAV_ALLOW } });
    if ((await bucket.head(key)) || (await findDirInfo(bucket, key)).exists) {
      return new Response("Method Not Allowed", { status: 405, headers: { Allow: WEBDAV_ALLOW } });
    }
    const slash = key.lastIndexOf("/");
    const parent = slash === -1 ? "" : key.slice(0, slash);
    if (parent && !(await findDirInfo(bucket, parent)).exists) {
      return new Response("Conflict", { status: 409 });
    }
    await putDirMarker(bucket, key);
    return new Response(null, { status: 201 });
  }

  return new Response("Method Not Allowed", { status: 405, headers: { Allow: WEBDAV_ALLOW } });
}
