"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import ScopeWindow from "@/components/ScopeWindow";
import NoteRow from "@/components/NoteRow";
import { decodeLink, openScope, scopeStatus, ScopeLink, ScopeRecord } from "@/lib/scope";

function fmtDate(ts: number): string {
  return new Date(ts * 1000).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

type State =
  | { kind: "idle" }
  | { kind: "ok"; link: ScopeLink; records: ScopeRecord[]; status: string }
  | { kind: "error"; message: string };

export default function AuditPage() {
  const params = useParams();
  const paramKey = typeof params.key === "string" ? params.key : undefined;
  // The owner/home pages navigate here with encodeURIComponent(link), so the
  // route param arrives percent-encoded (e.g. "lg1%3A…"). Decode it before use.
  const decodedKey = paramKey ? decodeURIComponent(paramKey) : "";
  const [code, setCode] = useState(decodedKey);
  const [state, setState] = useState<State>({ kind: "idle" });

  function process(raw: string) {
    if (!raw.trim()) {
      setState({ kind: "idle" });
      return;
    }
    try {
      const link = decodeLink(raw);
      const status = scopeStatus(link);
      if (status === "expired") {
        setState({
          kind: "error",
          message: `This key's window closed on ${fmtDate(link.scopeEnd)}. Ask the owner to mint a new scope for the period you need.`,
        });
        return;
      }
      if (status === "future") {
        setState({
          kind: "error",
          message: `This scope hasn't opened yet — it becomes readable on ${fmtDate(link.scopeStart)}.`,
        });
        return;
      }
      const records = openScope(link);
      setState({ kind: "ok", link, records, status });
    } catch (e: any) {
      setState({
        kind: "error",
        message:
          e?.message ?? "This link couldn't be opened. Ask the owner to resend a fresh scope link.",
      });
    }
  }

  useEffect(() => {
    if (decodedKey) process(decodedKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decodedKey]);

  return (
    <>
      <h1>Auditor view</h1>
      <p className="lead">
        Paste a Ledger Glass scope link to decrypt exactly what the owner authorized. Nothing outside
        the window can be reconstructed from this link — by design.
      </p>

      {state.kind === "idle" && (
        <section className="glass" style={{ marginTop: 18 }}>
          <label className="field">Scope link</label>
          <textarea
            value={code}
            placeholder="lg1:…"
            onChange={(e) => setCode(e.target.value)}
          />
          <button className="primary" style={{ marginTop: 10 }} onClick={() => process(code)}>
            Open scope
          </button>
        </section>
      )}

      {state.kind === "error" && (
        <section className="glass" style={{ marginTop: 18 }}>
          <div className="callout danger">{state.message}</div>
          <label className="field">Try another link</label>
          <textarea value={code} placeholder="lg1:…" onChange={(e) => setCode(e.target.value)} />
          <button className="primary" style={{ marginTop: 10 }} onClick={() => process(code)}>
            Open scope
          </button>
        </section>
      )}

      {state.kind === "ok" && (
        <>
          <div className="row" style={{ marginTop: 18, gap: 10, flexWrap: "wrap" }}>
            <span className="pill disclose">
              <span className="dot" /> authorized
            </span>
            <span className="pill">owner: {state.link.owner.slice(0, 10)}…</span>
            <span className="pill">window: {fmtDate(state.link.scopeStart)} → {fmtDate(state.link.scopeEnd)}</span>
            <span className="pill shield">payload integrity: verified</span>
          </div>

          <section className="glass" style={{ marginTop: 18 }}>
            <h3>
              Records in scope ({state.records.length})
            </h3>
            <ScopeWindow
              minTs={state.link.scopeStart}
              maxTs={state.link.scopeEnd}
              startTs={state.link.scopeStart}
              endTs={state.link.scopeEnd}
            >
              {state.records.map((r, i) => (
                <NoteRow key={i} rec={r} />
              ))}
            </ScopeWindow>
            <p className="faint" style={{ fontSize: 13, marginTop: 10 }}>
              Only records inside the authorized window are present in this link. There is no data
              outside it to reveal — scoped disclosure, not a filtered view of a full key.
            </p>
          </section>
        </>
      )}
    </>
  );
}
