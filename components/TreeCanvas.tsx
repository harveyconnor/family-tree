"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { lifespan, type Person } from "@/lib/family";

// ----- Layout constants (canvas coordinate space) -----
const NODE_W = 176;
const NODE_H = 66;
const COL = NODE_W + 28; // horizontal spacing between leaf columns
const ROW = NODE_H + 74; // vertical spacing between generations
const PAD = 56; // canvas padding around the laid-out tree

type LayoutNode = {
  path: string;
  person: Person;
  x: number; // center
  y: number; // center
};
type Link = { from: LayoutNode; to: LayoutNode };

// A simple tidy-tree layout: each leaf gets its own column; every parent is
// centered over its children. No overlaps, good enough for family trees.
function computeLayout(root: Person) {
  const nodes: LayoutNode[] = [];
  const links: Link[] = [];
  let nextLeaf = 0;

  function place(person: Person, path: string, depth: number): LayoutNode {
    const children = person.children ?? [];
    const y = PAD + depth * ROW + NODE_H / 2;
    let x: number;

    if (children.length === 0) {
      x = PAD + nextLeaf * COL + NODE_W / 2;
      nextLeaf++;
    } else {
      const kids = children.map((c, i) => place(c, `${path}-${i}`, depth + 1));
      x = (kids[0].x + kids[kids.length - 1].x) / 2;
      kids.forEach((k) => links.push({ from: { path, person, x, y }, to: k }));
    }

    const node: LayoutNode = { path, person, x, y };
    nodes.push(node);
    return node;
  }

  place(root, "0", 0);

  // Re-point links to the actual stored parent nodes (x is now final).
  const byPath = new Map(nodes.map((n) => [n.path, n]));
  const realLinks: Link[] = links.map((l) => ({
    from: byPath.get(l.from.path)!,
    to: l.to,
  }));

  const maxX = Math.max(...nodes.map((n) => n.x));
  const maxY = Math.max(...nodes.map((n) => n.y));
  return {
    nodes,
    links: realLinks,
    byPath,
    width: maxX + NODE_W / 2 + PAD,
    height: maxY + NODE_H / 2 + PAD,
  };
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

export type FocusRequest = { path: string; id: number };

export default function TreeCanvas({
  tree,
  onSelect,
  highlightPath,
  focusRequest,
}: {
  tree: Person;
  onSelect: (p: Person) => void;
  highlightPath?: string | null;
  focusRequest?: FocusRequest | null;
}) {
  const layout = useMemo(() => computeLayout(tree), [tree]);

  const viewportRef = useRef<HTMLDivElement>(null);
  const [t, setTState] = useState({ x: 0, y: 0, z: 1 });
  const tRef = useRef(t);
  const [animate, setAnimate] = useState(false);
  const drag = useRef<{ px: number; py: number; ox: number; oy: number } | null>(
    null,
  );
  const movedRef = useRef(false);

  function setT(next: { x: number; y: number; z: number }) {
    tRef.current = next;
    setTState(next);
  }

  function vpSize() {
    const r = viewportRef.current?.getBoundingClientRect();
    return { w: r?.width ?? 0, h: r?.height ?? 0 };
  }

  function fit() {
    const { w, h } = vpSize();
    if (!w || !h) return;
    const z = clamp(
      Math.min((w - 32) / layout.width, (h - 32) / layout.height),
      0.2,
      1.4,
    );
    setAnimate(true);
    setT({
      x: (w - layout.width * z) / 2,
      y: Math.max((h - layout.height * z) / 2, 16),
      z,
    });
  }

  function zoomBy(factor: number) {
    const { w, h } = vpSize();
    const cur = tRef.current;
    const z = clamp(cur.z * factor, 0.2, 2.5);
    setAnimate(true);
    setT({
      x: w / 2 - ((w / 2 - cur.x) * z) / cur.z,
      y: h / 2 - ((h / 2 - cur.y) * z) / cur.z,
      z,
    });
  }

  // Initial fit once the viewport has a measured size.
  useLayoutEffect(() => {
    fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout]);

  // Recenter on a searched node.
  useEffect(() => {
    if (!focusRequest) return;
    const n = layout.byPath.get(focusRequest.path);
    const { w, h } = vpSize();
    if (!n || !w) return;
    const z = Math.max(tRef.current.z, 0.85);
    setAnimate(true);
    setT({ x: w / 2 - n.x * z, y: h / 2 - n.y * z, z });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest?.id]);

  // Drag-to-pan (window listeners so a click on a card still registers).
  useEffect(() => {
    function move(e: PointerEvent) {
      const d = drag.current;
      if (!d) return;
      const dx = e.clientX - d.px;
      const dy = e.clientY - d.py;
      if (Math.abs(dx) + Math.abs(dy) > 4) movedRef.current = true;
      setT({ x: d.ox + dx, y: d.oy + dy, z: tRef.current.z });
    }
    function up() {
      drag.current = null;
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, []);

  // Wheel-to-zoom around the cursor (non-passive so we can preventDefault).
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    function onWheel(e: WheelEvent) {
      e.preventDefault();
      const rect = vp!.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const cur = tRef.current;
      const z = clamp(cur.z * Math.exp(-e.deltaY * 0.0015), 0.2, 2.5);
      setAnimate(false);
      setT({
        x: cx - ((cx - cur.x) * z) / cur.z,
        y: cy - ((cy - cur.y) * z) / cur.z,
        z,
      });
    }
    vp.addEventListener("wheel", onWheel, { passive: false });
    return () => vp.removeEventListener("wheel", onWheel);
  }, []);

  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = {
      px: e.clientX,
      py: e.clientY,
      ox: tRef.current.x,
      oy: tRef.current.y,
    };
    movedRef.current = false;
    setAnimate(false);
  }

  const ctrlBtn =
    "grid h-8 w-8 place-items-center rounded-md border border-line bg-card/90 font-mono text-sm text-ink shadow-card backdrop-blur transition-colors hover:border-accent/60 hover:text-accent";

  return (
    <div className="relative h-full">
      <div
        ref={viewportRef}
        onPointerDown={onPointerDown}
        className="relative h-full min-h-[360px] cursor-grab touch-none overflow-hidden rounded-xl border border-line bg-paper-2/40 active:cursor-grabbing"
      >
        <div
          className={`absolute left-0 top-0 origin-top-left ${
            animate ? "transition-transform duration-300 ease-out" : ""
          }`}
          style={{
            width: layout.width,
            height: layout.height,
            transform: `translate(${t.x}px, ${t.y}px) scale(${t.z})`,
          }}
        >
          <svg
            width={layout.width}
            height={layout.height}
            className="pointer-events-none absolute left-0 top-0"
          >
            {layout.links.map((l, i) => {
              const sy = l.from.y + NODE_H / 2;
              const ey = l.to.y - NODE_H / 2;
              const my = (sy + ey) / 2;
              return (
                <path
                  key={i}
                  d={`M ${l.from.x} ${sy} C ${l.from.x} ${my} ${l.to.x} ${my} ${l.to.x} ${ey}`}
                  fill="none"
                  stroke="var(--color-line)"
                  strokeWidth={1.5}
                />
              );
            })}
          </svg>

          {layout.nodes.map((n) => {
            const span = lifespan(n.person);
            const hasNote = Boolean(n.person.note);
            const isHi = highlightPath === n.path;
            return (
              <button
                key={n.path}
                id={`node-${n.path}`}
                type="button"
                onClick={() => {
                  if (movedRef.current) return;
                  onSelect(n.person);
                }}
                aria-label={`${n.person.name}${span ? `, ${span}` : ""}`}
                className={`absolute flex flex-col justify-center rounded-lg border bg-card px-3 py-2 text-left shadow-card transition-[border-color,box-shadow] hover:border-accent/50 hover:shadow-md ${
                  isHi
                    ? "border-accent ring-2 ring-accent/60 ring-offset-2 ring-offset-paper-2"
                    : "border-line"
                }`}
                style={{
                  left: n.x - NODE_W / 2,
                  top: n.y - NODE_H / 2,
                  width: NODE_W,
                  height: NODE_H,
                }}
              >
                <span className="flex items-center gap-1.5">
                  <span className="truncate font-serif text-[0.95rem] font-medium leading-tight text-ink">
                    {n.person.name}
                  </span>
                  {hasNote && (
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                      aria-hidden="true"
                    />
                  )}
                </span>
                {n.person.partner && (
                  <span className="truncate font-serif text-xs italic text-ink-soft">
                    &amp; {n.person.partner}
                  </span>
                )}
                {span && (
                  <span className="mt-0.5 font-mono text-[0.68rem] tracking-wide text-ink-soft">
                    {span}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Controls */}
      <div className="absolute right-3 top-3 flex flex-col gap-1.5">
        <button type="button" aria-label="Zoom in" onClick={() => zoomBy(1.25)} className={ctrlBtn}>
          +
        </button>
        <button type="button" aria-label="Zoom out" onClick={() => zoomBy(0.8)} className={ctrlBtn}>
          −
        </button>
        <button type="button" aria-label="Fit to screen" onClick={fit} className={ctrlBtn} title="Fit">
          ⊹
        </button>
      </div>
      <p className="pointer-events-none absolute bottom-3 left-3 font-mono text-[0.65rem] text-ink-soft">
        drag to pan · scroll to zoom
      </p>
    </div>
  );
}
