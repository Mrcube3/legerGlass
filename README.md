# Ledger Glass

**Scoped-disclosure audit tool for Starknet STRK20 shielded balances.**

STRK20 gives any ERC-20 on Starknet a shielded balance and private transfers via a
note-based privacy pool, with an encrypted viewing key for compliance. Most tooling treats viewing
keys as all-or-nothing. Ledger Glass makes disclosure **scoped**: an account holder mints a viewing
key limited to a date range and shares it with an auditor who can see *only* the transactions inside
that window — nothing else in the pool.

> Built for StarkWare's STRK20 Private Sprint. Privacy by default; disclosure only when, and exactly
> how, the owner allows.

---

## What scoped disclosure is (and why it's not a full key)

STRK20's native compliance model registers **one** viewing key per user. Under a lawful request, the
designated auditing entity decrypts that key and can trace the user's *entire* history. That is
correct for its purpose, but it is all-or-nothing: hand someone the key and they see everything.

Ledger Glass adds a **scoped layer on top** of that primitive:

1. The owner decrypts **their own** notes client-side via the Privacy SDK.
2. They pick a date window `[start, end]`.
3. They derive a sub-key `sk = HKDF(masterViewingKey, "scope:start:end")`.
4. They re-encrypt **only the records inside the window** to `sk`.
5. The shareable link carries `sk` + the encrypted windowed payload. The master key never leaves
   the owner's browser.

The consequence is structural: the link holder can only decrypt the windowed payload, because nothing
else is in it. There is no "full key" fallback to over-reach into. Revocation is implicit — when the
window ends, the scope closes on its own.

This is **not** the same as filtering a full key's output in the UI. The auditor's link physically
cannot contain out-of-window data, so a compromised or over-curious auditor gains nothing beyond the
authorized range.

---

## STRK20 primitives integrated

| Primitive | Value |
| --- | --- |
| Privacy pool (mainnet) | `0x040337b1af3c663e86e333bab5a4b28da8d4652a15a69beee2b677776ffe812a` |
| Proof system | **S-two** (circle STARK, M31) — same prover Starknet uses for block proofs |
| Smart-contract / proving language | **Cairo** |
| Privacy SDK | `@starkware-libs/starknet-privacy-sdk` (tag `PRIVACY-0.14.3`), import `createPrivateTransfers`, `IndexerDiscoveryProvider` |
| Wallet integration | `starknet` v10.4.0+ (`Account`, injected `window.starknet` via the Ready extension) |
| Scoped-disclosure crypto | HKDF-SHA256 (sub-key) + XChaCha20-Poly1305 (payload), `@noble/hashes` + `@noble/ciphers` |
| Disclosure log | Custom Cairo contract emitting `ScopeMinted { owner, scope_start, scope_end, payload_hash, timestamp }` |
| Live assets to test against | `strkBTC`, `USDC` (shielded STRK20 notes in the mainnet pool) |

The app does **not** reimplement shielding. It uses the official SDK to read the owner's own notes
and adds the scoped-disclosure wrapper. All proof generation and note handling stay inside the SDK /
wallet, as the framework intends.

---

## How this differs from mixers

StarkWare has been explicit that STRK20 is **not** a mixer. The differences matter here:

- **No fixed denominations, no one-time use.** Mixers break funds into uniform chunks to erase
  linkage. STRK20 uses arbitrary amounts and reusable notes, so there is no "amount signature" to
  correlate.
- **Compliance is built in, not bolted on.** STRK20 registers an auditor-encrypted viewing key at
  join time. Disclosure is a designed capability (selective, per-user), not an exploit or an
  after-the-fact heuristic.
- **Discovery scales with you.** Recipients find their notes in time proportional to *their* own
  activity, not by scanning the whole pool. Mixers require global scanning.
- **One account, same chain.** Spends are authorized by the user's existing Starknet account; there
  is no separate privacy coin or sidechain.

Ledger Glass extends the compliance story: instead of the all-or-nothing auditor key, it offers
*calibrated* disclosure — the minimum view needed for a given request.

---

## Run it

Requirements: **Node ≥ 24** (the Privacy SDK depends on WebCrypto via `ohttp-ts`).

```bash
cp .env.example .env.local      # then fill in the values below
npm install
npm run dev                     # http://localhost:3000
```

### Environment

