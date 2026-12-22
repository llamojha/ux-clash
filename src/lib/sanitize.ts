// Caps checked before DOMPurify/jsdom runs: it is quadratic on long runs of unclosed formatting tags
// (13,000 "<b>" took ~114 s). Real pages stay far below both limits.
const MAX_TAGS = 1500
const MAX_DEPTH = 50
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"])

/** True when the markup has too many tags or is nested too deeply to sanitise safely. Linear time. */
export function htmlTooComplex(html: string): boolean {
  let lt = 0
  for (let i = html.indexOf("<"); i !== -1; i = html.indexOf("<", i + 1)) if (++lt > MAX_TAGS) return true
  let depth = 0
  for (const m of html.matchAll(/<(\/?)([a-z][a-z0-9-]*)[^>]*?(\/?)>/gi)) {
    if (m[3] || VOID.has(m[2].toLowerCase())) continue
    depth += m[1] ? -1 : 1
    if (depth > MAX_DEPTH) return true
    if (depth < 0) depth = 0
  }
  return false
}

/** Sanitize user HTML — strips scripts, event handlers, dangerous tags */
export function sanitizeHtml(html: string): string {
  // Keep jsdom initialization inside the handler, after method and access checks.
  // Preview rendering is synchronous. Let load failures abort the write.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const DOMPurify: typeof import("isomorphic-dompurify") = require("isomorphic-dompurify")
  return DOMPurify.sanitize(html, {
    FORBID_TAGS: ["script", "iframe", "object", "embed", "form"],
    FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover", "onfocus", "onblur"],
  })
}

/**
 * Strip @import and external url() references from CSS, and neutralise every "<" that could start a tag
 * (e.g. "</style>"): the CSS is inlined in a <style> element, so it must never be able to close it.
 * "<" before whitespace, a digit or "=" (media range syntax) is kept: it cannot open a tag.
 */
export function sanitizeCss(css: string): string {
  return css
    .replace(/<(?![\s\d=])/g, "\\3c ")
    .replace(/@import\b[^;]*;/gi, "")
    .replace(/url\s*\(\s*['"]?https?:\/\/[^)]*\)/gi, "url()")
}
