"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

const steps = ["Connect your apps", "Build your workflow", "Follow every run"];

export default function AuthScreen({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const isSignup = mode === "signup";

  return (
    <main className="min-h-svh bg-[#fffdf9] text-[#211b22]">
      <div className="grid min-h-svh w-full lg:grid-cols-[1.08fr_0.92fr]">
        <section className="p-3 sm:p-4 lg:min-h-svh lg:p-5">
          <div className="relative flex h-full min-h-[360px] flex-col justify-between overflow-hidden rounded-[24px] bg-[#626A2A] px-7 py-8 text-white sm:px-10 sm:py-10 lg:p-12">
            <Link
              href="/"
              className="relative z-10 inline-flex w-fit items-center gap-2 text-2xl font-black tracking-[-0.07em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#fffdf9]"
              aria-label="Calira landing page"
            >
              <span className="flex size-8 items-center justify-center rounded-lg bg-[#fffdf9] text-base font-bold text-[#626A2A]">
                C
              </span>
              calira<span className="text-[#dce4c6]">.</span>
            </Link>

            <div className="pointer-events-none absolute -right-20 top-10 size-80 rounded-full border border-[#aeb985]/50 sm:size-[430px]" />
            <div className="pointer-events-none absolute -right-9 top-20 size-64 rounded-full border border-[#aeb985]/50 sm:size-[330px]" />
            <div className="pointer-events-none absolute right-7 top-32 size-40 rounded-full border border-[#aeb985]/50 sm:size-[220px]" />

            <div className="relative z-10 mt-16 lg:mt-auto">
              <h1 className="max-w-lg text-[clamp(2.8rem,4.5vw,4.6rem)] leading-[0.98] font-medium tracking-[-0.065em]">
                Make room for the work that matters.
              </h1>
              <p className="mt-5 max-w-md text-base leading-7 text-[#edf0df]">
                Connect a focused set of apps, shape your own workflow, and see
                what happened at every step.
              </p>
              <div className="mt-10 hidden grid-cols-3 gap-3 sm:grid lg:mt-12">
                {steps.map((step, index) => (
                  <div
                    key={step}
                    className="flex min-h-30 flex-col justify-between rounded-lg border border-[#aeb985]/55 bg-[#fffdf9]/10 p-4"
                  >
                    <span className="text-sm text-[#dce4c6]">0{index + 1}</span>
                    <span className="text-sm font-medium leading-5">
                      {step}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="flex items-center justify-center px-6 py-12 sm:px-12 sm:py-16 lg:px-16">
          <div className="w-full max-w-[440px]">
            <h2 className="text-[clamp(2.1rem,3vw,3rem)] leading-tight font-medium tracking-[-0.06em]">
              {isSignup ? "Create your account" : "Welcome back"}
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#625b65]">
              {isSignup
                ? "Start building workflows around the apps you use."
                : "Continue to your Calira workspace."}
            </p>

            <form
              className="mt-9 space-y-5"
              onSubmit={(event) => {
                event.preventDefault();
                router.push("/home");
              }}
            >
              {isSignup && (
                <div>
                  <label htmlFor="name" className="block text-sm font-medium">
                    Full name
                  </label>
                  <input
                    id="name"
                    type="text"
                    autoComplete="name"
                    required
                    placeholder="Your name"
                    className="mt-2 w-full rounded-md border border-[#e8e2da] bg-[#fffdf9] px-4 py-3 text-base outline-none placeholder:text-[#817781] focus:border-[#626A2A] focus:ring-2 focus:ring-[#626A2A]/25"
                  />
                </div>
              )}
              <div>
                <label htmlFor="email" className="block text-sm font-medium">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  className="mt-2 w-full rounded-md border border-[#e8e2da] bg-[#fffdf9] px-4 py-3 text-base outline-none placeholder:text-[#817781] focus:border-[#626A2A] focus:ring-2 focus:ring-[#626A2A]/25"
                />
              </div>
              <div>
                <label htmlFor="password" className="block text-sm font-medium">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete={isSignup ? "new-password" : "current-password"}
                  required
                  placeholder="Enter your password"
                  className="mt-2 w-full rounded-md border border-[#e8e2da] bg-[#fffdf9] px-4 py-3 text-base outline-none placeholder:text-[#817781] focus:border-[#626A2A] focus:ring-2 focus:ring-[#626A2A]/25"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-md bg-[#626A2A] px-5 py-3.5 text-sm font-semibold text-white hover:bg-[#4C5420] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#626A2A]"
              >
                {isSignup ? "Sign up" : "Log in"}
              </button>
            </form>

            <p className="mt-5 text-center text-sm text-[#625b65]">
              {isSignup ? "Already have an account?" : "New to Calira?"}{" "}
              <Link
                href={isSignup ? "/login" : "/signup"}
                className="font-medium text-[#626A2A] underline underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#626A2A]"
              >
                {isSignup ? "Log in" : "Sign up"}
              </Link>
            </p>
            <p className="mt-10 border-t border-[#e8e2da] pt-5 text-center text-xs leading-5 text-[#817781]">
              Preview access: this form doesn&apos;t create or verify an account
              yet.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
