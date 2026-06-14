"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  countGenerations,
  countPeople,
  flatten,
  SAMPLE_TREE,
  surnameOf,
  validatePerson,
  type Person,
} from "@/lib/family";
import TreeNode from "./TreeNode";
import PersonModal from "./PersonModal";
import SearchBox from "./SearchBox";
import TreeCanvas, { type FocusRequest } from "./TreeCanvas";

type View = "tree" | "outline";

const STORAGE_KEY = "family-tree:data";
const SURNAME_KEY = "family-tree:surname";

export default function FamilyTree() {
  const [tree, setTree] = useState<Person | null>(null);
  const [surname, setSurname] = useState<string>("");
  const [editingSurname, setEditingSurname] = useState(false);
  const [selected, setSelected] = useState<Person | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false); // hydration guard
  const [highlightPath, setHighlightPath] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [scrollTarget, setScrollTarget] = useState<string | null>(null);
  const [view, setView] = useState<View>("tree");
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const focusId = useRef(0);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileInputId = useId();

  // ----- Restore from localStorage on mount (client only) -----
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = validatePerson(JSON.parse(raw));
        setTree(parsed);
        setSurname(localStorage.getItem(SURNAME_KEY) || surnameOf(parsed));
      }
    } catch {
      // Corrupt stored data — drop it silently and show the empty state.
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(SURNAME_KEY);
    }
    setLoaded(true);
  }, []);

  // ----- Persist whenever the tree or surname changes -----
  useEffect(() => {
    if (!loaded) return;
    try {
      if (tree) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tree));
        localStorage.setItem(SURNAME_KEY, surname);
      }
    } catch {
      // Storage may be unavailable (private mode / quota). The tree still
      // works in-memory for this session; nothing to do.
    }
  }, [tree, surname, loaded]);

  // Clear any pending highlight timeout on unmount.
  useEffect(
    () => () => {
      if (highlightTimer.current) clearTimeout(highlightTimer.current);
    },
    [],
  );

  // Flat, searchable index of every person (with stable path ids).
  const index = useMemo(() => (tree ? flatten(tree) : []), [tree]);

  function toggle(path: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.has(path) ? next.delete(path) : next.add(path);
      return next;
    });
  }

  function expandAll() {
    setCollapsed(new Set());
  }

  // Collapse everything except the root, so only the first generation shows.
  function collapseToRoot() {
    const withKids = index
      .filter(({ person }) => (person.children?.length ?? 0) > 0)
      .map(({ path }) => path)
      .filter((p) => p !== "0");
    setCollapsed(new Set(withKids));
  }

  function flashHighlight(path: string) {
    setHighlightPath(path);
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setHighlightPath(null), 2200);
  }

  // Navigate to a person — behaviour depends on the active view.
  function goToPerson(path: string) {
    if (view === "tree") {
      focusId.current += 1;
      setFocusRequest({ path, id: focusId.current });
      flashHighlight(path);
      return;
    }
    // Outline: expand every ancestor so the node becomes visible, then scroll.
    setCollapsed((prev) => {
      const next = new Set(prev);
      const parts = path.split("-");
      for (let i = 1; i <= parts.length; i++)
        next.delete(parts.slice(0, i).join("-"));
      return next;
    });
    setScrollTarget(path);
  }

  // Runs after the expand-ancestors state commits, so the target exists.
  useEffect(() => {
    if (!scrollTarget) return;
    const el = document.getElementById(`node-${scrollTarget}`);
    if (el) {
      const reduce =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({
        behavior: reduce ? "auto" : "smooth",
        block: "center",
      });
      el.focus({ preventScroll: true });
      flashHighlight(scrollTarget);
    }
    setScrollTarget(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrollTarget]);

  function loadFromText(text: string) {
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      setError(
        "That file isn't valid JSON. Make sure you picked a .json file that hasn't been edited into an invalid state.",
      );
      return;
    }
    try {
      const person = validatePerson(json);
      setTree(person);
      setSurname(surnameOf(person));
      setError(null);
      setSelected(null);
      setCollapsed(new Set());
    } catch (e) {
      setError(e instanceof Error ? e.message : "That file didn't match the expected shape.");
    }
  }

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Reset the input so re-picking the same file fires onChange again.
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => loadFromText(String(reader.result ?? ""));
    reader.onerror = () =>
      setError("Couldn't read that file. Please try selecting it again.");
    reader.readAsText(file);
  }

  function downloadJSON(data: Person, filename: string) {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function clearData() {
    if (
      !confirm(
        "Remove the imported family tree from this device? This clears it from local storage. Your original .json file is untouched.",
      )
    )
      return;
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(SURNAME_KEY);
    setTree(null);
    setSurname("");
    setSelected(null);
    setError(null);
    setCollapsed(new Set());
  }

  // Avoid a hydration flash before localStorage is read.
  if (!loaded) {
    return <main className="min-h-dvh" aria-hidden="true" />;
  }

  // ---------------------------------------------------------------- empty state
  if (!tree) {
    return (
      <main className="grid min-h-dvh place-items-center p-6">
        <div className="w-full max-w-lg rounded-2xl border border-line bg-paper-2/70 p-8 text-center shadow-sm">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-soft">
            A private family tree
          </p>
          <h1 className="mt-3 font-serif text-3xl text-ink sm:text-4xl">
            Import your family tree
          </h1>
          <p className="mx-auto mt-3 max-w-sm font-mono text-sm leading-relaxed text-ink-soft">
            Your file stays on your device — it’s read and parsed entirely in
            your browser. Nothing is uploaded, stored on a server, or shared.
          </p>

          <div className="mt-7">
            <label
              htmlFor={fileInputId}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-accent bg-accent px-5 py-3 font-mono text-sm text-paper shadow-sm transition-colors hover:bg-accent/90"
            >
              Choose a .json file…
            </label>
            <input
              ref={fileInputRef}
              id={fileInputId}
              type="file"
              accept="application/json,.json"
              onChange={onPickFile}
              className="sr-only"
            />
          </div>

          {error && <ErrorNote message={error} />}

          <div className="mt-7 border-t border-line pt-5">
            <button
              type="button"
              onClick={() => downloadJSON(SAMPLE_TREE, "family-tree-sample.json")}
              className="font-mono text-xs text-accent underline underline-offset-4 hover:no-underline"
            >
              Download sample JSON
            </button>
            <p className="mt-2 font-mono text-[0.7rem] leading-relaxed text-ink-soft">
              Open the sample to see the expected format, then shape your own
              tree the same way and import it.
            </p>
          </div>
        </div>
      </main>
    );
  }

  // ---------------------------------------------------------------- tree view
  const people = countPeople(tree);
  const generations = countGenerations(tree);

  const toolBtn =
    "rounded-md border border-line bg-card px-3 py-1.5 font-mono text-xs text-ink transition-colors hover:border-accent/60 hover:text-accent";

  return (
    <main className="flex h-dvh flex-col">
      <header className="z-20 shrink-0 border-b border-line bg-paper/90 backdrop-blur">
        {/* Tier 1 — identity + file actions. */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 pt-3.5 sm:px-6">
          <div className="min-w-0 flex-1">
            {editingSurname ? (
              <input
                autoFocus
                value={surname}
                onChange={(e) => setSurname(e.target.value)}
                onBlur={() => setEditingSurname(false)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === "Escape")
                    setEditingSurname(false);
                }}
                aria-label="Family name"
                className="w-full max-w-xs rounded-md border border-line bg-card px-2 py-1 font-serif text-2xl text-ink"
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditingSurname(true)}
                title="Click to rename"
                className="group flex items-baseline gap-2 truncate text-left font-serif text-2xl text-ink sm:text-[1.75rem]"
              >
                <span>
                  The {surname || "Family"}{" "}
                  <span className="text-ink-soft">Family</span>
                </span>
                <span className="font-mono text-[0.6rem] text-ink-soft opacity-0 transition-opacity group-hover:opacity-100">
                  edit
                </span>
              </button>
            )}
            <p className="mt-0.5 font-mono text-[0.7rem] tracking-wide text-ink-soft">
              {people} {people === 1 ? "person" : "people"} · {generations}{" "}
              {generations === 1 ? "generation" : "generations"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <label htmlFor={fileInputId} className={`cursor-pointer ${toolBtn}`}>
              Re-import…
            </label>
            <input
              ref={fileInputRef}
              id={fileInputId}
              type="file"
              accept="application/json,.json"
              onChange={onPickFile}
              className="sr-only"
            />
            <button
              type="button"
              onClick={() =>
                downloadJSON(tree, `${(surname || "family").toLowerCase()}-tree.json`)
              }
              className={toolBtn}
            >
              Export
            </button>
            <button
              type="button"
              onClick={clearData}
              className="rounded-md border border-accent/40 bg-card px-3 py-1.5 font-mono text-xs text-accent transition-colors hover:bg-accent hover:text-paper"
            >
              Clear
            </button>
          </div>
        </div>

        {/* Tier 2 — view toggle + search + view-specific controls. */}
        <div className="flex flex-wrap items-center gap-2 px-4 pb-3 pt-2.5 sm:px-6">
          {/* Segmented view switch. */}
          <div
            role="tablist"
            aria-label="Tree view"
            className="flex shrink-0 items-center rounded-md border border-line bg-paper-2/60 p-0.5"
          >
            {(["tree", "outline"] as const).map((v) => (
              <button
                key={v}
                role="tab"
                aria-selected={view === v}
                onClick={() => setView(v)}
                className={`rounded-[5px] px-3 py-1 font-mono text-xs capitalize transition-colors ${
                  view === v
                    ? "bg-card text-ink shadow-card"
                    : "text-ink-soft hover:text-ink"
                }`}
              >
                {v === "tree" ? "Chart" : "Outline"}
              </button>
            ))}
          </div>

          <div className="min-w-[10rem] flex-1">
            <SearchBox index={index} onPick={goToPerson} />
          </div>

          {view === "outline" && (
            <>
              <button type="button" onClick={expandAll} className={toolBtn}>
                Expand all
              </button>
              <button type="button" onClick={collapseToRoot} className={toolBtn}>
                Collapse
              </button>
            </>
          )}
        </div>

        {error && (
          <div className="px-4 pb-3 sm:px-6">
            <ErrorNote message={error} />
          </div>
        )}
      </header>

      {view === "tree" ? (
        <div className="min-h-0 flex-1 px-3 py-3 sm:px-4">
          <TreeCanvas
            tree={tree}
            onSelect={setSelected}
            highlightPath={highlightPath}
            focusRequest={focusRequest}
          />
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto px-4 py-6 sm:px-8">
          <ul role="tree" aria-label={`${surname || "Family"} family tree`}>
            <TreeNode
              person={tree}
              onSelect={setSelected}
              collapsed={collapsed}
              onToggle={toggle}
              highlightPath={highlightPath}
            />
          </ul>
        </div>
      )}

      <footer className="shrink-0 px-5 py-2 text-center font-mono text-[0.7rem] leading-relaxed text-ink-soft">
        {view === "tree"
          ? "Click a name for details · drag to pan, scroll to zoom · a dot marks a note · your data never leaves this device."
          : "Click a name for details · ▸ expands a branch · a dot marks a note · your data never leaves this device."}
      </footer>

      {selected && (
        <PersonModal person={selected} onClose={() => setSelected(null)} />
      )}
    </main>
  );
}

function ErrorNote({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="mt-5 rounded-lg border border-accent/40 bg-accent/5 px-4 py-3 text-left"
    >
      <p className="font-mono text-xs font-medium text-accent">
        That file didn’t look right
      </p>
      <p className="mt-1 font-mono text-xs leading-relaxed text-ink">
        {message}
      </p>
      <p className="mt-2 font-mono text-[0.7rem] leading-relaxed text-ink-soft">
        Expected a single JSON object with a required{" "}
        <code className="text-accent">name</code>, optional{" "}
        <code className="text-accent">partner</code>,{" "}
        <code className="text-accent">born</code>,{" "}
        <code className="text-accent">died</code>,{" "}
        <code className="text-accent">note</code>, and an optional{" "}
        <code className="text-accent">children</code> array of more people.
      </p>
    </div>
  );
}
