import { DurableObject } from "cloudflare:workers";
import {
  clearSessionCookieHeader,
  createSessionCookieHeader,
  requireApiAuth,
  requireBasicAuth,
  requireQuickToken,
  verifyCredentials,
} from "./auth";
import { handleCalDAV, handleCalendarsApi } from "./caldav";
import { createSqliteDb, initVaultSchema, SqliteDb } from "./db";
import { readJsonObject } from "./http";
import { exportVaultJson, handleNotesApi, handleQuickNote } from "./notes-api";
import { renderIconSvg, renderManifest, renderPwaHtml } from "./ui";
import { handleR2WebDAV } from "./r2-webdav";
import { handleWebDAV } from "./webdav";

const HTML_CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'";
const BACKUP_PREFIX = "_backups/vault-";
const MAX_STORED_BACKUPS = 7;

function withSecurityHeaders(
  response: Response,
  opts?: { isHtml?: boolean; noStore?: boolean },
): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("X-Frame-Options", "DENY");
  if (opts?.isHtml) {
    headers.set("Content-Security-Policy", HTML_CSP);
  }
  if (opts?.noStore || response.status === 401) {
    headers.set("Cache-Control", "no-store");
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export class PineappleVault extends DurableObject<Env> {
  private db: SqliteDb;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      initVaultSchema(this.ctx.storage.sql);
    });
    this.db = createSqliteDb(this.ctx.storage);
  }

  async exportBackupJson(): Promise<string> {
    return await exportVaultJson(this.db);
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const authUser = this.env.AUTH_USER || "user";

    try {
      let response: Response;
      if (path === "/api/quick") {
        response = await handleQuickNote(request, this.db);
      } else if (path === "/" || path === "/dav" || path.startsWith("/dav/")) {
        response = await handleCalDAV(request, this.db, authUser, url);
      } else if (path === "/notes" || path.startsWith("/notes/")) {
        response = await handleWebDAV(request, this.db, url);
      } else if (path === "/api/calendars" || path.startsWith("/api/calendars/")) {
        response = await handleCalendarsApi(request, this.db, url);
      } else if (path.startsWith("/api/")) {
        response = await handleNotesApi(request, this.db, url);
      } else {
        response = new Response("Not Found", { status: 404 });
      }
      if (request.body && !request.bodyUsed) {
        if (response.status === 413) {
          await request.body.cancel().catch(() => {});
        } else {
          await request.arrayBuffer();
        }
      }
      return response;
    } catch (error) {
      console.error(
        JSON.stringify({
          message: "vault durable object error",
          method: request.method.toUpperCase(),
          path,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
      return Response.json({ error: "Internal server error" }, { status: 500 });
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();
    const path = url.pathname;

    try {
      if (path === "/.well-known/caldav" || path === "/.well-known/caldav/") {
        return withSecurityHeaders(new Response(null, { status: 301, headers: { Location: "/dav/" } }));
      }

      if (method === "GET" && path === "/manifest.webmanifest") {
        return withSecurityHeaders(
          new Response(renderManifest(), {
            status: 200,
            headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
          }),
        );
      }

      if (method === "GET" && path === "/icon.svg") {
        return withSecurityHeaders(
          new Response(renderIconSvg(), {
            status: 200,
            headers: { "Content-Type": "image/svg+xml; charset=utf-8" },
          }),
        );
      }

      if (method === "GET" && path === "/") {
        return withSecurityHeaders(
          new Response(renderPwaHtml(), {
            status: 200,
            headers: { "Content-Type": "text/html; charset=utf-8" },
          }),
          { isHtml: true },
        );
      }

      if (path === "/webdav" || path.startsWith("/webdav/")) {
        const authErr = await requireBasicAuth(request, env, true);
        if (authErr) return withSecurityHeaders(authErr);
        return withSecurityHeaders(await handleR2WebDAV(request, env.WEBDAV_BUCKET, url));
      }

      if (path === "/api/session") {
        const isHttps = url.protocol === "https:";
        if (method === "POST") {
          if (!env.AUTH_USER || !env.AUTH_PASS) {
            console.error(JSON.stringify({ message: "AUTH_USER or AUTH_PASS secret is missing" }));
            return withSecurityHeaders(
              Response.json({ error: "Server authentication is not configured" }, { status: 500 }),
              { noStore: true },
            );
          }
          const parsed = await readJsonObject(request, 8192);
          if (!parsed.ok) {
            return withSecurityHeaders(
              Response.json({ error: parsed.error }, { status: parsed.status }),
              { noStore: true },
            );
          }
          const user = typeof parsed.data.user === "string" ? parsed.data.user : "";
          const pass = typeof parsed.data.pass === "string" ? parsed.data.pass : "";
          if (!user || !pass || !(await verifyCredentials(user, pass, env))) {
            return withSecurityHeaders(
              Response.json({ error: "Unauthorized" }, { status: 401 }),
              { noStore: true },
            );
          }
          const cookie = await createSessionCookieHeader(env, isHttps);
          return withSecurityHeaders(
            Response.json({ ok: true }, { headers: { "Set-Cookie": cookie } }),
            { noStore: true },
          );
        }
        if (method === "DELETE") {
          if (request.headers.get("X-Requested-With") !== "pineapple-ui") {
            return withSecurityHeaders(
              Response.json({ error: "Forbidden" }, { status: 403 }),
              { noStore: true },
            );
          }
          return withSecurityHeaders(
            Response.json({ ok: true }, { headers: { "Set-Cookie": clearSessionCookieHeader(isHttps) } }),
            { noStore: true },
          );
        }
        return withSecurityHeaders(
          Response.json({ error: "Method not allowed" }, { status: 405 }),
          { noStore: true },
        );
      }

      const isVaultRoute =
        path === "/" ||
        path === "/dav" ||
        path.startsWith("/dav/") ||
        path === "/notes" ||
        path.startsWith("/notes/") ||
        path.startsWith("/api/");

      if (!isVaultRoute) {
        return withSecurityHeaders(new Response("Not Found", { status: 404 }));
      }

      const isApi = path.startsWith("/api/");
      const authErr =
        path === "/api/quick"
          ? await requireQuickToken(request, env)
          : isApi
            ? await requireApiAuth(request, env)
            : await requireBasicAuth(request, env, true);
      if (authErr) return withSecurityHeaders(authErr, { noStore: isApi });

      const stub = env.VAULT.getByName(env.AUTH_USER || "default");

      if (method === "POST" && path === "/api/backup") {
        const payload = await stub.exportBackupJson();
        const day = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
        const key = `${BACKUP_PREFIX}${day}.json`;
        await env.WEBDAV_BUCKET.put(key, payload, {
          httpMetadata: { contentType: "application/json; charset=utf-8" },
        });
        const keys: string[] = [];
        let cursor: string | undefined;
        do {
          const page = await env.WEBDAV_BUCKET.list({ prefix: BACKUP_PREFIX, cursor });
          for (const obj of page.objects) keys.push(obj.key);
          cursor = page.truncated ? page.cursor : undefined;
        } while (cursor);
        keys.sort().reverse();
        const toDelete = keys.slice(MAX_STORED_BACKUPS);
        if (toDelete.length > 0) {
          await env.WEBDAV_BUCKET.delete(toDelete);
        }
        return withSecurityHeaders(
          Response.json({
            ok: true,
            key,
            bytes: new TextEncoder().encode(payload).byteLength,
            kept: Math.min(keys.length, MAX_STORED_BACKUPS),
          }),
          { noStore: true },
        );
      }

      return withSecurityHeaders(await stub.fetch(request), { noStore: isApi });
    } catch (error) {
      console.error(
        JSON.stringify({
          message: "unhandled request error",
          method,
          path,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
      return withSecurityHeaders(Response.json({ error: "Internal server error" }, { status: 500 }), {
        noStore: path.startsWith("/api/"),
      });
    }
  },
} satisfies ExportedHandler<Env>;
