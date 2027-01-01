import type { ReactNode } from "react";
import type { HighlightSpan } from "../contracts/search";

export interface HighlightedTextProps {
  text: string;
  spans?: readonly HighlightSpan[];
  className?: string;
  markClassName?: string;
}

function mergeHighlightSpans(
  spans: readonly HighlightSpan[],
  textLength: number
): HighlightSpan[] {
  if (textLength <= 0 || spans.length === 0) return [];

  const valid: HighlightSpan[] = [];
  for (const [rawStart, rawEnd] of spans) {
    if (!Number.isFinite(rawStart) || !Number.isFinite(rawEnd)) continue;
    const start = Math.max(0, Math.min(textLength, Math.floor(rawStart)));
    const end = Math.max(0, Math.min(textLength, Math.floor(rawEnd)));
    if (end > start) {
      valid.push([start, end]);
    }
  }

  if (valid.length === 0) return [];

  valid.sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));

  const merged: HighlightSpan[] = [valid[0]];
  for (let i = 1; i < valid.length; i += 1) {
    const [nextStart, nextEnd] = valid[i];
    const last = merged[merged.length - 1];
    if (nextStart <= last[1]) {
      last[1] = Math.max(last[1], nextEnd);
    } else {
      merged.push([nextStart, nextEnd]);
    }
  }
  return merged;
}

export function HighlightedText({
  text,
  spans,
  className,
  markClassName = "search-mark",
}: HighlightedTextProps) {
  const merged = spans ? mergeHighlightSpans(spans, text.length) : [];

  if (merged.length === 0) {
    return <span className={className}>{text}</span>;
  }

  const nodes: ReactNode[] = [];
  let cursor = 0;

  for (const [start, end] of merged) {
    if (start > cursor) {
      nodes.push(text.slice(cursor, start));
    }
    nodes.push(
      <mark key={`${start}-${end}`} className={markClassName}>
        {text.slice(start, end)}
      </mark>
    );
    cursor = end;
  }

  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }

  return <span className={className}>{nodes}</span>;
}
