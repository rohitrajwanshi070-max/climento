import type { ReactNode } from "react";

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={index} className="rounded bg-midnight/5 px-1.5 py-0.5 text-[0.9em]">{part.slice(1, -1)}</code>;
    return part;
  });
}

/** A deliberately small, safe Markdown renderer: no raw HTML or executable URLs are accepted. */
export function CmsMarkdown({ source }: { source: string }) {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];
  let ordered = false;
  const flushParagraph = () => {
    if (!paragraph.length) return;
    blocks.push(<p key={`p-${blocks.length}`} className="leading-8 text-slate-700">{inline(paragraph.join(" "))}</p>);
    paragraph = [];
  };
  const flushList = () => {
    if (!list.length) return;
    const Tag = ordered ? "ol" : "ul";
    blocks.push(<Tag key={`l-${blocks.length}`} className={ordered ? "list-decimal space-y-2 pl-6 leading-7 text-slate-700" : "list-disc space-y-2 pl-6 leading-7 text-slate-700"}>{list.map((item, index) => <li key={index}>{inline(item)}</li>)}</Tag>);
    list = [];
  };
  for (const line of lines) {
    const trimmed = line.trim();
    const unordered = /^[-*]\s+/.test(trimmed);
    const numbered = /^\d+[.)]\s+/.test(trimmed);
    if (!trimmed) { flushParagraph(); flushList(); continue; }
    if (unordered || numbered) {
      flushParagraph();
      const nextOrdered = numbered;
      if (list.length && ordered !== nextOrdered) flushList();
      ordered = nextOrdered;
      list.push(trimmed.replace(unordered ? /^[-*]\s+/ : /^\d+[.)]\s+/, ""));
      continue;
    }
    flushList();
    const heading = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (heading) {
      flushParagraph();
      const level = heading[1]?.length ?? 1;
      const content = inline(heading[2] ?? "");
      blocks.push(level === 1
        ? <h2 key={`h-${blocks.length}`} className="font-display text-2xl font-extrabold text-midnight">{content}</h2>
        : level === 2
          ? <h3 key={`h-${blocks.length}`} className="font-display text-xl font-bold text-midnight">{content}</h3>
          : <h4 key={`h-${blocks.length}`} className="font-display text-lg font-bold text-midnight">{content}</h4>);
      continue;
    }
    paragraph.push(trimmed);
  }
  flushParagraph();
  flushList();
  return <div className="space-y-5">{blocks}</div>;
}
