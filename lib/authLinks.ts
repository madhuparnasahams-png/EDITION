// Sends signed-out visitors to sign in / sign up and brings them back to the
// page they were on. Clerk reads `redirect_url` and keeps it when the visitor
// switches between the two forms.
export function authHref(kind: 'sign-in' | 'sign-up', returnTo?: string | null) {
  return returnTo ? `/${kind}?redirect_url=${encodeURIComponent(returnTo)}` : `/${kind}`;
}

// For buttons (like, follow, cache...): most people pressing one while signed
// out do not have an account yet, so start them on sign up.
export function goToSignUp() {
  window.location.href = authHref('sign-up', window.location.pathname + window.location.search);
}
