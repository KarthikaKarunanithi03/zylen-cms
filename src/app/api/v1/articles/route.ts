/* GET /api/v1/articles?page=&limit= — the key's organisation's published articles, newest first. */
import { ARTICLES_SLUG, authenticate, json, publishedWhere, serialiseArticle } from '@/lib/public-api';

export const dynamic = 'force-dynamic';

const intParam = (value: string | null, fallback: number, max: number) => {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : fallback;
};

export async function GET(request: Request) {
  const auth = await authenticate(request);
  if (auth instanceof Response) return auth;
  const { payload, organisation } = auth;
  const params = new URL(request.url).searchParams;
  const result = await payload.find({
    collection: ARTICLES_SLUG,
    where: publishedWhere(organisation.id) as never,
    sort: '-publishedAt',
    page: intParam(params.get('page'), 1, 10_000),
    limit: intParam(params.get('limit'), 10, 50),
    depth: 0,
    draft: false,
    overrideAccess: true,
  });
  return json({
    articles: result.docs.map((a) => serialiseArticle(a, organisation, false)),
    page: result.page,
    totalPages: result.totalPages,
    total: result.totalDocs,
  });
}
