"use client";

import { useEffect, useState } from "react";
import { getDisclosureLog, LogEntry, voyagerTx, voyagerAddr } from "@/lib/disclosureLog";
import { shortAddr } from "@/lib/wallet";

function fmt(ts: number): string {
  if (!ts) return "—";
  return new Date(ts * 1000).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function LogPage() {
  const [entries, setEntries] = useState<LogEntry[] | null>(null);
  const [source, setSource] = useState<"live" | "demo">("demo");

  useEffect(() => {
    getDisclosureLog()
      .then((r) => {
        setEntries(r.entries);
        setSource(r.source);
      })
      .catch(() => setEntries([]));
  }, []);

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
        <h1 style={{ margin: 0 }}>Disclosure log</h1>
        <span className={`pill ${source === "live" ? "disclose" : "shield"}`}>
          <span className="dot" /> {source === "live" ? "on-chain" : "demo"}
        </span>
      </div>
      <p className="lead">
        A public record of <i>who authorized what disclosure, when</i>. Each entry records only
        metadata — owner, scope window, timestamp, and a hash of the encrypted payload. No transaction
        content is ever written on-chain.
      </p>

      <section className="glass" style={{ marginTop: 18 }}>
        <div className="logrow loghead">
          <span>Owner</span>
          <span>Payload hash</span>
          <span>Window</span>
          <span>Authorized</span>
        </div>
        {entries === null && <p className="muted" style={{ padding: 12 }}>Loading…</p>}
        {entries && entries.length === 0 && (
          <p className="muted" style={{ padding: 12 }}>No disclosures recorded yet.</p>
        )}
        {entries?.map((e, i) => (
          <div className="logrow" key={i}>
            <span className="mono">
              <a href={voyagerAddr(e.owner)} target="_blank" rel="noreferrer">
                {shortAddr(e.owner)}
              </a>
            </span>
            <span className="mono" title={e.payloadHash}>
              {e.payloadHash.slice(0, 14)}…
            </span>
            <span className="mono">
              {fmt(e.scopeStart)} → {fmt(e.scopeEnd)}
            </span>
            <span className="mono">
              {fmt(e.timestamp)}
              {e.txHash && (
                <>
                  {" · "}
                  <a href={voyagerTx(e.txHash)} target="_blank" rel="noreferrer">
                    tx
                  </a>
                </>
              )}
            </span>
          </div>
        ))}
      </section>
    </>
  );
}
