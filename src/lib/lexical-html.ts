/**
 * Lexical rich text → safe HTML, by allow-list: paragraph, h2/h3, bold/italic/underline,
 * lists, quote, line breaks and links with safe protocols. Unknown nodes render nothing,
 * and every text value is escaped, so no raw HTML, scripts or iframes can come through.
 */
type Node = {
  type?: string;
  tag?: string;
  listType?: string;
  text?: string;
  format?: number | string;
  url?: string;
  fields?: { url?: string; newTab?: boolean; linkType?: string };
  children?: Node[];
};

const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);
const IS_BOLD = 1;
const IS_ITALIC = 2;
const IS_UNDERLINE = 8;

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Returns the URL if it uses an allowed protocol, else null. Relative URLs are refused. */
export function safeUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  try {
    const url = new URL(raw.trim());
    return SAFE_PROTOCOLS.has(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

function children(node: Node): string {
  return Array.isArray(node.children) ? node.children.map(render).join('') : '';
}

function render(node: Node): string {
  switch (node.type) {
    case 'root':
      return children(node);
    case 'paragraph': {
      const inner = children(node);
      return inner ? `<p>${inner}</p>` : '';
    }
    case 'heading':
      return node.tag === 'h2' || node.tag === 'h3' ? `<${node.tag}>${children(node)}</${node.tag}>` : `<p>${children(node)}</p>`;
    case 'quote':
      return `<blockquote>${children(node)}</blockquote>`;
    case 'list': {
      const tag = node.listType === 'number' ? 'ol' : 'ul';
      return `<${tag}>${children(node)}</${tag}>`;
    }
    case 'listitem':
      return `<li>${children(node)}</li>`;
    case 'linebreak':
      return '<br>';
    case 'link':
    case 'autolink': {
      const href = safeUrl(node.fields?.url ?? node.url);
      if (!href) return children(node);
      const target = node.fields?.newTab ? ' target="_blank"' : '';
      return `<a href="${escapeHtml(href)}" rel="noopener noreferrer"${target}>${children(node)}</a>`;
    }
    case 'text': {
      let html = escapeHtml(node.text ?? '');
      const format = typeof node.format === 'number' ? node.format : 0;
      if (format & IS_UNDERLINE) html = `<u>${html}</u>`;
      if (format & IS_ITALIC) html = `<em>${html}</em>`;
      if (format & IS_BOLD) html = `<strong>${html}</strong>`;
      return html;
    }
    default:
      return '';
  }
}

export function lexicalToHtml(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  const root = (value as { root?: Node }).root;
  return root ? render(root) : '';
}
