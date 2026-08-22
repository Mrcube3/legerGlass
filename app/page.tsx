"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useWallet } from "@/components/WalletProvider";
import { buildScopeLink, encodeLink } from "@/lib/scope";
import { demoMasterKey, demoOwner } from "@/lib/privacy";
import { DEMO_RECORDS } from "@/lib/demo";

export default function Home() {
  const { wallet } = useWallet();

  // A ready-made scoped link so anyone can jump straight into a working auditor
  // view from the landing page — no wallet needed. Covers the middle of the demo
  // history; records outside this window are simply not in the payload.
  const sampleLink = useMemo(() => {
    const ts = DEMO_RECORDS.map((r) => r.timestamp);
    const start = Math.min(...ts);
    const end = Math.max(...ts);
    const midStart = start + Math.floor((end - start) * 0.35);
    const midEnd = start + Math.floor((end - start) * 0.75);
    const inWindow = DEMO_RECORDS.filter((r) => r.timestamp >= midStart && r.timestamp <= midEnd);
    const lk = buildScopeLink({
      masterKey: demoMasterKey(),
      owner: demoOwner(),
      start: midStart,
      end: midEnd,
      records: inWindow,
    });
    return encodeLink(lk);
  }, []);

  return (
    <>
      <section className="glass shield fadeup">
        <h1>
          Share a <span style={{ color: "var(--disclose)" }}>window</span> into your history.
        </h1>
        <p className="lead">
          STRK20 gives your tokens a shielded balance on Starknet — private by default. Ledger Glass
          lets you prove exactly what an auditor needs to see, and nothing more: a viewing key scoped
          to a date range you choose. Outside that window stays frosted.
        </p>
        <div className="row" style={{ marginTop: 18 }}>
          <Link href="/owner" className="btn primary">
            {wallet ? "Open owner console" : "Connect wallet"}
          </Link>
          <Link href={`/audit/${encodeURIComponent(sampleLink)}`} className="btn warm">
            Open a sample audit →
          </Link>
          <Link href="/log" className="btn ghost">
            View disclosure log
          </Link>
        </div>
      </section>

      <div className="grid2" style={{ marginTop: 18 }}>
        <section className="glass">
          <h3>What you control</h3>
          <p className="muted">
            You mint the key. You pick the start and end. The auditor who holds the link can only ever
            decrypt the records inside that window — there is no “full key” fallback. Revoke by simply
            not minting again; the scope closes on its own when the window ends.
          </p>
        </section>
        <section className="glass disclose">
          <h3>Why scoped, not full</h3>
          <p className="muted">
            A full viewing key is all-or-nothing: hand it over and the auditor sees your entire
            history. A scoped key is calibrated to the request — a tax quarter, a grant period, a
            single counterparty window — and reveals only that. Compliance without surrender.
          </p>
        </section>
      </div>

      <section className="glass" style={{ marginTop: 18 }}>
        <h3>How it works</h3>
        <ol className="muted" style={{ lineHeight: 1.9, paddingLeft: 18 }}>
          <li>
            <b>Connect</b> your Starknet wallet and read your shielded STRK20 balance.
          </li>
          <li>
            <b>Pick a window</b> on the frosted pane — the glass clears over exactly the range you
            choose.
          </li>
          <li>
            <b>Mint the scope</b>: we derive a sub-key from your viewing key for just that window and
            re-encrypt only those records to it.
          </li>
          <li>
            <b>Share the link</b>. The auditor opens it and sees only the authorized window. A public
            log records that you authorized this disclosure — without revealing any content.
          </li>
        </ol>
        <p className="faint" style={{ fontSize: 13, marginTop: 8 }}>
          Ledger Glass never holds your master viewing key. It is used in your browser only to build
          the scoped link, then discarded.
        </p>
      </section>
    </>
  );
}
