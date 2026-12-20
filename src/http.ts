export const MAX_TEXT_BODY_BYTES = 2 * 1024 * 1024;
export const MAX_CHUNKED_R2_PUT_BYTES = 16 * 1024 * 1024;

export function safeDecodeURIComponent(raw: string): string | null {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

export async function readBytesWithLimit(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; bytes: Uint8Array } | { ok: false }> {
  const lenHeader = request.headers.get("Content-Length");
  if (lenHeader !== null) {
    const parsedLen = Number(lenHeader);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      await request.body?.cancel().catch(() => {});
      return { ok: false };
    }
  }
  if (!request.body) {
    return { ok: true, bytes: new Uint8Array(0) };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return { ok: false };
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, bytes };
}

export async function readTextWithLimit(
  request: Request,
  maxBytes = MAX_TEXT_BODY_BYTES,
): Promise<{ ok: true; text: string } | { ok: false }> {
  const res = await readBytesWithLimit(request, maxBytes);
  if (!res.ok) return res;
  return { ok: true, text: new TextDecoder().decode(res.bytes) };
}

export async function readJsonObject(
  request: Request,
  maxBytes = MAX_TEXT_BODY_BYTES,
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; status: 400 | 413; error: string }> {
  const res = await readTextWithLimit(request, maxBytes);
  if (!res.ok) {
    return { ok: false, status: 413, error: "Payload too large" };
  }
  try {
    const parsed = JSON.parse(res.text);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return { ok: true, data: parsed as Record<string, unknown> };
    }
  } catch {
    // Fall through to 400 response below.
  }
  return { ok: false, status: 400, error: "Invalid JSON body" };
}
