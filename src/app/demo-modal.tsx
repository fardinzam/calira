"use client";

import { useRef } from "react";

export default function DemoModal() {
  const dialogRef = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        className="rounded-md bg-[#211b22] px-7 py-4 text-sm font-bold text-white hover:bg-[#39323a]"
      >
        View demo ↗
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="demo-title"
        className="demo-dialog m-auto w-[min(92vw,900px)] max-w-none rounded-xl border border-[#e8e2da] bg-[#fffdf9] p-0 text-[#211b22] shadow-2xl"
        onClick={(event) => {
          if (event.target === dialogRef.current) dialogRef.current.close();
        }}
      >
        <div className="flex items-start justify-between gap-6 border-b border-[#e8e2da] px-5 py-4 sm:px-7">
          <div>
            <h2 id="demo-title" className="text-xl font-medium tracking-tight">
              Calira product demo
            </h2>
            <p className="mt-1 text-sm text-[#625b65]">
              A walkthrough of building and running a workflow.
            </p>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close demo"
            className="rounded-md px-2 py-1 text-2xl leading-none hover:bg-[#f3f0ea] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#626A2A]"
          >
            ×
          </button>
        </div>
        <div className="p-4 sm:p-7">
          <div className="flex aspect-video flex-col items-center justify-center rounded-md bg-[#211b22] px-6 text-center text-[#fffdf9]">
            <span
              aria-hidden="true"
              className="mb-5 flex size-16 items-center justify-center rounded-full border border-[#aeb985] text-2xl text-[#aeb985]"
            >
              ▶
            </span>
            <p className="text-lg font-medium">Demo video coming soon</p>
            <p className="mt-2 max-w-sm text-sm text-[#d0cbd0]">
              This space will show Calira’s workflow builder, app connections,
              and run history.
            </p>
          </div>
        </div>
      </dialog>
    </>
  );
}
