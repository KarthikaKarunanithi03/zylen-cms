/** Wordmark on the admin sign-in, forgot-password and reset pages (replaces Payload's logo). */
export function Logo() {
  return (
    <div className="zylen-logo" aria-label="Zylen CMS">
      <span className="zylen-logo__mark" aria-hidden="true">
        Z
      </span>
      <span className="zylen-logo__word">
        Zylen <span className="zylen-logo__cms">CMS</span>
      </span>
    </div>
  );
}
