import { Workspace } from "./workspace";
import { pipeline } from "./index";
import { Task } from "./task";
import Finance from "./finance";
import { Lab } from "./lab";
export default [
  {
    name: "Pipeline inspector",
    href: "/properties#deals",
    render: () => (
      <div className="h-full min-w-0 overflow-auto [contain:layout]">
        <Workspace {...pipeline} />
      </div>
    ),
    prompt:
      "Use @kit/properties to edit a deal with @kit/entity-picker relationships. Share app mutations and version checks across " +
      ("Table" in pipeline ? "@kit/data-table, " : "") +
      "@kit/filters and @kit/kanban.",
  },
  {
    name: "Task sidebar",
    href: "/properties#task",
    render: Task,
    prompt:
      "Use compact @kit/properties with status, estimate and multiple assignees via @kit/entity-picker.",
  },
  {
    name: "Invoice review",
    href: "/properties#invoice",
    render: Finance,
    prompt:
      "Use @kit/properties PropertyForm with MoneyInput, CurrencySelect and a PropertyChanges confirmation dialog. Validate currency precision before saving.",
  },
  {
    name: "Editing scenarios",
    href: "/properties#playground",
    render: Lab,
    prompt:
      "Add typed @kit/properties editors. Test failures, version conflicts, authorization changes and uncertain outcomes.",
  },
];
