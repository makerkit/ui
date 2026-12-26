import { it, expect } from "vite-plus/test";
import { renderToStaticMarkup as html } from "react-dom/server";
import {
  EntityPicker,
  EntityMultiPicker,
  EntityGroup,
  AssigneePicker,
  RelatedEntities,
  entityOption,
} from "../src";
const options = [
  { id: "p1", label: "Maya" },
  { id: "p2", label: "Maya" },
];
const source = { ...entityOption, options, label: "Owner", name: "owner", onChange: () => {} };
it("submits the controlled ID, even if a name is unavailable", () => {
  const markup = html(<EntityPicker {...source} value="removed" defaultValue="p1" readOnly />);
  expect(markup).toContain('value="removed"');
  expect(markup).toContain("Unavailable");
  expect(markup).not.toContain("Maya");
});
it("omits disabled and cleared IDs, and serializes only unique selected IDs in order", () => {
  for (const markup of [
    html(<EntityPicker {...source} value={null} />),
    html(<EntityPicker {...source} disabled value="p1" />),
  ])
    expect(markup).not.toContain('name="owner"');
  const markup = html(<EntityMultiPicker {...source} defaultValue={["p2", "p1", "p2"]} />);
  expect(markup.match(/name="owner"/g)).toHaveLength(2);
  expect(markup.indexOf('value="p2"')).toBeLessThan(markup.indexOf('value="p1"'));
  expect(markup).not.toContain('value="Maya"');
});
it("uses authorized initial values without displaying other search options", () => {
  const markup = html(
    <AssigneePicker
      {...source}
      value="retired"
      pending
      initialItems={[{ id: "retired", label: "Former member" }]}
    />,
  );
  expect(markup).toContain("Former member");
  expect(markup).toContain('aria-busy="true"');
  expect(markup).not.toContain("Maya");
});
it("shows a partial total and collapses the selected prefix", () => {
  const markup = html(<EntityGroup items={options} total={100} limit={1} />);
  expect(markup).toContain("99 more entities");
  expect(markup.match(/Maya/g)).toHaveLength(1);
});
it("hides mutation controls and duplicate associations in read-only mode", () => {
  const markup = html(
    <RelatedEntities
      {...source}
      items={[...options, ...options]}
      title="Contacts"
      readOnly
      onLink={() => {}}
      onUnlink={() => {}}
    />,
  );
  expect(markup.match(/<li /g)).toHaveLength(2);
  expect(markup).not.toContain("Unlink");
  expect(markup).not.toContain("Link Contacts");
});
it("announces relationship refusal once even when linking remains available", () => {
  const markup = html(
    <RelatedEntities
      {...entityOption}
      options={options}
      items={[]}
      title="Contacts"
      error="Denied by policy"
      onLink={() => {}}
    />,
  );
  expect(markup.match(/Denied by policy/g)).toHaveLength(1);
});
