import FamilyTree from "@/components/FamilyTree";

// The page itself is a static Server Component shell; all interactivity,
// file reading, and state live in the FamilyTree Client Component.
export default function Page() {
  return <FamilyTree />;
}
