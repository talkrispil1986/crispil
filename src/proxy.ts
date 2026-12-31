// Redirects anyone who is not signed in to /login.
// Pages also check the session on the server (requireUser), so this is not the only guard.
export { auth as proxy } from "@/auth";

export const config = {
  matcher: ["/((?!api/auth|api/leads/intake|login|_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|crispil-logo-|fonts/).*)"],
};
