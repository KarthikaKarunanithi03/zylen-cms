import config from '@payload-config';
import { getPayload, type Payload } from 'payload';
import type { Article, Media, Organisation } from '../payload-types';
import { API_KEYS_SLUG, ARTICLES_SLUG, MEDIA_SLUG } from '../constants';
import { bearerToken, hashKey } from './api-keys';
import { imageIds, lexicalToHtml } from './lexical-html';
import { articleUrl } from './slug';

export type ApiContext = { payload: Payload; organisation: Organisation };

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', ...headers },
  });

export const errorResponse = (status: number, message: string) => json({ error: message }, status);

/**
 * The organisation an API request belongs to, from its `Authorization: Bearer <key>` header.
 * The key alone decides the organisation. Revoked keys and suspended organisations are refused.
 */
export async function authenticate(request: Request): Promise<ApiContext | Response> {
  const token = bearerToken(request.headers.get('authorization'));
  if (!token) return errorResponse(401, 'Missing or malformed API key. Send "Authorization: Bearer zk_…".');
  const payload = await getPayload({ config });
  const found = await payload.find({
    collection: API_KEYS_SLUG,
    where: { keyHash: { equals: hashKey(token) }, revoked: { not_equals: true } },
    depth: 1,
    limit: 1,
    overrideAccess: true,
  });
  const key = found.docs[0];
  const organisation = key?.organisation;
  if (!key || !organisation || typeof organisation !== 'object' || organisation.status !== 'active') {
    return errorResponse(401, 'Invalid API key.');
  }
  // Best effort, not awaited by the response.
  void payload
    .update({ collection: API_KEYS_SLUG, id: key.id, data: { lastUsedAt: new Date().toISOString() }, overrideAccess: true })
    .catch(() => undefined);
  return { payload, organisation };
}

type Id = string | number;
const SIZE_NAMES = ['thumbnail', 'card', 'large'] as const;

/** An absolute URL for a stored file: Vercel Blob URLs already are; local ones get the request's origin. */
function absolute(url: string | null | undefined, origin: string): string | null {
  if (!url) return null;
  try {
    return new URL(url, origin).toString();
  } catch {
    return null;
  }
}

export type PublicImage = {
  id: Id;
  url: string;
  alt: string;
  caption: string | null;
  width: number | null;
  height: number | null;
  sizes: Partial<Record<(typeof SIZE_NAMES)[number], { url: string; width: number | null; height: number | null }>>;
};

function serialiseImage(media: Media, origin: string): PublicImage | null {
  const url = absolute(media.url, origin);
  if (!url) return null;
  const sizes: PublicImage['sizes'] = {};
  for (const name of SIZE_NAMES) {
    const s = media.sizes?.[name];
    const sUrl = absolute(s?.url, origin);
    if (s && sUrl && s.filename) sizes[name] = { url: sUrl, width: s.width ?? null, height: s.height ?? null };
  }
  return { id: media.id, url, alt: media.alt, caption: media.caption ?? null, width: media.width ?? null, height: media.height ?? null, sizes };
}

const idOf = (value: unknown): Id | null =>
  value && typeof value === 'object' && 'id' in value ? (value as { id: Id }).id : typeof value === 'string' || typeof value === 'number' ? value : null;

/**
 * Loads, in one query, the cover images (and, with bodies, the in-body images) of these articles.
 * Only images of the key's own organisation are returned, so an article can never show another
 * organisation's image.
 */
export async function loadImages(payload: Payload, organisationId: Id, articles: Article[], withBody: boolean, origin: string) {
  const ids = new Set<Id>();
  for (const a of articles) {
    const cover = idOf(a.coverImage);
    if (cover != null) ids.add(cover);
    if (withBody) imageIds(a.body).forEach((id) => ids.add(id));
  }
  const images = new Map<string, PublicImage>();
  if (ids.size === 0) return images;
  const found = await payload.find({
    collection: MEDIA_SLUG,
    where: { and: [{ id: { in: [...ids] } }, { organisation: { equals: organisationId } }] },
    limit: ids.size,
    pagination: false,
    depth: 0,
    overrideAccess: true,
  });
  for (const m of found.docs) {
    const img = serialiseImage(m, origin);
    if (img) images.set(String(m.id), img);
  }
  return images;
}

export function serialiseArticle(article: Article, organisation: Organisation, withBody: boolean, images: Map<string, PublicImage>) {
  const slug = article.slug ?? '';
  const coverId = idOf(article.coverImage);
  const image = (id: Id) => images.get(String(id));
  return {
    id: article.id,
    slug,
    title: article.title,
    summary: article.summary ?? null,
    coverImage: coverId == null ? null : (image(coverId) ?? null),
    publishedAt: article.publishedAt ?? null,
    updatedAt: article.updatedAt,
    url: articleUrl(organisation.siteUrl, organisation.articlePath, slug),
    ...(withBody ? { bodyHtml: lexicalToHtml(article.body, { image }), bodyJson: article.body } : {}),
  };
}

/** Only published articles of the key's organisation. */
export function publishedWhere(organisationId: number | string, extra: Record<string, unknown> = {}) {
  return { and: [{ organisation: { equals: organisationId } }, { _status: { equals: 'published' } }, extra] };
}

export { ARTICLES_SLUG, json };
