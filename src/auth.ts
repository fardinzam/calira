import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { redirect } from "next/navigation";

export function isOwner(sub: unknown) {
  const owner = process.env.AUTH_OWNER_SUB?.trim();
  return Boolean(owner) && sub === owner;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      authorization: {
        params: { scope: "openid email profile", prompt: "select_account" },
      },
      checks: ["pkce", "state"],
    }),
  ],
  session: { strategy: "jwt" },
  pages: { signIn: "/login", error: "/login" },
  callbacks: {
    signIn({ account, profile }) {
      return account?.provider === "google" && isOwner(profile?.sub);
    },
    jwt({ token, account, profile }) {
      // Auth.js generates its own user ID. Keep Google's stable subject for owner checks.
      if (account) token.sub = profile?.sub ?? undefined;
      return isOwner(token.sub) ? token : null;
    },
  },
});

export async function requireOwner(destination?: "build") {
  const session = await auth();
  if (!session?.user)
    redirect(destination === "build" ? "/login?next=build" : "/login");
  return session.user;
}
