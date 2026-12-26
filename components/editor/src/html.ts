import { Parser } from "htmlparser2";
import {
  element,
  fromBlocks,
  MAX_SOURCE,
  MAX_DEPTH,
  safeHref,
  storedImage,
  textNode,
  validAsset,
  type NodeData,
  type Asset,
  type EditorDocument,
  type LinkPolicy,
} from "./model";
import { tree, marks, type Tree, type Presentation } from "./tree";

const drop = new Set(
  "script style template noscript iframe object embed svg math textarea title select head noembed noframes xmp".split(
    " ",
  ),
);
const formats = new Map<string, number>([...marks, ["b", 1], ["i", 2], ["strike", 4], ["del", 4]]);
type Frame = { parent: NodeData; format: number; link: boolean; hidden: boolean };
export interface HtmlOptions {
  links?: LinkPolicy;
  importImage?: (src: string, alt: string) => Asset | null;
}
export function importHtml(html: string, options: HtmlOptions = {}) {
  if (html.length > MAX_SOURCE) throw Error("HTML too long");
  const root = element("root", []);
  const stack: Frame[] = [{ parent: root, format: 0, hidden: false, link: false }];
  function append(parent: NodeData, node: NodeData) {
    if (parent === root) {
      let last = parent.children!.at(-1);
      if (last?.type !== "paragraph" || !last.implicit) {
        last = element("paragraph", [], { implicit: true });
        parent.children!.push(last);
      }
      parent = last;
    }
    parent.children!.push(node);
  }
  const parser = new Parser(
    {
      onopentag(name, attrs) {
        const prev = stack.at(-1)!;
        const frame = { ...prev, hidden: prev.hidden || drop.has(name) };
        stack.push(frame);
        if (frame.hidden) return;
        if (stack.length > MAX_DEPTH + 1) return;
        const { parent } = prev;
        const mark = formats.get(name);
        if (mark) {
          frame.format |= mark;
          return;
        }
        if (name === "br") {
          append(parent, { type: "linebreak", version: 1 });
          return;
        }
        if (name === "img") {
          const src = attrs.src ?? "",
            alt = (attrs.alt ?? "").slice(0, 500);
          const asset = options.importImage
            ? options.importImage(src, alt)
            : storedImage(src)
              ? { id: src, alt }
              : null;
          if (asset && validAsset(asset)) append(parent, { ...asset, type: "image", version: 1 });
          else if (alt) append(parent, textNode(alt, frame.format));
          return;
        }
        if (name === "a" && !prev.link) {
          const url = safeHref(attrs.href, options.links);
          if (url) {
            frame.parent = element("link", [], { url, target: null, rel: null, title: null });
            frame.link = true;
            append(parent, frame.parent);
          }
          return;
        }
        if (name === "li" && parent.type === "list") {
          frame.parent = element("listitem", [], {
            value: Number(parent.start) + parent.children!.length,
          });
          parent.children!.push(frame.parent);
          return;
        }
        if ((name === "ul" || name === "ol") && (parent === root || parent.type === "listitem")) {
          const start = Number(attrs.start);
          frame.parent = element("list", [], {
            listType: name === "ul" ? "bullet" : "number",
            tag: name,
            start: Number.isSafeInteger(start) ? start : 1,
          });
          parent.children!.push(frame.parent);
          return;
        }
        if (parent !== root) return;
        if (name === "hr") {
          root.children!.push({ type: "horizontalrule", version: 1 });
          return;
        }
        if (/^h[1-6]$/.test(name)) frame.parent = element("heading", [], { tag: name });
        else if (name === "p" || name === "div" || name === "blockquote" || name === "pre")
          frame.parent = element(
            name === "pre" ? "code" : name === "blockquote" ? "quote" : "paragraph",
            [],
          );
        if (frame.parent !== root) root.children!.push(frame.parent);
      },
      ontext(text) {
        const { parent, format, hidden } = stack.at(-1)!;
        if (hidden || (!text.trim() && (parent === root || parent.type === "list"))) return;
        append(parent, textNode(text, format));
      },
      onclosetag() {
        if (stack.length > 1) stack.pop();
      },
    },
    { decodeEntities: true },
  );
  parser.end(html);
  for (const n of root.children!) delete n.implicit;
  return fromBlocks(root.children!);
}
function escape(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
function serialize(n: Tree): string {
  if (typeof n === "string") return escape(n);
  if (n.tag === "img" && n.attrs?.src?.startsWith("blob:")) return escape(n.attrs.alt ?? "");
  const content = n.children.map(serialize).join("");
  if (n.tag === "span") return content;
  const attrs = Object.entries(n.attrs ?? {})
    .map(([k, v]) => " " + k + '="' + escape(v) + '"')
    .join("");
  const start = "<" + n.tag + attrs + ">";
  return ["img", "br", "hr"].includes(n.tag) ? start : start + content + "</" + n.tag + ">";
}
export function exportHtml(doc: EditorDocument, options?: Presentation) {
  return tree(doc, options).map(serialize).join("");
}
