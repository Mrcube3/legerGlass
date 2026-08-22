"use client";

import type { ScopeRecord } from "@/lib/scope";

function fmt(ts: number): string {
  return new Date(ts * 1000).toLocaleDateString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function NoteRow({ rec, blurred }: { rec: ScopeRecord; blurred?: boolean }) {
  return (
    <div className={`note${blurred ? " blurred" : ""}`}>
      <span className="when">{fmt(rec.timestamp)}</span>
      <span className="what">
        <span className={`side ${rec.side === "in" ? "in" : "out"}`}>
          {rec.side === "in" ? "IN" : "OUT"}
        </span>{" "}
        {rec.note}
        <br />
        <span className="faint mono" style={{ fontSize: 12 }}>
          {rec.counterparty} · {rec.token}
        </span>
      </span>
      <span className="amt">
        {rec.side === "in" ? "+" : "−"}
        {rec.amount}
      </span>
    </div>
  );
}