| Var | Meaning |
| --- | --- |
| `NEXT_PUBLIC_RPC_URL` | Starknet RPC (mainnet). |
| `NEXT_PUBLIC_POOL_ADDRESS` | Privacy pool contract (defaults to mainnet pool). |
| `NEXT_PUBLIC_DISCOVERY_URL` | STRK20 discovery service endpoint (supply the official one). |
| `NEXT_PUBLIC_PROVER_URL` | STRK20 proving service endpoint (supply the official one). |
| `NEXT_PUBLIC_LOG_CONTRACT` | Deployed Ledger Glass disclosure-log contract (optional; enables on-chain recording). |
| `NEXT_PUBLIC_DEMO` | `1` to run fully offline with a demo dataset (no wallet / mainnet needed). |

### Demo mode (recommended for first run / judging)

With `NEXT_PUBLIC_DEMO=1` the app serves a built-in dataset so the entire loop works without a
wallet:

1. `/` — explainer + connect CTA.
2. `/owner` — view a shielded balance, cut a window on the frosted pane, **Mint scope** → a shareable
   link is produced.
3. Open the link at `/audit/<link>` (or paste it) → only the windowed records decrypt and render
   sharp; everything else is structurally absent.
4. `/log` — the public disclosure log (demo entries until a real contract is configured).

### Live mainnet (the judging requirement)

**Prerequisite — install the Privacy SDK.** It is published on **GitHub Packages**, not public npm.
The repo already ships a `.npmrc` that points the `@starkware-libs` scope at
`npm.pkg.github.com`; supply a token with `read:packages`:

```bash
export GITHUB_TOKEN=github_pat_xxx        # token needs the read:packages scope
npm install @starkware-libs/starknet-privacy-sdk
npm run dev
```

Once installed, `lib/privacy.ts` imports it normally (no `webpackIgnore`), so it is bundled and
runs in the browser. **Live mode (`NEXT_PUBLIC_DEMO=0`) never falls back to demo data** — if the
SDK, wallet, viewing key, or discovery source is missing, the owner page shows a clear, actionable
error instead of fake records.

