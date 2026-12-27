import { BoardPreview, EmbeddedBoard, views } from "./index";

const workflows = {
  Pipeline:
    "Show sales opportunities by stage with owner, amount and stage totals. Support owner and text filters. Use beforeMove to confirm a move to Lost.",
  Delivery:
    "Show issues grouped by delivery status with priority, assignee and a details action. Require review before completion and enforce that transition in canMove and on the server.",
  Recruiting:
    "Group candidates by hiring stage and filter by recruiter. Require an offer before hiring, lock hired candidates and keep private candidate details restricted.",
};
export default views.map((name) => ({
  name,
  render: () => <BoardPreview story={name} />,
  embed: () => <EmbeddedBoard view={name} />,
  prompt: `Use KanbanBoard from @kit/kanban with stable getId, application-owned renderCard and paged columns. ${workflows[name]}

Support drag, touch and keyboard moves. In onMove, persist order transactionally, checking permissions, revision and neighbors. Reuse the request ID on retries, restore failed moves and refetch uncertain results.`,
}));
