import Account from "./minimal";
import { Deals } from "./workspace";
import { Delivery } from "./projects";
import { Lab } from "./lab";

export default [
  {
    name: "Account",
    Example: Account,
    prompt:
      "Use @kit/entity-picker to edit a company, owner and participants. Submit stable IDs, batch missing labels, and invalidate search on a workspace change. Include contact linking and a comment draft with separate recipient IDs.",
  },
  {
    name: "Deals",
    Example: Deals,
    prompt:
      "Use @kit/entity-picker with @kit/data-table, @kit/filters and @kit/kanban in the same sales pipeline. Open a searchable editor directly from the company and owner cells. Confirm drafts, handle refused changes and share accepted edits with the inspector, board and saved views.",
  },
  {
    name: "Projects",
    Example: Delivery,
    prompt:
      "Compose @kit/entity-picker with @kit/kanban and @kit/filters. Put owner and participant controls beside the card handle and preserve assignments when moving a task.",
  },
  {
    name: "Picker scenarios",
    Example: Lab,
    prompt:
      "Exercise @kit/entity-picker with local and paginated directories, scoped lookup, required creation and rejected assignments. Render only display values for large lists and open search on demand.",
  },
].map(({ name, Example, prompt }) => ({
  name,
  prompt,
  render: () => (
    <div data-entities="" className="p-4 sm:p-5">
      <Example />
    </div>
  ),
}));
