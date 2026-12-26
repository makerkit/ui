import { describe, it, expect } from "vite-plus/test";
import { renderToStaticMarkup } from "react-dom/server";
import { RichText } from "../src/render";
import { importHtml, exportHtml } from "../src/html";
import { importMarkdown, exportMarkdown } from "../src/markdown";
import {
  parseDocument,
  validateDocument,
  safeHref,
  inspectDocument,
  legacyComment,
  composerValue,
  fromText,
  fromBlocks,
  textNode,
  element,
  excerpt,
  attachmentsOf,
  MAX_SOURCE,
  type EditorDocument,
  type NodeData,
} from "../src/model";
const image = "/api/files/notes/u_1/8a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d.webp";
const mention = (id: string) => ({
  ...textNode("@Ana"),
  type: "mention",
  mode: "token",
  id,
  label: "Ana",
  entityType: "user",
  trigger: "@",
});
function doc(...nodes: NodeData[]) {
  return fromBlocks([element("paragraph", nodes)]);
}
describe("document boundaries", () => {
  it("counts code points and line boundaries, truncates only excerpts", () => {
    const value = fromText("a🙂\nb");
    expect(inspectDocument(value).length).toBe(4);
    expect(excerpt(value, 3)).toBe("a🙂…");
    expect(parseDocument(JSON.stringify(value))).toEqual(value);
    expect(inspectDocument(fromText(" \n ")).empty).toBe(true);
    expect(inspectDocument(fromBlocks([{ type: "horizontalrule", version: 1 }])).empty).toBe(false);
  });
  it("derives identities from nodes only and enforces legacy limits", () => {
    const value = composerValue(doc(mention("a"), mention("b"), mention("a"), textNode(" @Ana")));
    expect(legacyComment({ ...value, mentions: [], text: "wrong" })).toEqual({
      body: "@Ana@Ana@Ana @Ana",
      mentions: ["a", "b"],
    });
    expect(() => legacyComment(value, { maxMentions: 1 })).toThrow();
    expect(() => legacyComment(composerValue(fromText("🙂".repeat(2501))))).toThrow();
    expect(composerValue(fromText("@Ana")).mentions).toEqual([]);
    expect(() => doc({ ...mention("a"), label: "someone else" })).toThrow();
  });
  it("keeps durable file references only", () => {
    const ref = { id: "uploads/42", name: "report", mime: "text/plain", size: 12 };
    expect(attachmentsOf([{ ...ref, url: "signed" }])).toEqual([ref]);
    for (const id of ["../secret", "blob:a", "https://example.com", ""])
      expect(() => attachmentsOf([{ ...ref, id }])).toThrow();
    expect(() => attachmentsOf([{ ...ref, size: -1 }])).toThrow();
    expect(() => doc({ type: "image", version: 1, id: "data:image/png", alt: "x" })).toThrow();
  });
  it("rejects unknown versions, unexpected markup, invalid nesting, deep or oversized documents", () => {
    for (const input of [
      null,
      {},
      [],
      { ...fromText("ok"), version: 2 },
      { version: 1, state: { root: {} } },
    ])
      expect(() => validateDocument(input)).toThrow();
    for (const node of [
      { ...textNode("ok"), style: "color:red" },
      { ...textNode("ok"), version: 2 },
      element("heading", [], { tag: "script" }),
      element("link", [], { url: "javascript:x" }),
      element("listitem", [], { value: 1 }),
      { type: "unknown", version: 1 },
    ])
      expect(() => doc(node)).toThrow();
    expect(() => fromText("x".repeat(MAX_SOURCE + 1))).toThrow();
    expect(() => doc(...Array.from({ length: 10001 }, () => textNode("x")))).toThrow();
    expect(() => parseDocument("[".repeat(1000001))).toThrow();
    let deep = element("list", [], { tag: "ul", listType: "bullet", start: 1 });
    for (let i = 0; i < 10; i++)
      deep = element("list", [element("listitem", [deep], { value: 1 })], {
        tag: "ul",
        listType: "bullet",
        start: 1,
      });
    expect(() => fromBlocks([deep])).toThrow();
  });
  it("server renders supported content without arbitrary props and fails closed", () => {
    const value = doc({ ...textNode("<b>text</b>", 1), onClick: "attack" }, mention("secret"));
    const html = renderToStaticMarkup(
      <RichText value={value} renderMention={() => "Unavailable"} />,
    );
    expect(html).toContain("<strong>&lt;b&gt;text&lt;/b&gt;</strong>");
    expect(html).not.toMatch(/secret|Ana|attack/);
    expect(
      renderToStaticMarkup(<RichText value={{ version: 42 } as unknown as EditorDocument} />),
    ).toBe("Content unavailable");
  });
});
describe("legacy HTML", () => {
  it.each([
    "javascript:alert(1)",
    " java\tscript:alert(1)",
    "data:text/html;base64,PHNj",
    "vbscript:x",
    "//evil.test",
    "/\\evil.test",
    "evil.test",
    "/x\u200by",
  ])("refuses %s", (url) => expect(safeHref(url)).toBeNull());
  it("normalizes links and respects host policy", () => {
    expect(safeHref("HTTPS://Example.COM")).toBe("https://example.com/");
    expect(safeHref("/next", { relative: false })).toBeNull();
    expect(safeHref("http://test.com", { protocols: ["https:"] })).toBeNull();
    expect(safeHref("mailto:a@example.com")).toBe("mailto:a@example.com");
  });
  it("drops unsafe subtrees, event handlers and encoded unsafe URLs", () => {
    for (const name of ["script", "style", "iframe", "svg", "math", "template", "noscript"]) {
      const value = importHtml(
        '<p class="x" onclick="evil"><a href="&#106;avascript&colon;x">ok</a></p><' +
          name +
          ">bad</" +
          name +
          ">",
      );
      expect(exportHtml(value)).toBe("<p>ok</p>");
    }
  });
  it("retains supported HTML through canonical conversion", () => {
    const html =
      '<h2 dir="ltr">Title</h2><p><b>bold</b> <i>words</i> <u>u</u> <s>s</s> <code>c</code><br></p><ul><li>one</li><li>two</li></ul><blockquote>q</blockquote>';
    const result = exportHtml(importHtml(html));
    expect(result).toContain("<strong>bold</strong> <em>words</em>");
    expect(exportHtml(importHtml(result))).toBe(result);
    expect(inspectDocument(importHtml(html)).text).toContain("one\ntwo");
  });
  it("only loads approved assets and escapes attribute text", () => {
    const value = importHtml(
      '<p><img src="https://tracker.test"><img src="' +
        image +
        '" alt="&quot;&gt;&lt;script&gt;"></p>',
    );
    expect(inspectDocument(value)).toMatchObject({ assetIds: [image], empty: false });
    expect(exportHtml(value)).toContain("&quot;&gt;&lt;script&gt;");
    expect(exportHtml(value)).not.toContain("tracker");
    expect(exportHtml(value, { resolveImage: () => null })).not.toContain(image);
  });
  it("bounds inputs and retains nested text", () => {
    expect(() => importHtml("x".repeat(MAX_SOURCE + 1))).toThrow();
    expect(
      inspectDocument(importHtml("<x>".repeat(2000) + "deep" + "</x>".repeat(2000))).text,
    ).toBe("deep");
  });
});
describe("Markdown", () => {
  it.each([
    "# Title",
    "**bold**",
    "[site](/path)",
    "- [x] test",
    "- first\n- second",
    "---",
    "~~~js\ncode\n~~~",
    "![plot](asset:plot/123)",
  ])("converts %s", (input) => {
    const value = importMarkdown(input);
    const output = exportMarkdown(value);
    expect(output.trim()).not.toBe("");
    expect(inspectDocument(importMarkdown(output))).toEqual(inspectDocument(value));
  });
  it("refuses dangerous markdown link targets", () =>
    expect(() => importMarkdown("[x](javascript:alert)")).toThrow());
});
