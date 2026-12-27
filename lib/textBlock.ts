// TextBlock's editor is a plain <textarea> - what writers type is plain text,
// not markup. But the reader/preview render it via dangerouslySetInnerHTML
// (for DOMPurify-sanitized rich content support down the line). Feeding raw
// plain text straight into dangerouslySetInnerHTML means literal <, >, and &
// characters get interpreted as HTML and can silently vanish or mis-render.
//
// This escapes those characters first, then converts single newlines to <br>
// so paragraph breaks the writer typed are preserved once rendered as HTML.
export function plainTextToSafeHtml(text: string): string {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped.replace(/\n/g, '<br>');
}

// ---- Rich text ------------------------------------------------------------
// Text blocks keep `text` (plain, used for SEO snippets and as a fallback) and
// an optional `html`. `html` may only contain: escaped text, <br>, <b>, <i>,
// <u>, <h2>, <h3>, colour spans and http(s) links. Anything else is dropped.
// The same function runs on the server before saving and again before
// rendering, so stored markup can never be trusted.
const SPAN_OPEN = /^<span style="color:(#[0-9a-fA-F]{6})">$/;
const SIMPLE_OPEN = /^<(b|strong|i|em|u|h2|h3)>$/i;
const LINK_OPEN = /^<a href="([^"<>]*)"(?: (?:target|rel)="[^"<>]*")*>$/;
const CLOSE = /^<\/(b|strong|i|em|u|h2|h3|span|a)>$/i;
const ALIAS: Record<string, string> = { strong: 'b', em: 'i' };

const escapeText = (s: string) =>
  s.replace(/&(?!(?:amp|lt|gt|quot|nbsp|#39);)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function safeLink(raw: string): string | null {
  const href = raw.replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  try {
    const u = new URL(href);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.href.replace(/&/g, '&amp;').replace(/"/g, '%22').replace(/</g, '%3C').replace(/>/g, '%3E');
  } catch {
    return null;
  }
}

export function sanitizeRichHtml(input: string, maxLen = 80_000): string {
  const parts = input.slice(0, maxLen).split(/(<[^<>]*>)/g);
  const stack: string[] = [];
  let out = '';
  for (const part of parts) {
    if (!part) continue;
    if (!(part.startsWith('<') && part.endsWith('>'))) {
      out += escapeText(part);
      continue;
    }
    let m: RegExpMatchArray | null;
    if (/^<br\s*\/?>$/i.test(part)) {
      out += '<br>';
    } else if ((m = part.match(SPAN_OPEN))) {
      out += `<span style="color:${m[1].toLowerCase()}">`;
      stack.push('span');
    } else if ((m = part.match(SIMPLE_OPEN))) {
      const tag = ALIAS[m[1].toLowerCase()] ?? m[1].toLowerCase();
      out += `<${tag}>`;
      stack.push(tag);
    } else if ((m = part.match(LINK_OPEN))) {
      const href = safeLink(m[1]);
      if (href && !stack.includes('a')) {
        out += `<a href="${href}" target="_blank" rel="ugc nofollow noopener noreferrer">`;
        stack.push('a');
      }
    } else if ((m = part.match(CLOSE))) {
      const tag = ALIAS[m[1].toLowerCase()] ?? m[1].toLowerCase();
      const at = stack.lastIndexOf(tag);
      if (at !== -1) while (stack.length > at) out += `</${stack.pop()}>`;
    }
    // every other tag is discarded
  }
  while (stack.length) out += `</${stack.pop()}>`;
  return out;
}

// What to render for a text block: coloured html when present, otherwise the
// plain text escaped as before.
export function textBlockHtml(content: { text?: string; html?: string }): string {
  if (typeof content.html === 'string' && content.html) return sanitizeRichHtml(content.html);
  return plainTextToSafeHtml(content.text || '');
}

// Class for a writer's drop cap. The colour of the first letter comes from the
// normal colour picker; otherwise it is the same ink as the rest.
export function textBlockClass(content: { dropCap?: number }): string {
  return content.dropCap === 2 || content.dropCap === 3 ? `ed-rich ed-dropcap-${content.dropCap}` : 'ed-rich';
}

// Puts the end-of-article square right after the last words of a piece of rich
// html: ahead of any trailing blank lines, and inside a closing heading so it
// stays on the same line. `html` must already be sanitised.
export function withEndMark(html: string, color: string): string {
  const tail = html.match(/(?:<br>|\s|&nbsp;|<\/(?:b|i|u|span|a|h2|h3)>)*$/)![0];
  const body = html.slice(0, html.length - tail.length);
  const closers: string[] = tail.match(/<\/\w+>/g) || [];
  const mark = `&nbsp;<span class="ed-end" style="color:${color}" aria-hidden="true">&#9632;</span>`;
  const heading = closers.findIndex((t) => t === '</h2>' || t === '</h3>');
  const at = heading === -1 ? closers.length : heading;
  return body + closers.slice(0, at).join('') + mark + closers.slice(at).join('');
}

// The id of the last block that has words in it, if any.
export function lastTextBlockId(blocks: { id: string; type: string; content: any }[]): string | undefined {
  for (let i = blocks.length - 1; i >= 0; i--) {
    if (blocks[i].type === 'text' && blocks[i].content?.text?.trim()) return blocks[i].id;
  }
  return undefined;
}
