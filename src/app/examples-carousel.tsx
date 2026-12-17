"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const examples = [
  {
    label: "Customer updates",
    title: "From payment to a clear record",
    detail: "Record a payment and send a tailored follow-up.",
    apps: ["Stripe", "Google Sheets", "Gmail"],
  },
  {
    label: "Team handoffs",
    title: "Turn a response into next steps",
    detail: "Make a task from a form and notify the team.",
    apps: ["Google Forms", "Trello", "Slack"],
  },
  {
    label: "Shared knowledge",
    title: "Keep everyone in the loop",
    detail: "Share an update when a tracked page changes.",
    apps: ["Notion", "Slack"],
  },
  {
    label: "Simple follow-ups",
    title: "Act only when it fits",
    detail: "Send a message for rows that meet your condition.",
    apps: ["Google Sheets", "Filter", "Gmail"],
  },
];

const duration = 7000;

export default function ExamplesCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const remaining = useRef(duration);
  const paused = hoveredIndex === activeIndex;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(preference.matches);
    updatePreference();
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    if (paused || reducedMotion) return;

    let frame: number;
    let previous = performance.now();
    const advance = (now: number) => {
      remaining.current -= now - previous;
      previous = now;
      if (remaining.current <= 0) {
        remaining.current = duration;
        setActiveIndex((index) => (index + 1) % examples.length);
        return;
      }
      frame = window.requestAnimationFrame(advance);
    };
    frame = window.requestAnimationFrame(advance);
    return () => window.cancelAnimationFrame(frame);
  }, [activeIndex, paused, reducedMotion]);

  const active = examples[activeIndex];

  return (
    <section id="examples" className="scroll-mt-20 bg-white py-24 sm:py-32">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-20">
        <div className="flex flex-col justify-between">
          <h2 className="max-w-xl text-[clamp(2.7rem,5vw,4.5rem)] leading-[0.98] font-medium tracking-[-0.065em]">
            One canvas. Many everyday workflows.
          </h2>
          <div className="mt-12">
            <div
              className="flex flex-wrap gap-4"
              aria-label="Workflow examples"
            >
              {examples.map((example, index) => (
                <button
                  key={example.title}
                  type="button"
                  aria-label={`Show example ${index + 1}: ${example.title}`}
                  aria-pressed={activeIndex === index}
                  onClick={() => {
                    if (index === activeIndex) return;
                    remaining.current = duration;
                    setActiveIndex(index);
                  }}
                  onMouseEnter={() => setHoveredIndex(index)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  className={`relative flex size-14 items-center justify-center rounded-xl text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#626A2A] ${
                    activeIndex === index
                      ? "bg-[#626A2A] text-white"
                      : "bg-[#dedbd5] text-[#625b65] hover:bg-[#d0ccc4]"
                  }`}
                >
                  {String(index + 1).padStart(2, "0")}
                  {activeIndex === index && (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 64 64"
                      className="pointer-events-none absolute -inset-1 size-16 overflow-visible"
                    >
                      <path
                        d="M32 2 H50 A12 12 0 0 1 62 14 V50 A12 12 0 0 1 50 62 H14 A12 12 0 0 1 2 50 V14 A12 12 0 0 1 14 2 H32"
                        pathLength="100"
                        fill="none"
                        stroke="#626A2A"
                        strokeWidth="2"
                        className={`example-progress ${paused ? "example-progress-paused" : ""}`}
                      />
                    </svg>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <article className="flex min-h-[380px] flex-col rounded-2xl bg-[#f3f0ea] p-8 sm:p-10">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#817781]">
              {active.label}
            </p>
            <h3 className="mt-7 max-w-lg text-[clamp(2rem,3vw,3rem)] leading-[1.08] font-medium tracking-[-0.05em]">
              {active.title}
            </h3>
            <p className="mt-5 max-w-md text-base leading-7 text-[#625b65]">
              {active.detail}
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-[#e8e2da] pt-7">
              {active.apps.map((app, index) => (
                <span
                  key={`${app}-${index}`}
                  className="flex items-center gap-2"
                >
                  {index > 0 && (
                    <span aria-hidden="true" className="text-[#817781]">
                      →
                    </span>
                  )}
                  <span className="rounded-full bg-[#e9edda] px-3 py-2 text-xs font-medium text-[#4C5420]">
                    {app}
                  </span>
                </span>
              ))}
            </div>
          </article>
          <div className="mt-6 flex justify-end">
            <Link
              href="/workflows/new"
              className="rounded-md bg-[#626A2A] px-7 py-3 text-sm font-medium text-white hover:bg-[#4C5420] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#626A2A]"
            >
              Get started ↗
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
