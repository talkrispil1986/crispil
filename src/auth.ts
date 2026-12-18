import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";

// Only these GitHub user IDs may sign in (comma-separated, numeric IDs, not usernames).
// If the variable is missing or empty, nobody can sign in.
const allowedGitHubIds = (process.env.AUTH_ALLOWED_GITHUB_IDS ?? "")
  .split(",")
  .map((id) => id.trim())
  .filter(Boolean);

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [GitHub],
  pages: { signIn: "/login", error: "/login" },
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  callbacks: {
    signIn({ account, profile }) {
      if (account?.provider !== "github" || !profile?.id) return false;
      return allowedGitHubIds.includes(String(profile.id));
    },
    jwt({ token, profile }) {
      if (profile?.id) token.githubId = String(profile.id);
      return token;
    },
    // Used by the proxy: only signed-in, allowed users get through.
    authorized({ auth }) {
      const id = (auth as { githubId?: string } | null)?.githubId;
      return !!auth?.user && !!id && allowedGitHubIds.includes(id);
    },
    session({ session, token }) {
      return { ...session, githubId: token.githubId as string | undefined };
    },
  },
});

/** Server-side guard for pages and server actions. Returns the session or null. */
export async function requireUser() {
  const session = await auth();
  const id = (session as { githubId?: string } | null)?.githubId;
  if (!session?.user || !id || !allowedGitHubIds.includes(id)) return null;
  return session;
}
