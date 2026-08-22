"use client";

import { ReactNode } from "react";

function fmt(ts: number): string {
  if (!ts) return "—";
  return new Date(ts * 1000).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}
function pct(ts: number, min: number, max: number): number {
  if (max <= min) return 0;
  return Math.max(0, Math.min(100, ((ts - min) / (max - min)) * 100));
}

// The signature element: a frosted pane with a clear "window" between the
// selected start and end. Content under the frost bars is blurred; content in
// the gap is sharp. This is scoped disclosure made visible.
export default function ScopeWindow({
  minTs,
  maxTs,
  startTs,
  endTs,
  children,
}: {
  minTs: number;
  maxTs: number;
  startTs: number;
  endTs: number;
  children?: ReactNode;
}) {
  const left = pct(startTs, minTs, maxTs);
  const right = 100 - pct(endTs, minTs, maxTs);
  return (
    <div className="scope" role="img" aria-label={`Scope window from ${fmt(startTs)} to ${fmt(endTs)}`}>
      <div className="frost-bar" style={{ left: 0, right: `${100 - left}%` }} />
      <div className="frost-bar" style={{ left: `${right}%`, right: 0 }} />
      <div className="clear" style={{ left: `${left}%`, right: `${right}%` }}>
        <span className="tag">
          {fmt(startTs)} → {fmt(endTs)}
        </span>
      </div>
      <div className="content">{children}</div>
      <div className="axis">
        <span>{fmt(minTs)}</span>
        <span>FROSTED · out of scope</span>
        <span>{fmt(maxTs)}</span>
      </div>
    </div>
  );
}
