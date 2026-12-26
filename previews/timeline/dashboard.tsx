import { ActivityFeed, type Activity } from "@kit/timeline";
import { useState } from "react";
import { Button } from "@kit/ui/button";

const events: Activity[] = [
  "Fjord Labs",
  "Orbit Systems",
  "Northstar",
  "Capsule",
  "Relay",
  "Common Ground",
].map((subject, i) => ({
  id: String(i),
  subject,
  actor:
    i === 2
      ? { kind: "automation", name: "Billing" }
      : { kind: "person", name: i % 2 ? "Ada Lin" : "Mei Lin" },
  createdAt: Date.UTC(2026, 3, 21, 11, 56 - i * 9),
  kind: "custom",
  description: [
    "recorded a call",
    "scheduled a meeting",
    "received a payment",
    "ran an automation",
    "added an internal note",
    "received an email",
  ][i]!,
}));
export function Dashboard() {
  const [all, expand] = useState(false);
  const [record, open] = useState("Fjord Labs");
  return (
    <section className="mx-auto max-w-md rounded-xl border p-5">
      <h1 className="mb-4 font-semibold">Team activity</h1>
      <ActivityFeed
        items={events}
        now="2026-04-21T12:00Z"
        limit={all ? events.length : 4}
        renderSubject={(event) => (
          <a
            href="#selected-account"
            className="hover:underline"
            onClick={(e) => {
              e.preventDefault();
              open(event.subject!);
            }}
          >
            {event.subject}
          </a>
        )}
        viewAll={
          <Button size="sm" variant="ghost" className="mt-3 w-full" onClick={() => expand(!all)}>
            {all ? "Show fewer" : "View all activity"}
          </Button>
        }
      />
      <div id="selected-account" className="mt-3 border-t pt-3 text-xs text-muted-foreground">
        Selected account · {record}
      </div>
    </section>
  );
}
