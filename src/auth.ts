const encoder = new TextEncoder();

/** Constant-time string comparison using SHA-512 digests to avoid length leaks. */
export async function timingSafeStringEqual(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-512", encoder.encode(a)),
    crypto.subtle.digest("SHA-512", encoder.encode(b)),
  ]);
  return crypto.subtle.timingSafeEqual(hashA, hashB);
}

function decodeBase64Utf8(b64: string): string | null {
  try {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(bytes);
  } catch {
    return null;
  }
}

/** Validates HTTP Basic authentication for CalDAV, WebDAV, and Notes REST APIs. */
export async function requireBasicAuth(request: Request, env: Env): Promise<Response | null> {
  if (!env.AUTH_USER || !env.AUTH_PASS) {
    console.error(JSON.stringify({ message: "AUTH_USER or AUTH_PASS secret is missing" }));
    return Response.json({ error: "Server authentication is not configured" }, { status: 500 });
  }

  const header = request.headers.get("Authorization") ?? "";
  const spaceIdx = header.indexOf(" ");
  if (spaceIdx === -1 || header.slice(0, spaceIdx).toLowerCase() !== "basic") {
    return new Response("Unauthorized", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Pineapple CF", charset="UTF-8"' },
    });
  }

  const decoded = decodeBase64Utf8(header.slice(spaceIdx + 1).trim());
  if (!decoded) {
    return new Response("Unauthorized", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Pineapple CF", charset="UTF-8"' },
    });
  }

  const sep = decoded.indexOf(":");
  if (sep === -1) {
    return new Response("Unauthorized", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Pineapple CF", charset="UTF-8"' },
    });
  }

  const user = decoded.slice(0, sep);
  const pass = decoded.slice(sep + 1);
  const [userOk, passOk] = await Promise.all([
    timingSafeStringEqual(user, env.AUTH_USER),
    timingSafeStringEqual(pass, env.AUTH_PASS),
  ]);

  if (!userOk || !passOk) {
    return new Response("Unauthorized", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Pineapple CF", charset="UTF-8"' },
    });
  }
  return null;
}

/** Validates Bearer or X-Quick-Token for the iOS Shortcuts quick-note endpoint. */
export async function requireQuickToken(request: Request, env: Env): Promise<Response | null> {
  if (!env.QUICK_TOKEN) {
    console.error(JSON.stringify({ message: "QUICK_TOKEN secret is missing" }));
    return Response.json({ error: "Quick token is not configured" }, { status: 500 });
  }

  const auth = request.headers.get("Authorization") ?? "";
  let provided = "";
  const spaceIdx = auth.indexOf(" ");
  if (spaceIdx !== -1 && auth.slice(0, spaceIdx).toLowerCase() === "bearer") {
    provided = auth.slice(spaceIdx + 1).trim();
  } else {
    provided = (request.headers.get("X-Quick-Token") ?? "").trim();
  }

  if (!provided || !(await timingSafeStringEqual(provided, env.QUICK_TOKEN))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}

export function stripEtag(raw: string | null): string {
  if (!raw) return "";
  return raw.trim().replace(/^W\//i, "").replace(/^"+|"+$/g, "");
}
