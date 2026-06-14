"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { lifespan, type IndexedPerson } from "@/lib/family";

const MAX_RESULTS = 8;

export default function SearchBox({
  index,
  onPick,
}: {
  index: IndexedPerson[];
  // Called with the stable path id of the chosen person.
  onPick: (path: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0); // highlighted result
  const wrapRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return index
      .filter(
        ({ person }) =>
          person.name.toLowerCase().includes(q) ||
          (person.partner?.toLowerCase().includes(q) ?? false),
      )
      .slice(0, MAX_RESULTS);
  }, [query, index]);

  // Keep the active index in range as results change.
  useEffect(() => setActive(0), [query]);

  // Close on outside click.
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  function choose(path: string) {
    onPick(path);
    setOpen(false);
    setQuery("");
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      if (results[active]) {
        e.preventDefault();
        choose(results[active].path);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  const showList = open && query.trim() !== "";

  return (
    <div ref={wrapRef} className="relative w-full max-w-xs">
      <div className="flex items-center gap-2 rounded-md border border-line bg-paper px-3 py-1.5 focus-within:border-accent/60">
        <span aria-hidden="true" className="font-mono text-xs text-ink-soft">
          ⌕
        </span>
        <input
          type="search"
          value={query}
          placeholder="Search a name…"
          aria-label="Search for a person by name"
          autoComplete="off"
          role="combobox"
          aria-expanded={showList}
          aria-controls="search-results"
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className="w-full bg-transparent font-mono text-xs text-ink outline-none placeholder:text-ink-soft"
        />
      </div>

      {showList && (
        <ul
          id="search-results"
          role="listbox"
          className="absolute left-0 right-0 z-30 mt-1 max-h-72 overflow-auto rounded-md border border-line bg-paper-2 py-1 shadow-lg"
        >
          {results.length === 0 ? (
            <li className="px-3 py-2 font-mono text-xs text-ink-soft">
              No matches
            </li>
          ) : (
            results.map((r, i) => {
              const span = lifespan(r.person);
              return (
                <li key={r.path} role="option" aria-selected={i === active}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(r.path)}
                    className={`flex w-full items-baseline justify-between gap-3 px-3 py-1.5 text-left transition-colors ${
                      i === active ? "bg-accent/10" : ""
                    }`}
                  >
                    <span className="truncate font-serif text-sm text-ink">
                      {r.person.name}
                      {r.person.partner && (
                        <span className="text-ink-soft">
                          {" "}
                          &amp; {r.person.partner}
                        </span>
                      )}
                    </span>
                    {span && (
                      <span className="shrink-0 font-mono text-[0.7rem] text-ink-soft">
                        {span}
                      </span>
                    )}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
