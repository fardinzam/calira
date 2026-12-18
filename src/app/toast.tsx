"use client";

import { CheckCircle, X } from "@phosphor-icons/react";
import { useState, useEffect } from "react";

export default function Toast({
  children,
  pending = false,
}: {
  children: React.ReactNode;
  pending?: boolean;
}) {
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    if (pending) return;
    let duration = 3500;
    try {
      const saved = Number(localStorage.getItem("calira.toastDuration"));
      if (saved === 6000 || saved === 10000) duration = saved;
    } catch {
      /* Use the default when browser storage is unavailable. */
    }
    const timer = window.setTimeout(() => setDismissed(true), duration);
    return () => window.clearTimeout(timer);
  }, [pending]);
  if (dismissed) return null;
  return (
    <div
      role="status"
      className="fixed top-4 left-1/2 z-50 flex w-max max-w-[92vw] -translate-x-1/2 items-center gap-2.5 rounded-lg border border-[#dae1c7] bg-white px-4 py-3 text-sm font-medium text-[#303622] shadow-lg"
    >
      {!pending && (
        <CheckCircle
          weight="fill"
          size={20}
          className="shrink-0 text-[#626a2a]"
        />
      )}
      {children}
      {!pending && (
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={() => setDismissed(true)}
          className="ml-1 rounded p-1 hover:bg-stone-100"
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}
