"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useWallet } from "@/components/WalletProvider";
import ScopeWindow from "@/components/ScopeWindow";
import NoteRow from "@/components/NoteRow";
import {
  loadOwnerData,
  OwnerData,
  demoMasterKey,
  demoOwner,
} from "@/lib/privacy";
import { buildScopeLink, encodeLink, decodeLink, ScopeLink } from "@/lib/scope";
import { mintScopeOnChain } from "@/lib/disclosureLog";
import { fromHex } from "@/lib/codec";
import { CONFIG } from "@/lib/constants";

function tsToDate(ts: number): string {
  if (!ts) return "";
  return new Date(ts * 1000).toISOString().slice(0, 10);
}
function dateToTs(s: string, end = false): number {
  if (!s) return 0;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, end ? 23 : 0, end ? 59 : 59, end ? 59 : 0));
  return Math.floor(dt.getTime() / 1000);
}
function pad32(hex: string): Uint8Array {
  const raw = fromHex(hex);
  const out = new Uint8Array(32);
  out.set(raw.slice(0, 32), Math.max(0, 32 - raw.length));
  return out;
}

function StatusPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={`pill ${ok ? "shield" : ""}`} style={{ opacity: ok ? 1 : 0.55 }}>
      <span className="dot" style={{ background: ok ? "var(--shield)" : "var(--text-faint)" }} />
      {ok ? "" : "no "}
      {label}
    </span>
  );
}

