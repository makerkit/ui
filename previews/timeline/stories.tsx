"use client";
import { Workspace } from "./workspace";
import { Legacy } from "./legacy";
import { Dashboard } from "./dashboard";
import type { ComponentType } from "react";

function story(view: string, name: string, View: ComponentType, prompt: string) {
  return {
    view,
    name,
    prompt,
    href: "/timeline?view=" + view,
    render: () => {
      return (
        <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-12 sm:px-8">
          <View />
        </main>
      );
    },
  };
}
const collaboration =
  "Compose @kit/timeline with @kit/editor, @kit/entity-picker, @kit/properties and @kit/filters. Key drafts by record, user, tenant, access revision, audience and target. Reconcile by Composer request ID.";
export default [
  story(
    "deal",
    "Deal history",
    () => <Workspace scenario="deal" />,
    collaboration + " Connect @kit/kanban changes to the same record.",
  ),
  story("issue", "Issue discussion", () => <Workspace scenario="issue" />, collaboration),
  story(
    "support",
    "Support ticket",
    () => <Workspace scenario="support" />,
    collaboration + " Keep internal notes and public replies separate.",
  ),
  story(
    "dashboard",
    "Team activity",
    Dashboard,
    "Use ActivityFeed from @kit/timeline with subject links and a visible limit.",
  ),
  story(
    "legacy",
    "Internal Tools",
    Legacy,
    "Use @kit/timeline and legacyComment from @kit/editor/model for authorized plain text history.",
  ),
  story("lab", "Delivery playground", () => <Workspace scenario="lab" />, collaboration),
];
