"use client";
import { useState, useRef, useEffect } from "react";
import {
  Star,
  Copy,
  Trash,
  Check,
  MagnifyingGlass,
  ArrowRight,
  Funnel,
  WarningCircle,
  Plus,
} from "@phosphor-icons/react";
import {
  templatePath,
  templateSteps,
  appNames,
} from "@/lib/workflow-templates";
import Toast from "../toast";
import Link from "next/link";

export function AppMark({ name }: { name: string }) {
  const sheet = name === "Google Sheets";
  return (
    <span
      className="inline-grid size-7 shrink-0 place-items-center rounded-md border border-[#e7e6df] bg-white"
      title={name}
      role="img"
      aria-label={name}
    >
      {name === "Filter" ? (
        <Funnel size={16} weight="fill" color="#636c30" />
      ) : (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
          {name === "Gmail" ? (
            <>
              <path fill="#4285f4" d="M0 5h4v16H1q-1 0-1-1Z" />
              <path fill="#34a853" d="M20 5h4v15q0 1-1 1h-3Z" />
              <path
                fill="none"
                stroke="#ea4335"
                strokeWidth="4"
                d="m2 5 10 8 10-8"
              />
              <path fill="#fbbc04" d="m20 4 2-1q2-1 2 2v2l-4 3Z" />
              <path fill="#c5221f" d="M4 4 2 3Q0 2 0 5v2l4 3Z" />
            </>
          ) : name === "Google Calendar" ? (
            <>
              <path fill="#4285f4" d="M1 1h22v5H6v12H1Z" />
              <path fill="#34a853" d="M1 18h17v5H1Z" />
              <path fill="#fbbc04" d="M18 6h5v12h-5Z" />
              <path fill="#ea4335" d="M18 18h5l-5 5Z" />
              <text
                x="12"
                y="15"
                textAnchor="middle"
                fontSize="9"
                fontWeight="bold"
                fill="#2465d9"
              >
                31
              </text>
            </>
          ) : (
            <>
              <path
                fill={sheet ? "#15945c" : "#7949c6"}
                d="M3 1h12l6 6v16H3Z"
              />
              <path fill="#fff" opacity=".45" d="M15 1v6h6Z" />
              <path
                fill="none"
                stroke="white"
                strokeWidth="1.4"
                d={
                  sheet
                    ? "M7 10h10v8H7zM7 14h10M12 10v8"
                    : "M7 10h1m2 0h7M7 14h1m2 0h7M7 18h1m2 0h7"
                }
              />
            </>
          )}
        </svg>
      )}
    </span>
  );
}

