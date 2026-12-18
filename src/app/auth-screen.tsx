import Link from "next/link";
import { GoogleLogo } from "@phosphor-icons/react/dist/ssr";

const steps = ["Connect your apps", "Build your workflow", "Follow every run"];

export default function AuthScreen({
  login,
  message,
  configured,
}: {
  login: () => Promise<void>;
  message?: string;
  configured: boolean;
}) {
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
              Welcome back
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#625b65]">
              Continue to your Calira workspace.
            </p>
            {message && (
              <p
                role="alert"
                className="mt-6 rounded-md bg-[#fbf3ed] p-3 text-sm text-[#79401f]"
              >
                {message}
              </p>
            )}
            <form action={login} className="mt-8">
              <button
                type="submit"
                disabled={!configured}
                className="flex w-full items-center justify-center gap-3 rounded-md border border-[#d9d2c8] bg-white px-4 py-3 text-sm font-medium hover:bg-[#f3f0ea] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#626A2A] disabled:opacity-50"
              >
                <GoogleLogo size={20} weight="bold" aria-hidden="true" />
                Continue with Google
              </button>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
