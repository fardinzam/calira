import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowCounterClockwiseIcon,
  ArrowsLeftRightIcon,
  FunnelIcon,
  PlugsConnectedIcon,
  PulseIcon,
  SquaresFourIcon,
} from "@phosphor-icons/react/ssr";
import ExamplesCarousel from "./examples-carousel";
import FaqAccordion from "./faq-accordion";
import DemoModal from "./demo-modal";

export const metadata: Metadata = {
  title: "Calira — Workflows Made Yours",
  description:
    "Build your own workflows across a curated catalog of apps, with clear results for every run.",
};

const appNames = [
  "Google Forms",
  "Google Sheets",
  "Gmail",
  "Calendar",
  "Slack",
  "Notion",
  "Stripe",
  "Trello",
];

const process = [
  [
    "01",
    "Choose a starting point",
    "Start when a supported app changes, from a new response to a paid invoice.",
  ],
  [
    "02",
    "Shape the workflow",
    "Use the drag-and-drop canvas to add, remove, and reorder the actions you need.",
  ],
  [
    "03",
    "Pass the right details",
    "Map data from the trigger or an earlier step into each action.",
  ],
  [
    "04",
    "See what happened",
    "Follow every run and find the exact step that needs attention.",
  ],
];

const features = [
  {
    title: "A canvas you can change",
    body: "Add, move, or remove supported steps as the job changes.",
    Icon: SquaresFourIcon,
  },
  {
    title: "Useful data mapping",
    body: "Carry details from one step to the next without manual copying.",
    Icon: ArrowsLeftRightIcon,
  },
  {
    title: "Conditions when they help",
    body: "Continue only when the data meets a rule you choose.",
    Icon: FunnelIcon,
  },
  {
    title: "Curated connections",
    body: "Each supported operation has a clear purpose and result.",
    Icon: PlugsConnectedIcon,
  },
  {
    title: "Run-by-run visibility",
    body: "See what completed, what failed, and where progress stopped.",
    Icon: PulseIcon,
  },
  {
    title: "Careful recovery",
    body: "Know when an outside action might have succeeded before retrying.",
    Icon: ArrowCounterClockwiseIcon,
  },
];

