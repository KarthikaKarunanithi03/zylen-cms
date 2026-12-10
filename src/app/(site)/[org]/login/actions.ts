'use server';
import config from '@payload-config';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getPayload } from 'payload';
import { ORG_LOGIN_CONTEXT } from '@/collections/Users';
import { ORGANISATIONS_SLUG, TENANT_COOKIE, USERS_SLUG } from '@/constants';
import { normaliseOrgCode } from '@/lib/org-code';

/**
 * Signs a member in through their organisation's link. Any failure (unknown or suspended
 * organisation, wrong password, locked account, not a member) gives the same message.
 */
export async function signIn(code: string, formData: FormData): Promise<void> {
  const orgCode = normaliseOrgCode(code);
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const failed = `/${encodeURIComponent(orgCode)}/login?error=1`;
  if (!email || !password) redirect(failed);

  const payload = await getPayload({ config });
  const orgs = await payload.find({
    collection: ORGANISATIONS_SLUG,
    where: { code: { equals: orgCode }, status: { equals: 'active' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  });
  const organisation = orgs.docs[0];
  if (!organisation) redirect(failed);

  let token: string | undefined;
  let exp: number | undefined;
  try {
    const result = await payload.login({
      collection: USERS_SLUG,
      data: { email, password },
      context: { [ORG_LOGIN_CONTEXT]: organisation.id },
    });
    token = result.token;
    exp = result.exp;
  } catch {
    redirect(failed);
  }
  if (!token) redirect(failed);

  const jar = await cookies();
  const secure = process.env.NODE_ENV === 'production';
  const expires = exp ? new Date(exp * 1000) : undefined;
  jar.set(`${payload.config.cookiePrefix}-token`, token, { httpOnly: true, sameSite: 'lax', secure, path: '/', expires });
  jar.set(TENANT_COOKIE, String(organisation.id), { sameSite: 'lax', secure, path: '/', expires });
  redirect('/admin');
}
