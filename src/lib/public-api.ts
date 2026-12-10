import config from '@payload-config';
import { getPayload, type Payload } from 'payload';
import type { Article, Organisation } from '../payload-types';
import { API_KEYS_SLUG, ARTICLES_SLUG } from '../constants';
import { bearerToken, hashKey } from './api-keys';
import { lexicalToHtml } from './lexical-html';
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

export function serialiseArticle(article: Article, organisation: Organisation, withBody: boolean) {
  const slug = article.slug ?? '';
  return {
    id: article.id,
    slug,
    title: article.title,
    summary: article.summary ?? null,
    publishedAt: article.publishedAt ?? null,
    updatedAt: article.updatedAt,
    url: articleUrl(organisation.siteUrl, organisation.articlePath, slug),
    ...(withBody ? { bodyHtml: lexicalToHtml(article.body), bodyJson: article.body } : {}),
  };
}

/** Only published articles of the key's organisation. */
export function publishedWhere(organisationId: number | string, extra: Record<string, unknown> = {}) {
  return { and: [{ organisation: { equals: organisationId } }, { _status: { equals: 'published' } }, extra] };
}

export { ARTICLES_SLUG, json };
