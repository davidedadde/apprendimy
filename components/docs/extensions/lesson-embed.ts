import { Node, mergeAttributes } from "@tiptap/core";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    lessonEmbed: {
      setLessonEmbed: (attrs: {
        lessonId: string;
        title?: string;
        seconds?: number | null;
      }) => ReturnType;
    };
  }
}

export const LessonEmbed = Node.create({
  name: "lessonEmbed",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      lessonId: { default: null },
      title: { default: "Lezione" },
      seconds: { default: null },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="lesson-embed"]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const lessonId = String(node.attrs.lessonId || "");
    const title = String(node.attrs.title || "Lezione");
    const seconds =
      typeof node.attrs.seconds === "number" ? node.attrs.seconds : null;
    const href = seconds != null
      ? `/watch/${lessonId}?t=${Math.floor(seconds)}`
      : `/watch/${lessonId}`;
    const label =
      seconds != null
        ? `${title} · ${formatTs(seconds)}`
        : title;
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "lesson-embed",
        "data-lesson-id": lessonId,
        "data-seconds": seconds ?? "",
        class: "docs-lesson-embed",
      }),
      [
        "a",
        { href, class: "docs-lesson-embed-link", contenteditable: "false" },
        label,
      ],
    ];
  },
  addCommands() {
    return {
      setLessonEmbed:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            attrs: {
              lessonId: attrs.lessonId,
              title: attrs.title || "Lezione",
              seconds: attrs.seconds ?? null,
            },
          }),
    };
  },
});

function formatTs(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}
