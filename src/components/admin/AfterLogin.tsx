/**
 * Below the /admin/login form: points client staff to their organisation's own link, where they
 * must sign in. Names no organisation, so the page reveals nothing.
 */
export function AfterLogin() {
  return (
    <p className="zylen-login-foot">
      Work for a client organisation? Sign in with the link your organisation gave you, for example{' '}
      <span className="zylen-login-foot__code">/your-organisation/login</span>.
    </p>
  );
}
