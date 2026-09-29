import { Node, mergeAttributes } from "@tiptap/core";

export type StudyCalloutKind =
  | "definition"
  | "warning"
  | "example"
  | "question";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    studyCallout: {
      setStudyCallout: (kind?: StudyCalloutKind) => ReturnType;
    };
  }
}

export const StudyCallout = Node.create({
  name: "studyCallout",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes() {
    return {
      kind: {
        default: "definition" as StudyCalloutKind,
        parseHTML: (el) =>
          (el.getAttribute("data-kind") as StudyCalloutKind) || "definition",
        renderHTML: (attrs) => ({ "data-kind": attrs.kind }),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'aside[data-type="study-callout"]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const kind = (node.attrs.kind as StudyCalloutKind) || "definition";
    return [
      "aside",
      mergeAttributes(HTMLAttributes, {
        "data-type": "study-callout",
        "data-kind": kind,
        class: `docs-callout docs-callout-${kind}`,
      }),
      0,
    ];
  },
  addCommands() {
    return {
      setStudyCallout:
        (kind: StudyCalloutKind = "definition") =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            attrs: { kind },
            content: [{ type: "paragraph" }],
          }),
    };
  },
});