function Marketing() {
  return (
    <>
      <header className="sticky top-0 z-50 border-b border-[#e8e2da] bg-[#fffdf9]/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-2 text-2xl font-black tracking-[-0.07em]"
            aria-label="Calira home"
          >
            <span className="flex size-8 items-center justify-center rounded-lg bg-[#626A2A] text-base font-bold text-white">
              C
            </span>
            calira<span className="text-[#626A2A]">.</span>
          </Link>
          <nav
            aria-label="Primary"
            className="hidden items-center gap-1 text-sm font-normal md:flex"
          >
            <a
              className="rounded-md px-3 py-2 hover:bg-[#f3f0ea]"
              href="#how-it-works"
            >
              How it works
            </a>
            <a
              className="rounded-md px-3 py-2 hover:bg-[#f3f0ea]"
              href="#integrations"
            >
              Integrations
            </a>
            <a
              className="rounded-md px-3 py-2 hover:bg-[#f3f0ea]"
              href="#examples"
            >
              Ideas
            </a>
            <a className="rounded-md px-3 py-2 hover:bg-[#f3f0ea]" href="#faq">
              FAQ
            </a>
          </nav>
          <div className="hidden items-center gap-1 text-sm font-normal sm:flex">
            <Link
              href="/login"
              className="rounded-md px-3 py-2 hover:bg-[#f3f0ea]"
            >
              Log in
            </Link>
            <Link
              href="/workflows/new"
              className="rounded-md bg-[#626A2A] px-4 py-2 text-white hover:bg-[#4C5420]"
            >
              Get started
            </Link>
          </div>
          <details className="relative sm:hidden">
            <summary className="cursor-pointer list-none rounded-md border border-[#d9d2c8] px-3 py-1.5 text-sm font-normal marker:hidden hover:bg-[#f3f0ea]">
              Menu ☰
            </summary>
            <nav
              aria-label="Mobile"
              className="absolute right-0 top-12 w-[min(88vw,320px)] space-y-1 rounded-xl border border-[#e8e2da] bg-[#fffdf9] p-3 shadow-xl"
            >
              <a
                className="block rounded-lg p-2.5 hover:bg-[#f3f0ea]"
                href="#how-it-works"
              >
                How it works
              </a>
              <a
                className="block rounded-lg p-2.5 hover:bg-[#f3f0ea]"
                href="#integrations"
              >
                Integrations
              </a>
              <a
                className="block rounded-lg p-2.5 hover:bg-[#f3f0ea]"
                href="#examples"
              >
                Ideas
              </a>
              <a
                className="block rounded-lg p-2.5 hover:bg-[#f3f0ea]"
                href="#faq"
              >
                FAQ
              </a>
              <Link
                href="/login"
                className="block w-full rounded-lg p-2.5 text-left hover:bg-[#f3f0ea]"
              >
                Log in
              </Link>
              <Link
                href="/workflows/new"
                className="block w-full rounded-lg bg-[#626A2A] p-2.5 text-center text-white hover:bg-[#4C5420]"
              >
                Get started
              </Link>
            </nav>
          </details>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-5 pb-12 pt-16 text-center sm:px-8 sm:pb-14 sm:pt-20">
        <h1 className="mx-auto max-w-4xl text-[clamp(3rem,5.5vw,5rem)] leading-[0.98] font-medium tracking-[-0.07em]">
          Make the busywork move itself
        </h1>
        <p className="mx-auto mt-7 max-w-2xl text-base leading-7 text-[#625b65] sm:text-lg">
          Connect the apps you use. Build the workflow you need. Calira gives
          you a focused set of integrations and the freedom to put their
          triggers and actions together your way.
        </p>
        <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/workflows/new"
            className="rounded-md bg-[#626A2A] px-7 py-4 text-sm font-bold text-white hover:bg-[#4C5420]"
          >
            Build a workflow ↗
          </Link>
          <DemoModal />
        </div>
      </section>

      <section
        aria-label="Calira workflow canvas preview"
        className="mx-auto max-w-[1120px] px-4 sm:px-8"
      >
        <div className="relative overflow-hidden rounded-[24px] bg-[#e2e7ce] px-3 pt-12 sm:px-10 sm:pt-18">
          <div className="absolute -left-20 top-10 size-70 rounded-full bg-[#ffc9aa] opacity-75 blur-3xl" />
          <div className="absolute -right-15 -top-20 size-80 rounded-full bg-[#afe8d1] opacity-80 blur-3xl" />
          <div className="relative mx-auto max-w-[930px] overflow-hidden rounded-t-xl border border-[#cdd4bb] bg-white shadow-[0_18px_70px_rgba(39,45,18,0.18)]">
            <div className="flex h-11 items-center justify-between border-b border-[#e8e2da] px-4 sm:px-6">
              <div className="flex gap-2">
                <span className="size-2 rounded-full bg-[#e9a897]" />
                <span className="size-2 rounded-full bg-[#eadc88]" />
                <span className="size-2 rounded-full bg-[#a7d9bb]" />
              </div>
              <span className="text-[10px] font-semibold text-[#817781] sm:text-xs">
                Calira / Workflow canvas
              </span>
              <span className="rounded-full bg-[#e9f7ed] px-2 py-1 text-[10px] font-bold text-[#32824c]">
                ON
              </span>
            </div>
            <div className="grid min-h-[400px] grid-cols-1 sm:grid-cols-[145px_1fr] lg:grid-cols-[170px_1fr_230px]">
              <aside className="hidden border-r border-[#e8e2da] bg-[#fbfafc] p-4 text-left sm:block">
                <p className="text-xs font-bold">My workflows</p>
                <div className="mt-6 space-y-2 text-[11px] text-[#817781]">
                  <p className="rounded-md bg-[#e9edda] px-2 py-2 font-bold text-[#626A2A]">
                    Payment follow-up
                  </p>
                  <p className="px-2 py-2">New lead handoff</p>
                  <p className="px-2 py-2">Team updates</p>
                </div>
              </aside>
              <div className="bg-[radial-gradient(#e5e8dc_1px,transparent_1px)] p-5 text-left [background-size:18px_18px] sm:p-7">
                <div className="mb-6 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#817781]">
                      WORKFLOW
                    </p>
                    <h2 className="text-lg font-bold tracking-tight">
                      Payment follow-up
                    </h2>
                  </div>
                  <span className="rounded-md border border-[#d9d2c8] bg-white px-3 py-2 text-[11px] font-semibold">
                    Test ↗
                  </span>
                </div>
                <div className="mx-auto max-w-[340px]">
                  {[
                    ["Stripe", "TRIGGER", "New payment in Stripe", "#6453cc"],
                    [
                      "Filter",
                      "CONDITION · OPTIONAL",
                      "Amount above $100",
                      "#312b38",
                    ],
                    ["Sheets", "ACTION", "Create row in Sheets", "#279b69"],
                    ["Gmail", "ACTION", "Send follow-up with Gmail", "#d95f55"],
                  ].map(([app, kind, action, color], index) => (
                    <div key={app}>
                      {index > 0 && (
                        <div className="mx-auto h-5 w-px bg-[#bdb8ad]" />
                      )}
                      <div className="flex items-center gap-3 rounded-xl border border-[#e8e2da] bg-white px-4 py-3 shadow-sm">
                        <span
                          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white"
                          style={{ backgroundColor: color }}
                        >
                          {app[0]}
                        </span>
                        <div>
                          <p className="text-[10px] font-bold uppercase text-[#817781]">
                            {kind}
                          </p>
                          <p className="text-sm font-bold">{action}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                  <p className="mt-3 text-center text-xs font-bold text-[#626A2A]">
                    ＋ Add another step
                  </p>
                </div>
              </div>
              <aside className="hidden border-l border-[#e8e2da] bg-white p-5 text-left lg:block">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#817781]">
                  STEP SETTINGS
                </p>
                <h3 className="mt-2 text-sm font-bold">Create row in Sheets</h3>
                <p className="mt-2 text-[11px] leading-4 text-[#817781]">
                  Map details from earlier steps into this row.
                </p>
                <div className="mt-6 space-y-4 text-[11px]">
                  <div>
                    <p className="mb-1 font-semibold">Customer</p>
                    <p className="rounded-md border border-[#e8e2da] p-2 text-[#626A2A]">
                      Stripe · Customer name
                    </p>
                  </div>
                  <div>
                    <p className="mb-1 font-semibold">Amount</p>
                    <p className="rounded-md border border-[#e8e2da] p-2 text-[#626A2A]">
                      Stripe · Payment amount
                    </p>
                  </div>
                </div>
                <p className="mt-8 rounded-md bg-[#ecf8ef] p-3 text-[11px] font-semibold text-[#297846]">
                  ✓ All required fields are mapped
                </p>
              </aside>
            </div>
          </div>
        </div>
      </section>

      <section
        id="integrations"
        className="scroll-mt-24 border-b border-[#e8e2da] py-20 sm:py-24"
      >
        <div className="mx-auto max-w-7xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#817781]">
            A focused catalog of familiar apps
          </p>
          <div
            className="mt-9 overflow-hidden"
            aria-label="Supported app integrations"
          >
            <div className="integration-marquee flex w-max">
              {[0, 1].map((copy) => (
                <div
                  key={copy}
                  aria-hidden={copy === 1}
                  className="flex shrink-0 items-center gap-16 pr-16 text-lg font-medium tracking-tight text-[#514953] sm:gap-20 sm:pr-20 sm:text-xl"
                >
                  {appNames.map((app) => (
                    <span key={app} className="shrink-0 whitespace-nowrap">
                      {app}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#f3f0ea]">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 py-24 sm:px-8 sm:py-32 lg:grid-cols-2 lg:items-center lg:gap-20">
          <div>
            <h2 className="max-w-lg text-[clamp(2.7rem,5vw,4.5rem)] leading-[0.98] font-medium tracking-[-0.065em]">
              Your apps work better together.
            </h2>
            <p className="mt-7 max-w-xl text-lg leading-7 text-[#625b65]">
              Calira connects a small set of useful app operations and lets you
              decide how they fit together. Start with a trigger, add the
              actions that matter, and leave the rest out.
            </p>
          </div>
          <div className="relative min-h-[380px] overflow-hidden rounded-2xl bg-[#ecf4ef] p-6 sm:p-10">
            <div className="absolute -right-15 -top-15 size-50 rounded-full bg-[#dce4c6] blur-3xl" />
            <div className="absolute -bottom-20 -left-10 size-65 rounded-full bg-[#ffd7be] blur-3xl" />
            <div className="relative mx-auto max-w-[400px] text-center">
              <div className="grid grid-cols-3 gap-3 text-xs font-bold">
                <span className="rounded-xl bg-white p-5 shadow-sm">
                  Stripe
                </span>
                <span className="rounded-xl bg-white p-5 shadow-sm">Forms</span>
                <span className="rounded-xl bg-white p-5 shadow-sm">
                  Notion
                </span>
              </div>
              <div className="mx-auto h-9 w-px bg-[#a3a3a3]" />
              <div className="mx-auto w-max rounded-2xl bg-[#626A2A] px-9 py-5 text-2xl font-black text-white shadow-lg">
                calira.
              </div>
              <div className="mx-auto h-9 w-px bg-[#a3a3a3]" />
              <div className="grid grid-cols-3 gap-3 text-xs font-bold">
                <span className="rounded-xl bg-white p-5 shadow-sm">
                  Sheets
                </span>
                <span className="rounded-xl bg-white p-5 shadow-sm">Gmail</span>
                <span className="rounded-xl bg-white p-5 shadow-sm">Slack</span>
              </div>
              <p className="mt-6 text-xs font-semibold text-[#514953]">
                Choose the operations. Make your own combination.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        className="scroll-mt-18 bg-[#ebe8e2] py-24 sm:py-32"
      >
        <div className="mx-auto grid max-w-7xl gap-14 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <div className="flex flex-col justify-center">
            <h2 className="text-[clamp(3.2rem,6vw,5.5rem)] leading-[0.9] font-medium tracking-[-0.075em]">
              How it works
            </h2>
            <Link
              href="/workflows/new"
              className="mt-8 inline-block w-fit rounded-md bg-[#211b22] px-7 py-3 text-sm font-medium text-white hover:bg-[#3c343d] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#211b22]"
            >
              Get started ↗
            </Link>
          </div>
          <div className="relative space-y-3 before:absolute before:top-[84px] before:bottom-[84px] before:left-[5px] before:w-px before:bg-[#37213d]">
            {process.map(([number, title, body]) => (
              <div key={number} className="relative pl-8">
                <span className="absolute top-1/2 left-0 z-10 size-3 -translate-y-1/2 rounded-full bg-[#37213d]" />
                <article className="grid min-h-[168px] gap-5 rounded-sm bg-white p-7 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] sm:items-center sm:p-8">
                  <div>
                    <p className="text-xs font-medium tracking-[0.12em] text-[#625b65]">
                      STEP {Number(number)}
                    </p>
                    <h3 className="mt-4 text-xl leading-[1.1] font-medium tracking-[-0.04em] sm:text-2xl">
                      {title}
                    </h3>
                  </div>
                  <p className="text-sm leading-6 text-[#372f38] sm:text-base sm:leading-7">
                    {body}
                  </p>
                </article>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ExamplesCarousel />

      <section className="bg-[#f3f0ea] py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <h2 className="mx-auto max-w-4xl text-center text-[clamp(2.7rem,5vw,4.5rem)] leading-[1.04] font-medium tracking-[-0.065em]">
            Everything you need to make the workflow yours.
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-center text-base leading-7 text-[#514953] sm:text-lg">
            Choose how work moves between your apps, then see exactly what each
            run did.
          </p>
          <div className="mx-auto mt-16 grid max-w-md gap-x-10 gap-y-14 md:max-w-6xl md:grid-cols-3 md:gap-y-16 lg:mt-20 lg:gap-x-20">
            {features.map(({ title, body, Icon }) => (
              <article key={title}>
                <Icon
                  aria-hidden="true"
                  size={36}
                  weight="regular"
                  className="text-[#626A2A]"
                />
                <h3 className="mt-5 text-xl font-semibold tracking-tight sm:text-2xl">
                  {title}
                </h3>
                <p className="mt-3 text-base leading-6 text-[#514953]">
                  {body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        id="faq"
        className="scroll-mt-20 mx-auto grid max-w-7xl gap-10 px-5 py-24 sm:px-8 sm:py-32 lg:grid-cols-[0.8fr_1.2fr]"
      >
        <div>
          <h2 className="text-[clamp(2.7rem,5vw,4.5rem)] leading-[0.98] font-medium tracking-[-0.065em]">
            FAQs
          </h2>
        </div>
        <FaqAccordion />
      </section>

      <section className="bg-[#626A2A] px-5 py-24 text-center text-white sm:px-8 sm:py-32">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#e0e8c7]">
          WORK BETTER TOGETHER
        </p>
        <h2 className="mx-auto mt-6 max-w-3xl text-[clamp(3rem,6vw,5.5rem)] leading-[0.94] font-medium tracking-[-0.07em]">
          Give your apps a shared purpose.
        </h2>
        <p className="mx-auto mt-6 max-w-xl text-base leading-7 text-[#edf0df]">
          Make a workflow around the work you actually do, with the apps you
          choose from Calira’s curated catalog.
        </p>
        <Link
          href="/workflows/new"
          className="mt-9 inline-block rounded-md bg-[#fffdf9] px-7 py-4 text-sm font-bold text-[#626A2A]"
        >
          Build a workflow ↗
        </Link>
      </section>
      <footer className="bg-[#211b22] px-5 py-12 text-[#fffdf9] sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-start justify-between gap-8">
          <div>
            <p className="text-2xl font-black tracking-[-0.07em]">
              calira<span className="text-[#aeb985]">.</span>
            </p>
            <p className="mt-3 max-w-xs text-sm text-[#beb8c0]">
              Your workflows, your way, across the apps that matter.
            </p>
          </div>
          <nav
            aria-label="Footer"
            className="flex flex-wrap gap-x-7 gap-y-3 text-sm"
          >
            <a href="#how-it-works">How it works</a>
            <a href="#integrations">Integrations</a>
            <a href="#examples">Ideas</a>
            <a href="#faq">FAQ</a>
          </nav>
        </div>
      </footer>
    </>
  );
}

export default function Home() {
  return (
    <main
      id="landing-page"
      className="overflow-hidden bg-[#fffdf9] text-[#211b22]"
    >
      <Marketing />
    </main>
  );
}
