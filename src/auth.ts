const encoder = new TextEncoder();
const SESSION_COOKIE_NAME = "pineapple_session";
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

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
export async function requireBasicAuth(request: Request, env: Env, challenge = true): Promise<Response | null> {
  if (!env.AUTH_USER || !env.AUTH_PASS) {
    console.error(JSON.stringify({ message: "AUTH_USER or AUTH_PASS secret is missing" }));
    return Response.json({ error: "Server authentication is not configured" }, { status: 500 });
  }

  const unauthorized = () =>
    challenge
      ? new Response("Unauthorized", {
          status: 401,
          headers: { "WWW-Authenticate": 'Basic realm="Pineapple CF", charset="UTF-8"' },
        })
      : Response.json({ error: "Unauthorized" }, { status: 401 });

  const header = request.headers.get("Authorization") ?? "";
  const spaceIdx = header.indexOf(" ");
  if (spaceIdx === -1 || header.slice(0, spaceIdx).toLowerCase() !== "basic") {
    return unauthorized();
  }

  const decoded = decodeBase64Utf8(header.slice(spaceIdx + 1).trim());
  if (!decoded) {
    return unauthorized();
  }

  const sep = decoded.indexOf(":");
  if (sep === -1) {
    return unauthorized();
  }

  const user = decoded.slice(0, sep);
  const pass = decoded.slice(sep + 1);
  if (!(await verifyCredentials(user, pass, env))) {
    return unauthorized();
  }
  return null;
}

export async function verifyCredentials(user: string, pass: string, env: Env): Promise<boolean> {
  const [userOk, passOk] = await Promise.all([
    timingSafeStringEqual(user, env.AUTH_USER),
    timingSafeStringEqual(pass, env.AUTH_PASS),
  ]);
  return userOk && passOk;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function signSessionExpiry(expStr: string, env: Env): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(`${env.AUTH_USER}:${env.AUTH_PASS}`),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(expStr));
  return bytesToBase64Url(new Uint8Array(sig));
}

export async function createSessionCookieHeader(env: Env, isHttps: boolean): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const sig = await signSessionExpiry(String(exp), env);
  return `${SESSION_COOKIE_NAME}=${exp}.${sig}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=${SESSION_TTL_SECONDS}${isHttps ? "; Secure" : ""}`;
}

export function clearSessionCookieHeader(isHttps: boolean): string {
  return `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/api; Max-Age=0${isHttps ? "; Secure" : ""}`;
}

export async function verifySessionCookie(request: Request, env: Env): Promise<boolean> {
  const cookieHeader = request.headers.get("Cookie") ?? "";
  let rawToken = "";
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    const prefix = `${SESSION_COOKIE_NAME}=`;
    if (trimmed.startsWith(prefix)) {
      rawToken = trimmed.slice(prefix.length);
      break;
    }
  }
  const dot = rawToken.indexOf(".");
  if (dot <= 0) return false;
  const expStr = rawToken.slice(0, dot);
  const sig = rawToken.slice(dot + 1);
  if (!/^\d+$/.test(expStr) || !sig) return false;
  const exp = Number(expStr);
  if (!Number.isSafeInteger(exp) || exp <= Math.floor(Date.now() / 1000)) return false;
  const expectedSig = await signSessionExpiry(expStr, env);
  return await timingSafeStringEqual(sig, expectedSig);
}

/** Authenticates /api/* callers via either Basic Auth or HttpOnly session cookie (+ CSRF header on writes). */
export async function requireApiAuth(request: Request, env: Env): Promise<Response | null> {
  if (!env.AUTH_USER || !env.AUTH_PASS) {
    console.error(JSON.stringify({ message: "AUTH_USER or AUTH_PASS secret is missing" }));
    return Response.json({ error: "Server authentication is not configured" }, { status: 500 });
  }
  const authHeader = request.headers.get("Authorization") ?? "";
  const spaceIdx = authHeader.indexOf(" ");
  if (spaceIdx !== -1 && authHeader.slice(0, spaceIdx).toLowerCase() === "basic") {
    return await requireBasicAuth(request, env, false);
  }
  if (!(await verifySessionCookie(request, env))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD" && request.headers.get("X-Requested-With") !== "pineapple-ui") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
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
