"use client";

import { useState } from "react";

const questions = [
  {
    question: "Can I make my own workflow?",
    answer:
      "Yes. Start with a Google Form and arrange up to three actions. You can add a filter before the actions to continue only when one answer matches a value you choose.",
  },
  {
    question: "Which apps can I use?",
    answer:
      "A new Google Forms response can add a row to Google Sheets, create a Google Calendar event and send an email through Gmail. Each action can appear once per workflow.",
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