const tips = [
  [
    "Map a form answer",
    "Insert the respondent’s name into a Gmail message to personalize each reply.",
    "Google Forms",
    "Gmail",
  ],
  [
    "Filter requests",
    "Add a filter after Forms to send an alert only when an answer matches your rule.",
    "Filter",
    "Gmail",
  ],
  [
    "Keep columns in order",
    "Match your Sheets values to the column order in your spreadsheet, starting with A.",
    "Google Forms",
    "Google Sheets",
  ],
  [
    "Confirm an appointment",
    "Place Calendar before Gmail so a failed booking stops the confirmation email.",
    "Google Calendar",
    "Gmail",
  ],
  [
    "Check before retrying",
    "If a run shows an uncertain result, check the destination before repeating the action.",
    "Google Sheets",
    "Gmail",
  ],
];
function Tips() {
  const [index, setIndex] = useState(0);
  const rail = useRef<HTMLDivElement>(null);
  return (
    <aside
      aria-label="Workflow tips"
      className="flex min-w-0 flex-col justify-between rounded-xl border border-[#e4e3db] bg-white p-4"
    >
      <div
        ref={rail}
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
        className="-mx-1 flex flex-1 snap-x snap-mandatory overflow-x-auto motion-safe:scroll-smooth [scrollbar-width:none]"
      >
        {tips.map(([title, copy, first, last]) => (
          <article
            key={title}
            className="flex w-full shrink-0 snap-start flex-col px-2"
          >
            <div
              aria-hidden
              className="flex min-h-32 flex-1 items-center justify-center gap-3 rounded-lg bg-[#343e29] text-[#dee9ac] [background-image:radial-gradient(#ffffff26_1px,transparent_1px)] [background-size:13px_13px]"
            >
              <span className="-rotate-6 scale-150">
                <AppMark name={first} />
              </span>
              <ArrowRight size={28} />
              <span className="rotate-6 scale-150">
                <AppMark name={last} />
              </span>
            </div>
            <h2 className="mt-4 font-semibold tracking-tight">{title}</h2>
            <p className="mt-1 text-sm leading-6 text-[#64655d]">{copy}</p>
          </article>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between">
        <span className="text-xs text-stone-600">Workflow tips</span>
        <div className="flex">
          {tips.map(([title], i) => (
            <button
              className="grid size-6 place-items-center"
              key={title}
              title={title}
              aria-label={"Show tip " + (i + 1)}
              aria-pressed={i === index}
              onClick={() =>
                rail.current?.scrollTo({ left: i * rail.current.clientWidth })
              }
            >
              <span
                className={
                  "size-2 rounded-full " +
                  (index === i ? "bg-[#626a2a]" : "bg-stone-300")
                }
              />
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}

type Row = {
  id: string;
  name: string;
  status: string;
  apps: string[];
  modified: string;
  checked: string;
  error: string | null;
};
const templateKey = "calira.templates";
type SavedTemplate = {
  id: string;
  name: string;
  steps: string;
  modified: string;
};
const storageKey = "calira.favorites";
export default function Workflows({
  rows,
  view,
  latest,
  reviewCount,
}: {
  rows: Row[];
  view: string;
  latest?: { id: string; name: string; outcome: string };
  reviewCount: number;
}) {
  const favoritesOnly = view === "favorites";
  const templatesOnly = view === "templates";
  const home = view === "home";
  const [templates, setTemplates] = useState<SavedTemplate[]>([]);
  const [message, setMessage] = useState({ id: 0, text: "" });
  function notify(text: string) {
    setMessage((prev) => ({ id: prev.id + 1, text }));
  }
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    function load() {
      try {
        const stored = JSON.parse(localStorage.getItem(templateKey) ?? "[]");
        if (Array.isArray(stored))
          setTemplates(
            stored.filter(
              (t) =>
                t &&
                typeof t.name === "string" &&
                typeof t.id === "string" &&
                typeof t.modified === "string" &&
                templateSteps(t.steps),
            ),
          );
        const ids = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
        if (Array.isArray(ids)) setFavorites(ids);
      } catch {
        setStorageError(true);
      }
    }
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, []);
  function toggle(id: string) {
    const next = favorites.includes(id)
      ? favorites.filter((key) => key !== id)
      : [...favorites, id];
    setFavorites(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      notify(
        next.includes(id) ? "Added to favorites." : "Removed from favorites.",
      );
    } catch {
      setStorageError(true);
    }
  }
  function saveTemplate(row: Row) {
    const rest = templates.filter((t) => t.id !== row.id);
    const steps = templatePath(row.apps);
    const next = templatesOnly
      ? rest
      : [
          {
            id: row.id,
            name: row.name,
            steps,
            modified: new Date().toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            }),
          },
          ...rest,
        ];
    try {
      localStorage.setItem(templateKey, JSON.stringify(next));
      setTemplates(next);
      notify(
        templatesOnly
          ? "Template removed."
          : "Template saved. Find it in Templates.",
      );
    } catch {
      setStorageError(true);
    }
  }
  const list: Row[] = templatesOnly
    ? templates.map((t) => ({
        id: t.id,
        name: t.name,
        modified: t.modified,
        status: "Template",
        error: null,
        checked: "",
        apps: [
          "Google Forms",
          ...templateSteps(t.steps)!.map((key) => appNames[key]),
        ],
      }))
    : rows.filter((row) => !favoritesOnly || favorites.includes(row.id));
  const visible = list.filter((row) =>
    row.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const size = 6;
  const current = Math.min(
    page,
    Math.max(0, Math.ceil(visible.length / size) - 1),
  );
  const displayed = home
    ? visible.slice(current * size, (current + 1) * size)
    : visible;
  const active = rows.filter((row) => row.status === "Active").length;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[30px] font-semibold tracking-[-.045em]">
          {templatesOnly
            ? "Templates"
            : favoritesOnly
              ? "Favorites"
              : "Your workflows"}
        </h1>
        <Link
          href="/workflows/new"
          className="inline-flex items-center gap-2 rounded-md bg-[#626a2a] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#484f1e]"
        >
          <Plus size={16} weight="bold" />
          Create workflow
        </Link>
      </div>
      {home && (
        <div className="my-6 flex flex-wrap items-center justify-between gap-5 rounded-lg border border-[#e3e6d7] bg-[#f7f8f1] px-5 py-5">
          <dl
            aria-label="Workspace status"
            className="flex items-center divide-x divide-stone-200 text-xs text-[#63645e] sm:text-sm"
          >
            {(
              [
                ["Active", active],
                ["Paused / draft", rows.length - active],
                ["Needs review", reviewCount],
              ] as const
            ).map(([label, count], i) => (
              <div
                key={label}
                className="flex flex-1 flex-col-reverse gap-1 px-3 first:pl-0 last:pr-0 sm:flex-none sm:flex-row-reverse sm:items-center sm:gap-3 sm:px-6"
              >
                <dt>{label}</dt>
                <dd
                  className={
                    "text-2xl font-semibold tracking-tight " +
                    (i === 2 && count ? "text-[#aa511b]" : "text-[#252620]")
                  }
                >
                  {count}
                </dd>
              </div>
            ))}
          </dl>
          {latest ? (
            <Link
              href={"/runs/" + latest.id}
              className="flex min-w-0 max-w-full items-center gap-3 text-sm hover:underline"
            >
              <span className="truncate">
                <span className="block text-xs text-stone-600">
                  Latest run · {latest.outcome}
                </span>
                {latest.name}
              </span>
              <ArrowRight size={18} className="shrink-0" />
            </Link>
          ) : (
            <Link
              href="/runs"
              className="text-sm text-[#535d25] hover:underline"
            >
              View activity
            </Link>
          )}
        </div>
      )}
      {!home && (
        <p className="my-5 text-sm text-stone-600">
          {templatesOnly
            ? "Start a workflow with the same steps and blank fields. Templates are saved in this browser."
            : "Workflows you’ve starred in this browser."}
        </p>
      )}
      <label className="mb-4 flex items-center gap-2.5 rounded-md border border-stone-300 bg-white px-3 text-stone-500 focus-within:ring-2 focus-within:ring-[#626a2a]">
        <MagnifyingGlass size={19} />
        <input
          type="search"
          aria-label={templatesOnly ? "Search templates" : "Search workflows"}
          placeholder={
            templatesOnly
              ? "Search templates by name"
              : "Search workflows by name"
          }
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(0);
          }}
          className="min-w-0 flex-1 py-2.5 text-sm text-stone-900 outline-none"
        />
      </label>
      {storageError && (
        <p role="alert">
          Browser storage is unavailable. Changes may not be saved.
        </p>
      )}
      {message.text && <Toast key={message.id}>{message.text}</Toast>}
      <div
        className={home ? "grid gap-5 xl:grid-cols-[260px_minmax(0,1fr)]" : ""}
      >
        <section
          className={home ? "min-w-0 xl:col-start-2 xl:row-start-1" : "min-w-0"}
        >
          <div className="h-full overflow-x-auto rounded-lg border border-[#e4e3db] bg-white">
            <table className="w-full table-fixed sm:min-w-[620px] text-left text-sm whitespace-nowrap">
              <thead className="max-sm:sr-only bg-[#f7f7f3] text-xs text-[#595b51] [&_th]:py-3 [&_th]:font-medium">
                <tr>
                  <th className="pl-4">Name</th>
                  <th className="w-24">Status</th>
                  <th className="w-36">Apps</th>
                  <th className="w-32">Last modified</th>
                  <th className="w-20">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {displayed.map((row) => {
                  const starred = favorites.includes(row.id);
                  const path = templatePath(row.apps);
                  const saved = templates.some(
                    (t) =>
                      t.id === row.id &&
                      t.steps === path &&
                      t.name === row.name,
                  );
                  const label = templatesOnly
                    ? "Remove template"
                    : saved
                      ? "Saved as template"
                      : "Save as template";
                  return (
                    <tr
                      key={row.id}
                      className="max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto_76px] max-sm:items-center max-sm:gap-y-1 max-sm:p-3 border-t border-[#ecebe5] hover:bg-[#fafbf6]"
                    >
                      <td className="min-w-0 sm:pl-4 pr-3">
                        <Link
                          href={
                            templatesOnly
                              ? "/workflows/new?template=" + path
                              : "/workflows/" + row.id
                          }
                          title={
                            templatesOnly
                              ? "Use template " + row.name
                              : row.name
                          }
                          className="flex items-center gap-2 sm:py-4 font-medium hover:underline"
                        >
                          <span className="truncate">{row.name}</span>
                          {row.error && (
                            <span
                              title={row.error}
                              aria-label={row.error}
                              className="text-orange-700"
                            >
                              <WarningCircle size={17} />
                            </span>
                          )}
                        </Link>
                      </td>
                      <td title={row.checked}>
                        <span className="inline-flex items-center gap-2 text-xs">
                          <span
                            className={
                              "size-2 rounded-full " +
                              (row.status === "Active"
                                ? "bg-green-600"
                                : row.status === "Paused"
                                  ? "bg-amber-500"
                                  : "bg-stone-400")
                            }
                          />
                          {row.status}
                        </span>
                      </td>
                      <td className="max-sm:row-start-2">
                        <span
                          className="flex gap-1"
                          aria-label={row.apps.join(" → ")}
                        >
                          {row.apps.map((app) => (
                            <AppMark key={app} name={app} />
                          ))}
                        </span>
                      </td>
                      <td className="max-sm:col-span-2 max-sm:row-start-2 max-sm:text-right text-xs text-stone-600">
                        {row.modified}
                      </td>
                      <td className="max-sm:col-start-3 max-sm:row-start-1">
                        <div className="workflow-actions relative flex justify-end pr-1">
                          {!templatesOnly && (
                            <button
                              className="grid size-9 place-items-center rounded text-stone-500 hover:bg-stone-100 aria-pressed:text-amber-600"
                              aria-label={"Favorite " + row.name}
                              data-tip={
                                starred
                                  ? "Remove from favorites"
                                  : "Add to favorites"
                              }
                              aria-pressed={starred}
                              onClick={() => toggle(row.id)}
                            >
                              <Star
                                size={18}
                                weight={starred ? "fill" : "regular"}
                              />
                            </button>
                          )}
                          {path && (
                            <button
                              data-tip={label}
                              aria-label={label + " " + row.name}
                              disabled={saved && !templatesOnly}
                              onClick={() => saveTemplate(row)}
                              className="grid size-9 place-items-center rounded text-stone-500 hover:bg-stone-100 disabled:text-[#626a2a]"
                            >
                              {templatesOnly ? (
                                <Trash size={17} />
                              ) : saved ? (
                                <Check size={17} />
                              ) : (
                                <Copy size={18} />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!visible.length && (
              <p role="status" className="p-6 text-sm text-stone-600">
                {list.length
                  ? "No matches. Try a different name."
                  : templatesOnly
                    ? "Use Save as template on a workflow with steps to add it here."
                    : favoritesOnly
                      ? "Star a workflow on Home to see it here."
                      : "No workflows saved yet. Create a workflow to get started."}
              </p>
            )}
          </div>
        </section>
        {home && <Tips />}
      </div>
      {home && visible.length > size && (
        <div className="mt-4 flex items-center justify-end gap-3 text-sm">
          <span>
            {current * size + 1}–{current * size + displayed.length} of{" "}
            {visible.length}
          </span>
          <button
            disabled={current === 0}
            className="rounded border border-stone-300 px-3 py-1 disabled:opacity-40"
            onClick={() => setPage(current - 1)}
          >
            Previous
          </button>
          <button
            disabled={(current + 1) * size >= visible.length}
            className="rounded border border-stone-300 px-3 py-1 disabled:opacity-40"
            onClick={() => setPage(current + 1)}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
