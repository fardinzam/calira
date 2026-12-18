"use client";

import Link from "next/link";
import Image from "next/image";
import { useRef, useState, useLayoutEffect } from "react";
import {
  House,
  Star,
  SquaresFour,
  PlugsConnected,
  ClockCounterClockwise,
  SidebarSimple,
  CaretDown,
  CaretRight,
  Gear,
  CaretUpDown,
  UserCircle,
  Bell,
  CreditCard,
  ArrowUpRight,
  X,
  SignOut,
} from "@phosphor-icons/react";

const links = [
  ["home", "Home", House],
  ["favorites", "Favorites", Star],
  ["templates", "Templates", SquaresFour],
  ["connections", "Manage connections", PlugsConnected],
  ["runs", "Activity", ClockCounterClockwise],
] as const;
const tabs = [
  ["Profile", UserCircle],
  ["Notifications", Bell],
  ["Billing & usage", CreditCard],
] as const;
const menuItem =
  "flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left hover:bg-[#f2f3eb]";

export default function Sidebar({
  view,
  user,
  logout,
}: {
  view: string;
  user: { name?: string | null; email?: string | null; image?: string | null };
  logout: () => Promise<void>;
}) {
  const [animate, setAnimate] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  useLayoutEffect(() => {
    function restore() {
      try {
        setCollapsed(localStorage.getItem("calira.sidebar") === "collapsed");
      } catch {
        /* Storage is optional. */
      }
    }
    restore();
  }, []);
  function toggle() {
    setAnimate(true);
    setCollapsed(!collapsed);
    try {
      localStorage.setItem(
        "calira.sidebar",
        collapsed ? "expanded" : "collapsed",
      );
    } catch {
      /* Keep the current state for this page. */
    }
  }
  const [mobile, setMobile] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const [duration, setDuration] = useState("3500");
  const [storageError, setStorageError] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState(0);
  const label =
    "min-w-0 truncate motion-safe:transition-opacity " +
    (collapsed ? "opacity-0" : "opacity-100");
  function settings() {
    menu.current?.hidePopover();
    try {
      setDuration(localStorage.getItem("calira.toastDuration") ?? "3500");
    } catch {
      setStorageError(true);
    }
    setTab(0);
    dialog.current?.showModal();
  }
  const avatar = user.image ? (
    <Image
      unoptimized
      src={user.image}
      referrerPolicy="no-referrer"
      alt=""
      width={32}
      height={32}
      className="size-8 shrink-0 rounded-full"
    />
  ) : (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#dce2bd]">
      {(user.name || user.email || "C")[0]}
    </span>
  );
  return (
    <>
      <header className="sticky top-0 z-10 flex items-center gap-4 border-b border-stone-200 bg-white px-4 py-3 md:hidden">
        <button
          aria-label="Open navigation"
          onClick={() => {
            setCollapsed(false);
            setMobile(true);
          }}
        >
          <SidebarSimple size={24} />
        </button>
        <b className="text-xl tracking-tight">calira.</b>
      </header>
      {mobile && (
        <button
          className="fixed inset-0 z-20 bg-black/30 md:hidden"
          onClick={() => setMobile(false)}
          aria-label="Dismiss navigation"
        />
      )}
      <aside
        onKeyDown={(e) => {
          if (e.key === "Escape") setMobile(false);
        }}
        className={
          (mobile
            ? "visible translate-x-0 "
            : "invisible -translate-x-full md:visible md:translate-x-0 ") +
          (animate
            ? "md:motion-safe:transition-[width] "
            : "md:transition-none ") +
          (collapsed ? "w-16 " : "w-60 ") +
          "fixed left-0 top-0 z-30 flex h-dvh shrink-0 flex-col motion-safe:transition-[translate,visibility] motion-safe:duration-200 border-r border-[#e5e3dc] bg-[#f7f7f2] p-2 text-sm text-[#45453f] md:sticky md:flex md:z-10"
        }
      >
        <div className="relative mb-5 flex h-16 shrink-0 items-center justify-between px-2">
          <Link
            href="/"
            aria-label="Calira"
            className="flex items-baseline pl-1 text-[27px] font-black tracking-[-.07em] text-[#24251e]"
          >
            c
            <span
              className={
                "overflow-hidden motion-safe:transition-opacity motion-safe:duration-200 " +
                (collapsed ? "w-0 opacity-0" : "w-auto")
              }
            >
              alira
            </span>
            <span className="text-[#626a2a]">.</span>
          </Link>
          <button
            className={
              "absolute hidden items-center justify-center md:flex motion-safe:transition-[right,border-radius,background-color] motion-safe:duration-200 " +
              (collapsed
                ? "-right-9 h-8 w-7 rounded-r-full border-y border-r border-[#dedfd6] bg-[#f7f7f2] hover:bg-[#e5e9d3]"
                : "right-1 size-8 rounded hover:bg-black/5")
            }
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            onClick={toggle}
          >
            {collapsed ? <CaretRight size={16} /> : <SidebarSimple size={20} />}
          </button>
          <button
            className="md:hidden"
            aria-label="Close navigation"
            onClick={() => setMobile(false)}
          >
            <X size={20} />
          </button>
        </div>
        <nav aria-label="Workspace navigation" className="space-y-1">
          {links.map(([key, name, Icon]) => (
            <Link
              key={key}
              data-tip={collapsed ? name : undefined}
              href={"/" + key}
              onClick={() => setMobile(false)}
              aria-current={view === key ? "page" : undefined}
              className={
                "flex items-center gap-3 rounded-md px-3.5 py-3 " +
                (view === key
                  ? "bg-[#e5e9d3] font-semibold text-[#46511e]"
                  : "hover:bg-black/5")
              }
            >
              <Icon
                size={19}
                className="shrink-0"
                weight={view === key ? "fill" : "regular"}
              />
              <span className={label}>{name}</span>
            </Link>
          ))}
        </nav>
        <div className="mt-auto pt-4">
          <button
            aria-label="Profile menu"
            popoverTarget="profile-actions"
            data-tip={collapsed ? "Profile menu" : undefined}
            className="flex w-full items-center gap-2.5 border-t border-stone-200 px-2 py-4 text-left hover:bg-black/5"
          >
            {avatar}
            <span className={label}>
              <strong className="block truncate font-medium">
                {user.name || "Workspace owner"}
              </strong>
              <span className="block truncate text-xs text-stone-600">
                {user.email}
              </span>
            </span>
            {!collapsed && (
              <CaretUpDown size={16} className="ml-auto shrink-0" />
            )}
          </button>
          <div
            id="profile-actions"
            ref={menu}
            popover="auto"
            className="fixed inset-auto bottom-20 left-2 m-0 w-56 rounded-lg border border-[#dedfd6] bg-white p-1.5 text-sm text-stone-800 shadow-lg"
          >
            <button className={menuItem} onClick={settings}>
              <Gear size={18} />
              Settings
            </button>
            <form action={logout}>
              <button className={menuItem}>
                <SignOut size={18} />
                Log out
              </button>
            </form>
          </div>
        </div>
      </aside>
      <dialog
        ref={dialog}
        aria-label="Calira settings"
        className="m-auto w-[min(94vw,790px)] max-h-[90dvh] rounded-xl border border-stone-200 bg-white text-sm text-[#24251e] shadow-xl backdrop:bg-black/35"
      >
        <header className="flex items-center justify-between border-b border-stone-200 px-5 py-3">
          <h2 className="flex items-center gap-3 text-lg font-semibold tracking-tight">
            <span
              aria-hidden
              className="grid size-8 place-items-center rounded-lg bg-[#626a2a] text-xl font-black text-white"
            >
              c.
            </span>
            Calira settings
          </h2>
          <button
            aria-label="Close settings"
            onClick={() => dialog.current?.close()}
            className="rounded p-2 hover:bg-stone-100"
          >
            <X size={19} />
          </button>
        </header>
        <div className="grid sm:grid-cols-[200px_minmax(0,1fr)]">
          <div
            role="tablist"
            aria-label="Settings sections"
            className="flex justify-between gap-1 border-b border-stone-200 bg-[#f7f7f2] p-2 text-xs sm:flex-col sm:justify-start sm:border-r sm:border-b-0 sm:px-3 sm:py-6 sm:text-sm"
          >
            {tabs.map(([name, Icon], i) => (
              <button
                key={name}
                role="tab"
                id={"settings-tab-" + i}
                aria-controls="settings-content"
                aria-selected={tab === i}
                tabIndex={tab === i ? 0 : -1}
                onKeyDown={(e) => {
                  const delta = {
                    ArrowLeft: -1,
                    ArrowUp: -1,
                    ArrowRight: 1,
                    ArrowDown: 1,
                  }[e.key];
                  if (!delta) return;
                  e.preventDefault();
                  const index = (i + delta + tabs.length) % tabs.length;
                  setTab(index);
                  document.getElementById("settings-tab-" + index)?.focus();
                }}
                onClick={() => setTab(i)}
                className="flex items-center gap-2.5 rounded-md px-2 py-2.5 text-left hover:bg-black/5 aria-selected:bg-[#e5e9d3] aria-selected:font-semibold aria-selected:text-[#46511e] sm:px-3"
              >
                <Icon size={18} className="hidden sm:block" />
                {name}
              </button>
            ))}
          </div>
          <section
            role="tabpanel"
            id="settings-content"
            aria-labelledby={"settings-tab-" + tab}
            className="min-h-[405px] p-5 leading-6 sm:p-8"
          >
            <h3 className="mb-6 text-2xl font-semibold tracking-tight">
              {tabs[tab][0]}
            </h3>
            {tab === 0 ? (
              <>
                <div className="mb-5 flex items-center gap-4">
                  <span className="[&>*]:size-12 [&>*]:text-lg">{avatar}</span>
                  <div>
                    <p className="font-semibold">
                      {user.name || "Workspace owner"}
                    </p>
                    <p className="text-xs text-stone-600">Workspace owner</p>
                  </div>
                </div>
                <dl className="divide-y divide-stone-200 border-y border-stone-200">
                  {[
                    ["Email", user.email],
                    ["Sign-in method", "Google"],
                    ["Activity time zone", "Pacific time (Los Angeles)"],
                  ].map(([name, value]) => (
                    <div
                      key={name}
                      className="flex flex-wrap justify-between gap-x-3 py-3"
                    >
                      <dt className="text-stone-600">{name}</dt>
                      <dd className="break-all font-medium">{value}</dd>
                    </div>
                  ))}
                </dl>
                <a
                  href="https://myaccount.google.com/personal-info"
                  target="_blank"
                  rel="noreferrer"
                  className="mt-5 inline-flex items-center gap-1 font-medium text-[#535d25] hover:underline"
                >
                  Manage Google profile <ArrowUpRight />
                </a>
              </>
            ) : tab === 1 ? (
              <>
                <label className="block font-semibold" htmlFor="toast-duration">
                  Confirmation duration
                </label>
                <p className="mt-1 text-stone-600">
                  Choose how long messages stay on screen in this browser.
                </p>
                <div className="relative mt-3">
                  <select
                    id="toast-duration"
                    className="w-full appearance-none rounded-md border border-stone-300 bg-white py-2 pr-10 pl-3"
                    value={duration}
                    onChange={(e) => {
                      try {
                        localStorage.setItem(
                          "calira.toastDuration",
                          e.target.value,
                        );
                        setDuration(e.target.value);
                        setStorageError(false);
                      } catch {
                        setStorageError(true);
                      }
                    }}
                  >
                    <option value="3500">Brief (3.5 seconds)</option>
                    <option value="6000">Standard (6 seconds)</option>
                    <option value="10000">Extended (10 seconds)</option>
                  </select>
                  <CaretDown
                    aria-hidden="true"
                    size={16}
                    className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2"
                  />
                </div>
                {storageError && (
                  <p role="alert">This browser can’t save preferences.</p>
                )}
                <h4 className="mt-7 border-t border-stone-200 pt-5 font-semibold">
                  Workflow alerts
                </h4>
                <p className="mt-1 text-stone-600">
                  Check Activity for failed runs and steps that need review.
                  Email alerts are unavailable.
                </p>
                <Link
                  onClick={() => dialog.current?.close()}
                  href="/runs"
                  className="mt-3 inline-flex items-center gap-1 font-medium text-[#535d25] hover:underline"
                >
                  View activity <CaretRight />
                </Link>
              </>
            ) : (
              <>
                <div className="rounded-lg border border-[#dce1ca] bg-[#f7f8f1] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-base font-semibold">
                      Personal workspace
                    </h4>
                    <span className="rounded bg-[#e5e9d3] px-2 text-xs font-semibold leading-6 text-[#46511e]">
                      Free
                    </span>
                  </div>
                  <p className="mt-2 text-stone-600">
                    One owner, four Google apps and up to three actions per
                    workflow.
                  </p>
                </div>
                <dl className="mt-4 divide-y divide-stone-200">
                  {[
                    ["Recurring charges", "None"],
                    ["Payment method", "None on file"],
                    ["Invoices", "No invoices"],
                  ].map(([name, value]) => (
                    <div key={name} className="flex justify-between gap-2 py-3">
                      <dt className="text-stone-600">{name}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </section>
        </div>
      </dialog>
    </>
  );
}
