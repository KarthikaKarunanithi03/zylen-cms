/**
 * Lexical rich text → safe HTML, by allow-list: paragraph, h2/h3, bold/italic/underline,
 * lists, quote, line breaks, links with safe protocols, and images from the organisation's
 * image library. Unknown nodes render nothing, and every text value is escaped, so no raw HTML,
 * scripts or iframes can come through.
 */
type Id = string | number;
type Node = {
  type?: string;
  tag?: string;
  listType?: string;
  text?: string;
  format?: number | string;
  url?: string;
  relationTo?: string;
  value?: Id | { id?: Id } | null;
  fields?: { url?: string; newTab?: boolean; linkType?: string };
  children?: Node[];
};

/** An image as the renderer needs it: an absolute http(s) URL plus its text. */
export type HtmlImage = { url: string; alt: string; width?: number | null; height?: number | null; caption?: string | null };

export type RenderOptions = {
  /** Looks up an image by id. Return undefined for images that must not be shown (e.g. another organisation's). */
  image?: (id: Id) => HtmlImage | undefined;
};

const IMAGE_COLLECTION = 'media';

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

function idOf(value: Node['value']): Id | null {
  if (value == null) return null;
  if (typeof value === 'object') return value.id ?? null;
  return value;
}

/** Ids of every image placed in the rich text, so callers can load them in one query. */
export function imageIds(value: unknown): Id[] {
  const ids = new Set<Id>();
  const walk = (node: Node | undefined) => {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'upload' && node.relationTo === IMAGE_COLLECTION) {
      const id = idOf(node.value);
      if (id != null) ids.add(id);
    }
    if (Array.isArray(node.children)) node.children.forEach(walk);
  };
  if (value && typeof value === 'object') walk((value as { root?: Node }).root);
  return [...ids];
}

function imageHtml(node: Node, options: RenderOptions): string {
  if (node.relationTo !== IMAGE_COLLECTION) return '';
  const id = idOf(node.value);
  const image = id == null ? undefined : options.image?.(id);
  const src = image ? safeUrl(image.url) : null;
  if (!image || !src || !/^https?:/.test(src)) return '';
  const size = (name: string, v: number | null | undefined) => (typeof v === 'number' && v > 0 ? ` ${name}="${Math.round(v)}"` : '');
  const img = `<img src="${escapeHtml(src)}" alt="${escapeHtml(image.alt ?? '')}"${size('width', image.width)}${size('height', image.height)} loading="lazy" decoding="async">`;
  const caption = image.caption?.trim() ? `<figcaption>${escapeHtml(image.caption.trim())}</figcaption>` : '';
  return `<figure>${img}${caption}</figure>`;
}

function render(node: Node, options: RenderOptions): string {
  const children = (n: Node) => (Array.isArray(n.children) ? n.children.map((c) => render(c, options)).join('') : '');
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
    case 'upload':
      return imageHtml(node, options);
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

export function lexicalToHtml(value: unknown, options: RenderOptions = {}): string {
  if (!value || typeof value !== 'object') return '';
  const root = (value as { root?: Node }).root;
  return root ? render(root, options) : '';
}
