/**
 * Utilitários de rich text compartilhados entre editor, página pública e servidor.
 * O conteúdo é armazenado como HTML sanitizado (allowlist restrita).
 */

const ALLOWED_TAGS = new Set([
  "p", "br", "strong", "b", "em", "i", "u", "s", "strike", "span", "a",
  "ul", "ol", "li", "h1", "h2", "h3", "h4", "blockquote", "code", "mark",
]);

const ALLOWED_ATTRS: Record<string, Set<string>> = {
  a: new Set(["href", "target", "rel"]),
  span: new Set(["style"]),
  p: new Set(["style"]),
  h1: new Set(["style"]),
  h2: new Set(["style"]),
  h3: new Set(["style"]),
  h4: new Set(["style"]),
  li: new Set(["style"]),
};

const SAFE_STYLE = /^(color|font-size|text-align|background-color)$/;

function sanitizeStyle(value: string) {
  return value
    .split(";")
    .map((decl) => decl.trim())
    .filter(Boolean)
    .map((decl) => {
      const idx = decl.indexOf(":");
      if (idx < 0) return null;
      const prop = decl.slice(0, idx).trim().toLowerCase();
      const val = decl.slice(idx + 1).trim();
      if (!SAFE_STYLE.test(prop)) return null;
      if (/url\(|expression|javascript:/i.test(val)) return null;
      return `${prop}: ${val}`;
    })
    .filter(Boolean)
    .join("; ");
}

function sanitizeAttrs(tag: string, raw: string) {
  const allowed = ALLOWED_ATTRS[tag];
  if (!allowed) return "";
  const out: string[] = [];
  const attrRe = /([a-zA-Z-]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(raw))) {
    const name = m[1]!.toLowerCase();
    const value = (m[3] ?? m[4] ?? "").trim();
    if (!allowed.has(name)) continue;
    if (name === "style") {
      const style = sanitizeStyle(value);
      if (style) out.push(`style="${style}"`);
      continue;
    }
    if (name === "href") {
      if (!/^(https?:|mailto:|tel:|\/)/i.test(value)) continue;
      out.push(`href="${value.replace(/"/g, "&quot;")}"`);
      continue;
    }
    if (name === "target") out.push('target="_blank"');
    if (name === "rel") out.push('rel="noopener noreferrer"');
  }
  if (tag === "a" && out.some((a) => a.startsWith("target"))) {
    if (!out.some((a) => a.startsWith("rel"))) out.push('rel="noopener noreferrer"');
  }
  return out.length ? " " + out.join(" ") : "";
}

/** Remove tags/atributos perigosos, mantendo a formatação permitida. */
export function sanitizeHtml(input: string | null | undefined): string {
  if (!input) return "";
  let html = String(input);
  html = html.replace(/<!--[\s\S]*?-->/g, "");
  html = html.replace(/<\s*(script|style|iframe|object|embed|svg|math)[\s\S]*?<\s*\/\s*\1\s*>/gi, "");
  return html.replace(/<\s*(\/?)\s*([a-zA-Z0-9]+)((?:[^>"']|"[^"]*"|'[^']*')*)>/g, (_all, close: string, tagRaw: string, attrs: string) => {
    const tag = tagRaw.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return "";
    if (close) return `</${tag}>`;
    if (tag === "br") return "<br>";
    return `<${tag}${sanitizeAttrs(tag, attrs)}>`;
  });
}

function escapeHtml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Converte textos legados (com **negrito** e quebras de linha) em HTML. */
export function legacyToHtml(text: string | null | undefined): string {
  if (!text) return "";
  const escaped = escapeHtml(text).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  return escaped
    .split(/\n{2,}/)
    .map((block) => `<p>${block.replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/** HTML pronto para exibição: usa o rich text quando existir, senão converte o texto legado. */
export function displayHtml(html: string | null | undefined, legacy: string | null | undefined): string {
  const rich = sanitizeHtml(html);
  if (rich.replace(/<[^>]*>/g, "").trim() || /<(br|img)/i.test(rich)) return rich;
  return legacyToHtml(legacy);
}

/** Texto puro a partir de HTML (para salvar em colunas de texto e usar em metadados). */
export function htmlToText(html: string | null | undefined): string {
  if (!html) return "";
  return html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/\s*(p|div|li|h[1-4])\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function isEmptyHtml(html: string | null | undefined) {
  return !htmlToText(html) && !/<(br|img)/i.test(html ?? "");
}