export default function OwnerPage() {
  const { wallet, connect, connecting, error: walletError } = useWallet();
  const router = useRouter();
  const [data, setData] = useState<OwnerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [viewingKeyHex, setViewingKeyHex] = useState("");

  const [startTs, setStartTs] = useState(0);
  const [endTs, setEndTs] = useState(0);
  const [link, setLink] = useState<string | null>(null);
  const [payloadHash, setPayloadHash] = useState<string | null>(null);
  const [mintTx, setMintTx] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const live = !CONFIG.demo;

  const bounds = useMemo(() => {
    if (!data || data.records.length === 0) {
      const now = Math.floor(Date.now() / 1000);
      return { min: now - 86400 * 120, max: now };
    }
    const ts = data.records.map((r) => r.timestamp);
    return { min: Math.min(...ts), max: Math.max(...ts) };
  }, [data]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    loadOwnerData({ wallet: wallet ?? undefined, viewingKey: viewingKeyHex ? pad32(viewingKeyHex) : undefined })
      .then((d) => {
        if (!alive) return;
        setData(d);
        // default to a 30-day window inside the data range
        const span = d.records.length ? d.records : null;
        const min = span ? Math.min(...span.map((r) => r.timestamp)) : bounds.min;
        const max = span ? Math.max(...span.map((r) => r.timestamp)) : bounds.max;
        setStartTs(min);
        setEndTs(Math.min(max, min + 86400 * 30));
      })
      .catch((e) => alive && setErr(e?.message ?? String(e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [wallet, viewingKeyHex]);

  function masterKey(): Uint8Array {
    return viewingKeyHex ? pad32(viewingKeyHex) : demoMasterKey();
  }

  async function mint() {
    if (!data) return;
    setErr(null);
    setBusy(true);
    try {
      const inWindow = data.records.filter((r) => r.timestamp >= startTs && r.timestamp <= endTs);
      if (inWindow.length === 0) {
        setErr("No records fall inside this window — widen the range.");
        return;
      }
      const lk: ScopeLink = buildScopeLink({
        masterKey: masterKey(),
        owner: wallet?.address ?? demoOwner(),
        start: startTs,
        end: endTs,
        records: inWindow,
      });
      setLink(encodeLink(lk));
      setPayloadHash(lk.payloadHash);
      setMintTx(null);
      // The master key was used only to derive the scoped sub-key; drop it from
      // memory immediately so it can't linger in client state.
      setViewingKeyHex("");
    } catch (e: any) {
      setErr(e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  async function recordOnChain() {
    if (!link) return;
    if (!wallet) {
      setErr("Connect your wallet to record the disclosure on-chain.");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const lk = decodeLink(link);
      const tx = await mintScopeOnChain(wallet, lk);
      setMintTx(tx);
    } catch (e: any) {
      setErr(e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  const sourceLabel = live
    ? data?.source === "live"
      ? "live · mainnet"
      : loading
        ? "connecting…"
        : "live"
    : "demo data";
  const sourcePillClass = live ? "disclose" : "shield";

  const inWindow = data?.records.filter((r) => r.timestamp >= startTs && r.timestamp <= endTs) ?? [];

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
        <h1 style={{ margin: 0 }}>Owner console</h1>
        <span className={`pill ${sourcePillClass}`}>
          <span className="dot" />
          {sourceLabel}
        </span>
      </div>
      <p className="lead">
        Your balance is shielded. Choose a window and mint a scoped key — the auditor who receives the
        link will see only what falls inside it.
      </p>

      <div className="row" style={{ marginTop: 14, gap: 8 }}>
        <StatusPill ok={Boolean(CONFIG.rpcUrl)} label="RPC" />
        <StatusPill ok={Boolean(CONFIG.poolAddress)} label="Pool" />
        <StatusPill ok={Boolean(CONFIG.discoveryUrl)} label="Discovery" />
        <StatusPill ok={Boolean(wallet)} label={wallet?.strk20Capable ? "Wallet API" : "Wallet"} />
        <StatusPill ok={Boolean(CONFIG.logContract)} label="On-chain log" />
      </div>

      {data?.note && <div className="callout">{data.note}</div>}

      {err && <div className="callout danger">{err}</div>}

      {live && (
        <section className="glass shield" style={{ marginTop: 18 }}>
          <h3>Wallet &amp; viewing key</h3>
          {wallet ? (
            <p className="muted" style={{ marginTop: 0 }}>
              Connected as <span className="mono">{wallet.address.slice(0, 10)}…</span>
              {wallet.strk20Capable && " · STRK20 Wallet API detected"}
            </p>
          ) : (
            <div style={{ marginTop: 0 }}>
              <button className="primary" onClick={connect} disabled={connecting}>
                {connecting ? "Connecting…" : "Connect wallet"}
              </button>
              {walletError && (
                <p className="callout danger" style={{ marginTop: 10 }}>
                  {walletError}
                </p>
              )}
              <p className="muted" style={{ marginTop: 8 }}>
                Connect your Starknet wallet (Ready / Argent X / Braavos) to begin.
              </p>
            </div>
          )}
          <div style={{ marginTop: 12 }}>
            <label className="field">Viewing key (your STRK20 private viewing key)</label>
            <input
              type="password"
              autoComplete="off"
              placeholder="0x… (hex; cleared after minting)"
              value={viewingKeyHex}
              onChange={(e) => setViewingKeyHex(e.target.value.trim())}
            />
            <p className="faint" style={{ fontSize: 12, marginTop: 6 }}>
              Held in memory only, never written to disk or sent anywhere. Used briefly to decrypt your
              history and derive the scoped sub-key, then discarded the moment the scope is minted.
              {wallet?.strk20Capable && " Your Ready wallet can also keep this entirely internal via the Wallet API."}
            </p>
          </div>
        </section>
      )}

      {loading && <p className="muted" style={{ marginTop: 12 }}>Reading shielded balance…</p>}

      {data && (
        <>
          <section className="glass shield" style={{ marginTop: 18 }}>
            <h3>Shielded balance</h3>
            <div className="balance">
              <span className="num">{data.balance}</span>
              <span className="sym mono">{data.symbol}</span>
              <span className="pill shield">
                <span className="dot" /> private
              </span>
            </div>
          </section>

          <section className="glass disclose" style={{ marginTop: 18 }}>
            <h3>Cut the window</h3>
            <ScopeWindow minTs={bounds.min} maxTs={bounds.max} startTs={startTs} endTs={endTs}>
              {data.records.map((r, i) => (
                <NoteRow key={i} rec={r} blurred={r.timestamp < startTs || r.timestamp > endTs} />
              ))}
            </ScopeWindow>
            <div className="scope-controls">
              <div>
                <label className="field">Window start</label>
                <input
                  type="date"
                  min={tsToDate(bounds.min)}
                  max={tsToDate(bounds.max)}
                  value={tsToDate(startTs)}
                  onChange={(e) => setStartTs(dateToTs(e.target.value, false))}
                />
              </div>
              <div className="arrow mono">→</div>
              <div>
                <label className="field">Window end</label>
                <input
                  type="date"
                  min={tsToDate(bounds.min)}
                  max={tsToDate(bounds.max)}
                  value={tsToDate(endTs)}
                  onChange={(e) => setEndTs(dateToTs(e.target.value, true))}
                />
              </div>
            </div>
            <div className="row" style={{ marginTop: 16 }}>
              <button className="warm" onClick={mint} disabled={busy}>
                {busy ? "Minting…" : "Mint scope"}
              </button>
              <span className="muted" style={{ fontSize: 13 }}>
                {inWindow.length} record{inWindow.length === 1 ? "" : "s"} inside the window
              </span>
            </div>
          </section>

          {link && (
            <section className="glass" style={{ marginTop: 18 }}>
              <h3>Scoped link</h3>
              <p className="muted" style={{ marginTop: 0 }}>
                Share this with the auditor. It carries a sub-key that can only decrypt the {inWindow.length}{" "}
                record(s) inside your window.
              </p>
              <textarea readOnly value={link} />
              <div className="row" style={{ marginTop: 10, alignItems: "flex-start" }}>
                <button className="ghost" onClick={() => navigator.clipboard.writeText(link)}>
                  Copy link
                </button>
                <button className="primary" onClick={() => router.push(`/audit/${encodeURIComponent(link)}`)}>
                  Open in auditor view →
                </button>
                {CONFIG.logContract ? (
                  <button className="primary" onClick={recordOnChain} disabled={busy}>
                    Record disclosure on-chain
                  </button>
                ) : (
                  <span className="pill">on-chain log not configured</span>
                )}
              </div>
              {payloadHash && (
                <p className="faint mono" style={{ fontSize: 12, marginTop: 10, wordBreak: "break-all" }}>
                  payload hash (recorded on-chain): {payloadHash}
                </p>
              )}
              {mintTx && (
                <div className="callout shield" style={{ marginTop: 10 }}>
                  Recorded. Tx: <span className="mono">{mintTx}</span>
                </div>
              )}
            </section>
          )}
        </>
      )}

      {!data && !loading && live && !err && (
        <div className="callout">
          Connect your wallet and enter your viewing key to load your live shielded history. No demo data
          is shown in live mode.
        </div>
      )}
    </>
  );
}