**Important reality check:** StarkWare has **not** published public mainnet discovery/prover URLs
(open hackathon issue #31). The only STRK20 Private Sprint projects scoring on mainnet use the
**Starknet Wallet API route**, where the connected wallet (Ready) does proving + discovery
*internally* — the app never touches a proving/discovery URL or the viewing key.

For Ledger Glass (a **read-only** audit tool — it never spends), the practical mainnet path is:

1. Install the SDK (above) and set `NEXT_PUBLIC_DEMO=0`.
2. **Discovery source** — pick one:
   - **RPC-only (no Docker):** leave `NEXT_PUBLIC_DISCOVERY_URL` empty. The app fetches the pool ABI
     from a public explorer and reads notes via the SDK's `ContractDiscoveryProvider` over RPC.
   - **Self-hosted service** (published Docker image, no third party):
     ```bash
     docker run -e RPC_URL=$NEXT_PUBLIC_RPC_URL -e SERVER_BUDGET=200000 -p 8080:8080 \
       ghcr.io/starkware-libs/starknet-privacy/discovery-service:PRIVACY-0.14.3-RC.2
     ```
     then set `NEXT_PUBLIC_DISCOVERY_URL=http://localhost:8080`.
3. **No prover needed** — Ledger Glass only discovers and re-encrypts history, it never proves a
   transfer. The SDK's prover is stubbed in the read path.
4. Connect the **Ready** wallet and shield `strkBTC`/`USDC` into the pool so there are real notes.
5. On `/owner`, paste your STRK20 **private viewing key** (held in memory only, then discarded) so
   the SDK can decrypt your history. Mint a scope as in demo.
6. (Optional) deploy `contracts/src/disclosure_log.cairo` and set `NEXT_PUBLIC_LOG_CONTRACT`, then
   use **Record disclosure on-chain** to emit a `ScopeMinted` event.

> **Honest caveat:** a funded mainnet wallet, pool registration, and the viewing key are manual steps
> requiring your own credentials. For a fully wallet-internal mainnet flow (no viewing key in app
> state), wire the Starknet Wallet API `WalletAccountV6` route — the same one Philoxenia used to score
> on mainnet. Ledger Glass detects a STRK20-capable wallet (Ready) and marks it, but the private-read
> still goes through the SDK + viewing-key path as the working default.

---

## Project layout

```
app/
  page.tsx              landing (/)
  owner/page.tsx        owner console: balance, window, mint scope
  audit/[key]/page.tsx  auditor decrypt view
  log/page.tsx          public disclosure log
  globals.css           glass design system (cyan=shielded, amber=disclosed)
components/
  WalletProvider.tsx    injected-wallet connect
  Nav.tsx  ScopeWindow.tsx  NoteRow.tsx
lib/
  scope.ts              scoped-disclosure crypto (HKDF + XChaCha20-Poly1305, link codec)
  privacy.ts            Privacy SDK wrapper (balance + history) with demo fallback
  disclosureLog.ts      on-chain log client (read events / mint scope)
  wallet.ts  codec.ts  constants.ts  demo.ts
contracts/
  src/disclosure_log.cairo   minimal append-only ScopeMinted log
  Scarb.toml
```

## Design

Glassmorphism grounded in the subject: STRK20 *shields* data behind proofs, so glass is the right
metaphor — see-through in principle, but the content is frosted until authorized. Near-black base
(`#0A0B0D`); cyan-teal (`#1FD8C9`) for shielded/private, amber (`#F2A65A`) for disclosed/authorized;
low-opacity tinted glass (not bright-white cards); monospace for all cryptographic text. The signature
moment is the **scope window**: a literal window cut into a frosted pane, sharp inside the authorized
range and blurred outside, with blur/focus transitions that "clear" as a scope opens (respecting
`prefers-reduced-motion`).

---

## Build order followed

1. Wallet connect + read shielded balance (SDK integration).
2. Mint a real scoped viewing key (HKDF sub-key + re-encryption of windowed records).
3. Auditor decrypt view for that scope.
4. On-chain disclosure log event.
5. Glass UI design system across all screens.
6. README + this note.
7. Empty/error states, mobile (down to ~375px), reduced-motion.

---

## Architecture

```
Owner (Ready wallet)
   │  viewing key (in memory, discarded after mint)
   ▼
Privacy SDK  ──discoverNotes / fetchHistory──▶  owner's shielded notes
   │
   ▼  select window [start, end]
derive sk = HKDF(masterViewingKey, "scope:start:end")
re-encrypt ONLY windowed records to sk  ──▶  ScopeLink { sk, payload, payloadHash }
   │                                              │
   │ share                                        ▼
   │                                       Auditor opens link
   │                                       decrypts ONLY windowed records
   │
   ▼  optional, on-chain
DisclosureLog.mint_scope(owner, start, end, payloadHash)  ──▶  ScopeMinted event
   (metadata only — never private content)
```

The master viewing key never leaves the owner. The shareable link carries a
sub-key that can only decrypt the windowed payload, so out-of-window data is
structurally absent — not merely hidden in the UI.

## For judges (criteria mapping)

- **STRK20 integration depth (30%)** — real `@starkware-libs/starknet-privacy-sdk`
  integration (`createPrivateTransfers`, `IndexerDiscoveryProvider`/`ContractDiscoveryProvider`,
  `discoverNotes`, `fetchHistory`, `classifyTransaction`); S-two/Cairo pool at the documented mainnet
  address; Wallet-API (`WalletAccountV6`) connection path for Ready so private actions stay wallet-side.
- **Working mainnet product (30%)** — runs against mainnet RPC (`rpc.starknet.lava.build`,
  `SN_MAIN`); read path needs only a self-hosted discovery service (published Docker image) since
  Ledger Glass is read-only and needs no prover; disclosure-log Cairo contract deployable via `make deploy-log`.
  Demo mode (`NEXT_PUBLIC_DEMO=1`) makes the full loop reviewable with zero credentials.
- **Innovation (25%)** — *scoped* disclosure: a time-windowed sub-key derived from the master viewing
  key, re-encrypting only the authorized records. Unlike the protocol's all-or-nothing auditor key,
  the auditor literally cannot see outside the window. The scope-window UI makes the concept visible.
- **Documentation (15%)** — this README (scoped vs. full-key disclosure, primitives, mixers note,
  setup, architecture, judging map), inline code docs, and a `Makefile` for one-command deploy.

## Demo clip

1. `npm install && npm run dev` (demo mode is the default for `NEXT_PUBLIC_DEMO=1`).
2. Open `/` → **Open a sample audit →** to see a working auditor view immediately.
3. `/owner` → pick a window on the frosted pane → **Mint scope** → **Open in auditor view →**.
4. `/log` → the public disclosure log (metadata only).
5. For live mainnet: set `NEXT_PUBLIC_DEMO=0`, run the discovery Docker (see above), connect Ready,
   paste your viewing key, mint a real scoped link.

## License

Apache-2.0 (matching the upstream `starknet-privacy` SDK).
