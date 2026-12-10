/** URL slug from a title: lowercase ASCII letters, digits and single hyphens. */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96)
    .replace(/-+$/g, '');
}

/** Fills an organisation's article path pattern, e.g. "/blog/{slug}". */
export function articlePath(pattern: string | null | undefined, slug: string): string {
  const p = pattern && pattern.includes('{slug}') ? pattern : '/blog/{slug}';
  return p.replace('{slug}', encodeURIComponent(slug));
}

/** Absolute article URL on the organisation's site, or null if no site URL is set. */
export function articleUrl(siteUrl: string | null | undefined, pattern: string | null | undefined, slug: string): string | null {
  if (!siteUrl) return null;
  return siteUrl.replace(/\/+$/, '') + articlePath(pattern, slug);
}
