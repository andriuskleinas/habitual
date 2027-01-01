/**
 * Facts about the product that the policy pages, the footer and the phone apps
 * all quote. Support details come from the environment so nobody's address is
 * committed to a public repository.
 */

export const REPO_URL = "https://github.com/andriuskleinas/habitual";

/** Set `NEXT_PUBLIC_SUPPORT_EMAIL`; until then, support points at GitHub. */
export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || null;
export const SUPPORT_HREF = SUPPORT_EMAIL
  ? `mailto:${SUPPORT_EMAIL}`
  : `${REPO_URL}/issues`;
export const SUPPORT_LABEL = SUPPORT_EMAIL ?? "the Habitual issue tracker";

/** Shown at the top of both policies. Bump it when either one changes. */
export const POLICY_UPDATED = "January 1, 2027";
