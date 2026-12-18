import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";
import AuthScreen from "../auth-screen";

export const metadata: Metadata = { title: "Log in — Calira" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;
  const destination = next === "build" ? "/workflows/new" : "/home";
  async function login() {
    "use server";
    await signIn("google", { redirectTo: destination });
  }
  const configured = Boolean(
    process.env.AUTH_OWNER_SUB?.trim() &&
    process.env.AUTH_GOOGLE_ID &&
    process.env.AUTH_GOOGLE_SECRET &&
    process.env.AUTH_SECRET,
  );
  if (configured && (await auth())?.user) redirect(destination);
  const message = !configured
    ? "Google login is not configured yet."
    : error === "AccessDenied"
      ? "This workspace is private. Sign in with the owner’s Google account."
      : error
        ? "Google sign-in didn’t finish. Please try again."
        : undefined;
  return <AuthScreen login={login} message={message} configured={configured} />;
}
