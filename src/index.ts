import { DurableObject } from "cloudflare:workers";
import { requireBasicAuth, requireQuickToken } from "./auth";
import { handleCalDAV, handleCalendarsApi } from "./caldav";
import { createSqliteDb, initVaultSchema, SqliteDb } from "./db";
import { handleNotesApi, handleQuickNote } from "./notes-api";
import { renderIconSvg, renderManifest, renderPwaHtml } from "./ui";
import { handleR2WebDAV } from "./r2-webdav";
import { handleWebDAV } from "./webdav";

export class PineappleVault extends DurableObject<Env> {
  private db: SqliteDb;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      initVaultSchema(this.ctx.storage.sql);
    });
    this.db = createSqliteDb(this.ctx.storage);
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
        await request.arrayBuffer();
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
        return new Response(null, { status: 301, headers: { Location: "/dav/" } });
      }

      if (method === "GET" && path === "/manifest.webmanifest") {
        return new Response(renderManifest(), {
          status: 200,
          headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
        });
      }

      if (method === "GET" && path === "/icon.svg") {
        return new Response(renderIconSvg(), {
          status: 200,
          headers: { "Content-Type": "image/svg+xml; charset=utf-8" },
        });
      }

      if (method === "GET" && path === "/") {
        return new Response(renderPwaHtml(), {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      }

      if (path === "/webdav" || path.startsWith("/webdav/")) {
        const authErr = await requireBasicAuth(request, env, true);
        if (authErr) return authErr;
        return await handleR2WebDAV(request, env.WEBDAV_BUCKET, url);
      }

      const isVaultRoute =
        path === "/" ||
        path === "/dav" ||
        path.startsWith("/dav/") ||
        path === "/notes" ||
        path.startsWith("/notes/") ||
        path.startsWith("/api/");

      if (!isVaultRoute) {
        return new Response("Not Found", { status: 404 });
      }

      const authErr =
        path === "/api/quick"
          ? await requireQuickToken(request, env)
          : await requireBasicAuth(request, env, !path.startsWith("/api/"));
      if (authErr) return authErr;

      const stub = env.VAULT.getByName(env.AUTH_USER || "default");
      return await stub.fetch(request);
    } catch (error) {
      console.error(
        JSON.stringify({
          message: "unhandled request error",
          method,
          path,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
      return Response.json({ error: "Internal server error" }, { status: 500 });
    }
  },
} satisfies ExportedHandler<Env>;
