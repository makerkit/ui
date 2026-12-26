import { pick, fixtures, titles } from "../kanban-preview/fixtures";
const customers = fixtures("Pipeline", "Default", titles.Pipeline);
const people = fixtures("Recruiting", "Default", titles.Recruiting);
export function customer(n: number) {
  const title = pick(customers, n).title;
  const slug = title.toLowerCase().replace(/[^a-z]/g, "");
  return {
    id: String(n),
    name: pick(people, n).title,
    email: "team" + (n + 1) + "@" + slug + ".example",
    workspace: title,
    plan: pick(["Business", "Team", "Starter", "Scale"], n),
    seats: 3 + (n % 34),
    revenue: pick([245, 99, 49, 790], n),
    status: (n + 1) % 250 === 0 ? "Protected" : n % 7 === 3 ? "Trial" : "Active",
    last: n % 4 === 0 ? "Today" : (n % 6) + 1 + " days ago",
    created: "2025-09-" + String((n % 28) + 1).padStart(2, "0"),
  };
}
export type Account = ReturnType<typeof customer>;
