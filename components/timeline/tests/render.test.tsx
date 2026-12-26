import { renderToStaticMarkup as render } from "react-dom/server";
import { expect, it } from "vite-plus/test";
import {
  ActivityTimeline,
  ActivityFeed,
  ActivityEvent,
  Comment,
  CommentThread,
  type Activity,
} from "../src";
import { adapt, type TimelineEntry } from "../../../previews/timeline/legacy";

const row: TimelineEntry = {
  id: "private-event",
  kind: "linked",
  actor: null,
  body: "private-body",
  from: "private-relation",
  to: "private-target",
  at: "2026-01-01T00:00Z",
  mentions: ["private-member"],
};
function legacy(entry: Partial<TimelineEntry>) {
  return render(
    <ActivityEvent
      event={adapt({ ...row, ...entry }, new Map(), new Map([["close", "Expected close"]]))}
    />,
  );
}
it("never reflects raw labels, ids, bodies or unknown kinds in markup", () => {
  for (const kind of [
    "linked",
    "unlinked",
    "updated",
    "private-unknown",
    "owner",
    "attachment_removed",
  ]) {
    const html = legacy({ kind });
    expect(html).not.toContain("private-");
    expect(html).toContain("Former member");
  }
  expect(legacy({ kind: "updated", to: "close,hidden" })).toContain("Expected close");
  expect(legacy({ kind: "updated", to: null })).toContain("updated the record");
  expect(legacy({ kind: "linked", name: "Fjord Labs" })).toContain("Fjord Labs");
});
it("flags any external verdict other than pass and escapes plain comments", () => {
  const email = { kind: "comment", from: "Robin", body: "<script>\nHello" };
  expect(legacy({ ...email, to: null })).toContain("Sender not verified");
  expect(legacy({ ...email, to: "pass" })).not.toContain("Sender not verified");
  expect(legacy(email)).toContain("&lt;script&gt;\nHello");
});
it("withholds deleted content and actions and labels orphan threads", () => {
  const html = render(
    <Comment
      deleted
      createdAt={0}
      author={{ kind: "person", name: "Secret" }}
      actions="Secret"
      onReply={() => {}}
    >
      Secret
    </Comment>,
  );
  expect(html).not.toMatch(/Secret|Reply/);
  expect(
    render(
      <CommentThread
        replies={["ok", "ok"]}
        getId={(v) => v}
        renderReply={(v) => <span>{v}</span>}
      />,
    ),
  ).toContain("Original comment unavailable");
});
it("renders deterministic HTML, consumes custom ordering and limits feeds", () => {
  const items: Activity[] = [
    { id: "one", kind: "created", subject: "First", createdAt: 10 },
    { id: "two", kind: "restored", subject: "Second", createdAt: 10 },
  ];
  const html = render(<ActivityTimeline items={items} reverse />);
  expect(html.indexOf("Second")).toBeLessThan(html.indexOf("First"));
  expect(html.match(/January 1, 1970/g)).toHaveLength(1);
  expect(render(<ActivityTimeline items={items} reverse />)).toBe(html);
  const feed = render(<ActivityFeed items={items} limit={1} viewAll="All records" />);
  expect(feed).not.toContain("Second");
  expect(feed).toContain("All records");
  expect(render(<ActivityTimeline items={[]} loading />)).toContain("Loading activity");
  expect(render(<ActivityTimeline items={[]} error="Failed" onRetry={() => {}} />)).toContain(
    "Retry",
  );
});
