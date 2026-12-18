import { mock } from "node:test";
import request from "next/headers";
import { encode } from "next-auth/jwt";
import { randomBytes } from "node:crypto";

export const ownerId = "123456789012345678901";
process.env.AUTH_SECRET = randomBytes(32).toString("hex");
process.env.AUTH_GOOGLE_ID = "login-client";
process.env.AUTH_GOOGLE_SECRET = "test-login-secret";
process.env.AUTH_URL = "http://localhost:3000";
process.env.AUTH_OWNER_SUB = ownerId;

const headers = new Headers({
  host: "localhost:3000",
  "x-forwarded-proto": "http",
});
mock.method(request, "headers", async () => headers);

export async function setSession(sub: string | null = ownerId) {
  headers.delete("cookie");
  if (!sub) return;
  const salt = "authjs.session-token";
  const cookie = await encode({
    token: { sub, name: "Demo Owner", email: "owner@example.com" },
    secret: process.env.AUTH_SECRET!,
    salt,
  });
  headers.set("cookie", salt + "=" + cookie);
}
