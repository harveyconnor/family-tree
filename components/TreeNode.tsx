"use client";

import { countPeople, lifespan, type Person } from "@/lib/family";

// A vertical, indented, collapsible tree node (file-explorer style).
// Grows downward — no horizontal scrolling. `path` ("0", "0-1", …) is a
// stable id used by search to expand-to / scroll-to / highlight.
export default function TreeNode({
  person,
  onSelect,
  collapsed,
  onToggle,
  highlightPath,
  path = "0",
}: {
  person: Person;
  onSelect: (p: Person) => void;
  collapsed: Set<string>;
  onToggle: (path: string) => void;
  highlightPath?: string | null;
  path?: string;
}) {
  const span = lifespan(person);
  const hasNote = Boolean(person.note);
  const children = person.children ?? [];
  const hasChildren = children.length > 0;
  const isExpanded = hasChildren && !collapsed.has(path);
  const isHighlighted = highlightPath === path;
  const descendants = hasChildren ? countPeople(person) - 1 : 0;

  return (
    <li role="treeitem" aria-expanded={hasChildren ? isExpanded : undefined}>
      <div className="flex items-stretch gap-1">
        {/* Expand / collapse toggle (or alignment spacer for leaves). */}
        {hasChildren ? (
          <button
            type="button"
            onClick={() => onToggle(path)}
            aria-label={isExpanded ? "Collapse" : "Expand"}
            className="grid w-7 shrink-0 place-items-center rounded-md text-ink-soft transition-colors hover:bg-line/50 hover:text-ink"
          >
            <svg
              viewBox="0 0 16 16"
              className={`h-3.5 w-3.5 transition-transform duration-200 ${
                isExpanded ? "rotate-90" : ""
              }`}
              aria-hidden="true"
            >
              <path
                d="M5.5 3.5 10.5 8l-5 4.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        ) : (
          <span className="grid w-7 shrink-0 place-items-center" aria-hidden="true">
            <span className="h-1 w-1 rounded-full bg-line" />
          </span>
        )}

        {/* The person card. */}
        <button
          type="button"
          id={`node-${path}`}
          onClick={() => onSelect(person)}
          aria-label={`${person.name}${span ? `, ${span}` : ""}${
            hasNote ? ", has a note" : ""
          }`}
          className={`my-0.5 flex min-w-0 flex-1 items-center gap-3 rounded-lg border bg-card px-3.5 py-2.5 text-left shadow-card transition-[border-color,box-shadow,transform] duration-150 hover:border-accent/50 hover:shadow-md ${
            isHighlighted
              ? "border-accent ring-2 ring-accent/60 ring-offset-2 ring-offset-paper"
              : "border-line"
          }`}
        >
          <span className="min-w-0 flex-1">
            <span className="font-serif text-[1.02rem] font-medium leading-snug text-ink">
              {person.name}
            </span>
            {person.partner && (
              <span className="font-serif text-sm italic text-ink-soft">
                {"  "}&amp; {person.partner}
              </span>
            )}
          </span>

          <span className="flex shrink-0 items-center gap-2.5">
            {hasNote && (
              <span
                className="h-1.5 w-1.5 rounded-full bg-accent"
                title="Has a note"
                aria-hidden="true"
              />
            )}
            {span && (
              <span className="font-mono text-xs tracking-wide text-ink-soft">
                {span}
              </span>
            )}
            {hasChildren && !isExpanded && (
              <span
                className="rounded-full bg-accent-soft px-2 py-0.5 font-mono text-[0.68rem] text-accent"
                title={`${descendants} descendant${descendants === 1 ? "" : "s"} hidden`}
              >
                +{descendants}
              </span>
            )}
          </span>
        </button>
      </div>

      {/* Children: indented with a hairline guide rail. */}
      {isExpanded && (
        <ul
          role="group"
          className="branch-in ml-3.5 border-l border-line pl-3 sm:pl-4"
        >
          {children.map((child, i) => (
            <TreeNode
              key={`${path}-${i}`}
              person={child}
              onSelect={onSelect}
              collapsed={collapsed}
              onToggle={onToggle}
              highlightPath={highlightPath}
              path={`${path}-${i}`}
            />
          ))}
        </ul>
      )}
    </li>
  );
}
