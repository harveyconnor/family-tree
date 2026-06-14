// Shared data shape + helpers for the family tree.
// No data lives here — only the type and pure functions that operate on it.

export type Person = {
  name: string; // required
  partner?: string; // spouse/partner, shown beside the name
  born?: string; // e.g. "1921"
  died?: string; // e.g. "2004"; omit if living
  note?: string; // a sentence or two, shown on click
  children?: Person[]; // descendants
};

/**
 * Validate an arbitrary parsed-JSON value as a root Person.
 * Returns the typed value, or throws an Error with a friendly, human-readable
 * message describing what was wrong (never a raw stack trace).
 */
export function validatePerson(value: unknown, path = "root"): Person {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(
      `Expected ${path} to be a person object (with a "name"), but got ${describe(
        value,
      )}.`,
    );
  }

  const obj = value as Record<string, unknown>;

  if (typeof obj.name !== "string" || obj.name.trim() === "") {
    throw new Error(
      `Every person needs a non-empty "name". Missing or empty at ${path}.`,
    );
  }

  for (const key of ["partner", "born", "died", "note"] as const) {
    if (obj[key] !== undefined && typeof obj[key] !== "string") {
      throw new Error(
        `"${key}" must be text (a string) if present. Problem at ${path} ("${obj.name}").`,
      );
    }
  }

  if (obj.children !== undefined) {
    if (!Array.isArray(obj.children)) {
      throw new Error(
        `"children" must be a list of people if present. Problem at ${path} ("${obj.name}").`,
      );
    }
    obj.children.forEach((child, i) =>
      validatePerson(child, `${path} › ${obj.name} › child ${i + 1}`),
    );
  }

  return value as Person;
}

function describe(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "a list";
  return typeof value;
}

/** Total number of people in the tree. */
export function countPeople(person: Person): number {
  return 1 + (person.children ?? []).reduce((sum, c) => sum + countPeople(c), 0);
}

/** Number of generations (depth), root counting as 1. */
export function countGenerations(person: Person): number {
  const children = person.children ?? [];
  if (children.length === 0) return 1;
  return 1 + Math.max(...children.map(countGenerations));
}

/** Best-guess family surname: the last whitespace-delimited token of the name. */
export function surnameOf(person: Person): string {
  const parts = person.name.trim().split(/\s+/);
  return parts.length > 1 ? parts[parts.length - 1] : person.name.trim();
}

/** Render a life span like "1921 – 2004", "b. 1990", "d. 1980", or "". */
export function lifespan(person: Person): string {
  const { born, died } = person;
  if (born && died) return `${born} – ${died}`;
  if (born) return `b. ${born}`;
  if (died) return `d. ${died}`;
  return "";
}

export type IndexedPerson = { path: string; person: Person; depth: number };

/**
 * Flatten the tree into a list, giving every node a stable path id
 * ("0", "0-1", "0-1-2", …) that matches the DOM ids rendered by TreeNode.
 * Used to power search + scroll-to.
 */
export function flatten(
  person: Person,
  path = "0",
  depth = 1,
  acc: IndexedPerson[] = [],
): IndexedPerson[] {
  acc.push({ path, person, depth });
  (person.children ?? []).forEach((child, i) =>
    flatten(child, `${path}-${i}`, depth + 1, acc),
  );
  return acc;
}

/** A small fictional sample so users can see the expected format. */
export const SAMPLE_TREE: Person = {
  name: "Eleanor Hartwell",
  partner: "Thomas Hartwell",
  born: "1921",
  died: "2004",
  note: "Born in a small coastal town; trained as a schoolteacher and kept a garden famous for its roses.",
  children: [
    {
      name: "Margaret Hartwell",
      partner: "David Okafor",
      born: "1946",
      died: "2019",
      note: "Emigrated in her twenties and ran a bookshop for thirty years.",
      children: [
        { name: "Sarah Okafor", partner: "James Lin", born: "1972" },
        {
          name: "Daniel Okafor",
          born: "1975",
          note: "A jazz pianist who toured widely in the 2000s.",
          children: [{ name: "Maya Okafor", born: "2008" }],
        },
      ],
    },
    {
      name: "Robert Hartwell",
      born: "1949",
      children: [
        { name: "Emily Hartwell", partner: "Carlos Reyes", born: "1980" },
        { name: "Thomas Hartwell", born: "1983" },
      ],
    },
  ],
};
