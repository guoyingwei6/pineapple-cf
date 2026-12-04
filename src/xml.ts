function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function xmlEscape(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function xmlUnescape(str: string): string {
  return str
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, "&");
}

export function xmlResponse(body: string, status = 207, extraHeaders?: HeadersInit): Response {
  const headers = new Headers(extraHeaders);
  headers.set("Content-Type", "application/xml; charset=utf-8");
  return new Response(`<?xml version="1.0" encoding="utf-8"?>\n${body}`, { status, headers });
}

export function hasXmlTag(xml: string, localName: string): boolean {
  const re = new RegExp(`<(?:[a-zA-Z0-9_-]+:)?${escapeRegExp(localName)}(?=[\\s>/])`, "i");
  return re.test(xml);
}

export function extractTagText(xml: string, localName: string): string | null {
  const name = escapeRegExp(localName);
  const re = new RegExp(
    `<(?:[a-zA-Z0-9_-]+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[a-zA-Z0-9_-]+:)?${name}>`,
    "i",
  );
  const m = xml.match(re);
  return m ? xmlUnescape(m[1].trim()) : null;
}

export function extractAllTagTexts(xml: string, localName: string): string[] {
  const name = escapeRegExp(localName);
  const re = new RegExp(
    `<(?:[a-zA-Z0-9_-]+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[a-zA-Z0-9_-]+:)?${name}>`,
    "gi",
  );
  const out: string[] = [];
  for (const m of xml.matchAll(re)) {
    const val = xmlUnescape(m[1].trim());
    if (val) out.push(val);
  }
  return out;
}

export function extractCompNames(xml: string): string[] {
  const out: string[] = [];
  const re = /<(?:[a-zA-Z0-9_-]+:)?comp\b[^>]*\bname=["']([^"']+)["']/gi;
  for (const m of xml.matchAll(re)) {
    const name = m[1].trim().toUpperCase();
    if (name && !out.includes(name)) out.push(name);
  }
  return out;
}

export function extractCompFilter(xml: string): string[] {
  const out: string[] = [];
  const re = /<(?:[a-zA-Z0-9_-]+:)?comp-filter\b[^>]*\bname=["']([^"']+)["']/gi;
  for (const m of xml.matchAll(re)) {
    const name = m[1].trim().toUpperCase();
    if (name && name !== "VCALENDAR" && !out.includes(name)) out.push(name);
  }
  return out;
}

export function extractTimeRange(xml: string): { start?: string; end?: string } | null {
  const m = xml.match(/<(?:[a-zA-Z0-9_-]+:)?time-range\b([^>]*)\/?>/i);
  if (!m) return null;
  const attrs = m[1];
  const start = attrs.match(/\bstart=["']([^"']+)["']/i)?.[1];
  const end = attrs.match(/\bend=["']([^"']+)["']/i)?.[1];
  return start || end ? { start, end } : null;
}
