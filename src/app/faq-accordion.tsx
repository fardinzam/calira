"use client";

import { useState } from "react";

const questions = [
  {
    question: "Can I make my own workflow?",
    answer:
      "Yes. Choose a supported trigger, arrange actions, add conditions when useful, and map data between steps. Calira does not limit you to preset sequences.",
  },
  {
    question: "Does Calira connect to every app?",
    answer:
      "Calira keeps a small, maintained catalog. Each app includes specific supported triggers or actions, and useful operations can grow over time.",
  },
  {
    question: "What happens when a step fails?",
    answer:
      "The run view shows where progress stopped. When an outside action might have succeeded, Calira marks the result uncertain so you can check before repeating it.",
  },
];

export default function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <div className="space-y-2">
      {questions.map(({ question, answer }, index) => {
        const open = openIndex === index;
        return (
          <div
            key={question}
            className={`rounded-xl p-6 transition-colors duration-300 ${open ? "bg-[#e9edda]" : "bg-[#f3f0ea]"}`}
          >
            <h3>
              <button
                type="button"
                aria-expanded={open}
                aria-controls={`faq-answer-${index}`}
                onClick={() => setOpenIndex(open ? null : index)}
                className="flex w-full items-center justify-between gap-4 text-left text-lg font-bold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#626A2A]"
              >
                {question}
                <span
                  aria-hidden="true"
                  className={`faq-symbol text-2xl font-normal ${open ? "faq-symbol-open" : ""}`}
                >
                  +
                </span>
              </button>
            </h3>
            <div
              id={`faq-answer-${index}`}
              aria-hidden={!open}
              className={`faq-answer ${open ? "faq-answer-open" : ""}`}
            >
              <div>
                <p className="pt-4 text-sm leading-6 text-[#625b65]">
                  {answer}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
