/* GET /api/v1/articles/{slug} — one published article of the key's organisation. */
import { ARTICLES_SLUG, authenticate, errorResponse, json, publishedWhere, serialiseArticle } from '@/lib/public-api';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await authenticate(request);
  if (auth instanceof Response) return auth;
  const { payload, organisation } = auth;
  const { slug } = await params;
  const result = await payload.find({
    collection: ARTICLES_SLUG,
    where: publishedWhere(organisation.id, { slug: { equals: slug } }) as never,
    limit: 1,
    depth: 0,
    draft: false,
    overrideAccess: true,
  });
  const article = result.docs[0];
  if (!article) return errorResponse(404, 'Article not found.');
  return json({ article: serialiseArticle(article, organisation, true) });
}
