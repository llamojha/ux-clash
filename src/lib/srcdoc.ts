import { sanitizeHtml, sanitizeCss } from "@/lib/sanitize"

// Tailwind browser build pinned to an exact version and self-hosted (public/tailwind),
// so previews do not depend on a third-party CDN. To upgrade: replace the file and this constant.
// Relative URL: an srcdoc document resolves it against the embedding page.
const TAILWIND_SRC = "/tailwind/tailwindcss-browser-4.3.5.js"
const TAILWIND_NONCE = "uxc-tw"

// Only the Tailwind script (by nonce) may run; no network access except data:/https: images.
const CSP = [
  "default-src 'none'",
  `script-src 'nonce-${TAILWIND_NONCE}'`,
  "style-src 'unsafe-inline'",
  "img-src data: https:",
  "font-src data:",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ")

export function buildSrcdoc(html: string, css: string) {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="no-referrer">
<meta name="viewport" content="width=device-width,initial-scale=1">
<script nonce="${TAILWIND_NONCE}" src="${TAILWIND_SRC}"><\/script>
<style>${sanitizeCss(css)}</style>
</head>
<body style="background:#fff">${sanitizeHtml(html)}</body>
</html>`
}
