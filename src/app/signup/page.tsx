import type { Metadata } from "next";
import AuthScreen from "../auth-screen";

export const metadata: Metadata = {
  title: "Sign up — Calira",
};

export default function SignupPage() {
  return <AuthScreen mode="signup" />;
}
