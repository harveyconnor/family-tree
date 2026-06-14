# Family Tree

A private, client-only family tree viewer. You load your tree from a `.json`
file on your own device; it is parsed entirely in your browser. **No data is
hardcoded in this repo, and nothing is ever uploaded** — so the code and the
deployed site can be public while your tree stays private.

## How privacy works

- The codebase ships with **no family data**. The only sample is a fictional
  one used to demonstrate the file format.
- Your tree is read with the browser's `FileReader` and parsed client-side.
  There are **no API routes, no database, no analytics, no network calls**.
- Optionally, the imported tree is cached in your browser's `localStorage` so
  it survives a refresh on that device. A **Clear data** button removes it.

## Data format

The imported JSON is a **single root `Person`** (the oldest ancestor):

```ts
type Person = {
  name: string;        // required
  partner?: string;    // spouse/partner shown beside the name
  born?: string;       // e.g. "1921"
  died?: string;       // e.g. "2004"; omit if living
  note?: string;       // a sentence or two, shown on click
  children?: Person[]; // descendants
};
```

Use the **Download sample JSON** link in the app to get a working example to
shape your own data from.

## Two views

- **Chart** — a classic top-down node-link family tree on a pan/zoom canvas.
  Drag to pan, scroll (or the `+ / − / ⊹` buttons) to zoom and fit. Best for the
  recognisable "tree" shape.
- **Outline** — a vertical, indented, collapsible list (file-explorer style).
  No horizontal scrolling; collapse branches and expand only what you need.
  Best for very large families and mobile.

Search works in both: picking a result re-centres the chart (or expands and
scrolls the outline) onto that person and briefly highlights them.

## Run locally

```bash
npm install
npm run dev      # http://localhost:3000
```

## Build a static site

```bash
npm run build    # outputs a fully static site to ./out
```

The app is configured for static export (`output: "export"` in
`next.config.mjs`), so `./out` is a plain set of HTML/JS/CSS files.

## Deploy

- **Vercel** — import the repo; it builds and serves automatically.
- **Netlify** — build command `npm run build`, publish directory `out`.
- **GitHub Pages** — push `./out` to your Pages branch. If the site is served
  from `https://<user>.github.io/<repo>/`, set `basePath: "/<repo>"` in
  `next.config.mjs` first (a commented placeholder is already there).

## Tech

Next.js (App Router) · TypeScript · Tailwind CSS v4 · `next/font`
(Fraunces + DM Mono). No backend, no auth, no external services.
