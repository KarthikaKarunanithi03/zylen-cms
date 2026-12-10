/*
 * An organisation's own sign-in link: /{code}/login. Shows the organisation's name and asks
 * for email + password only. Unknown and suspended codes get the same neutral page, so links
 * cannot be used to find out which organisations exist.
 */
import config from '@payload-config';
import { getPayload } from 'payload';
import { ORGANISATIONS_SLUG } from '@/constants';
import { normaliseOrgCode } from '@/lib/org-code';
import { signIn } from './actions';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ org: string }>;
  searchParams: Promise<{ error?: string }>;
};

export default async function OrgLoginPage({ params, searchParams }: Props) {
  const code = normaliseOrgCode(decodeURIComponent((await params).org));
  const { error } = await searchParams;
  const payload = await getPayload({ config });
  const orgs = await payload.find({
    collection: ORGANISATIONS_SLUG,
    where: { code: { equals: code }, status: { equals: 'active' } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  });
  const organisation = orgs.docs[0];

  if (!organisation) {
    return (
      <main className="card">
        <h1>Sign-in link not recognised</h1>
        <p className="sub">Check the link your organisation gave you, or ask your organisation&apos;s admin for it.</p>
      </main>
    );
  }

  return (
    <main className="card">
      <h1>{organisation.name}</h1>
      <p className="sub">Sign in to manage your content</p>
      {error ? (
        <p className="error" role="alert">
          The details you entered are incorrect.
        </p>
      ) : null}
      <form action={signIn.bind(null, code)}>
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required autoFocus />
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
        <button type="submit">Sign in</button>
      </form>
      <p className="foot">Powered by Zylen CMS</p>
    </main>
  );
}
