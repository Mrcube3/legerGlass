"use client";

import { RpcProvider, Contract } from "starknet";
import type { WalletState } from "./wallet";
import { CONFIG } from "./constants";
import { DEMO_RECORDS, DEMO_BALANCE, DEMO_MASTER_KEY, DEMO_OWNER } from "./demo";
import type { ScopeRecord } from "./scope";

export interface OwnerData {
  balance: string;
  symbol: string;
  records: ScopeRecord[];
  source: "live" | "demo";
  note?: string; // human explanation (used in demo mode only)
}

export interface LoadOpts {
  wallet?: WalletState;
  viewingKey?: Uint8Array; // owner's private viewing key (ephemeral, never persisted)
  token?: string; // pool token (contract address or symbol)
}

// Fetch the STRK20 pool contract ABI from a public explorer so we can read
// shielded notes directly over RPC — no third-party discovery service required.
async function getPoolAbi(): Promise<any> {
  const urls = [
    `https://api.starkscan.tech/v2/contracts/${CONFIG.poolAddress}/abi`,
    `https://api.voyager.online/beta/contracts/${CONFIG.poolAddress}/abi`,
  ];
  let lastErr: unknown;
  for (const u of urls) {
    try {
      const r = await fetch(u);
      if (!r.ok) continue;
      const j = await r.json();
      if (Array.isArray(j)) return j;
      if (j && Array.isArray(j.abis)) return j.abis;
      if (typeof j === "string") return JSON.parse(j);
    } catch (e) {
      lastErr = e;
    }
  }
  throw new Error(
    `Could not fetch the pool ABI from public explorers (${String(lastErr)}). ` +
      "Either run the discovery service and set NEXT_PUBLIC_DISCOVERY_URL, or serve the pool ABI."
  );
}

async function buildTransfers(wallet: WalletState, viewingKey: Uint8Array, token: string) {
  let sdk: any;
  try {
    // Normal webpack import (no webpackIgnore) so the installed SDK is bundled
    // and resolvable at runtime in the browser.
    sdk = await import("@starkware-libs/starknet-privacy-sdk");
  } catch (e) {
    throw new Error(
      "The STRK20 Privacy SDK (@starkware-libs/starknet-privacy-sdk) is not installed. " +
        "It is distributed via GitHub Packages, not public npm. To enable live mainnet reads:\n" +
        "  1. Set GITHUB_TOKEN to a token with `read:packages`\n" +
        "  2. npm install @starkware-libs/starknet-privacy-sdk\n" +
        "(the repo .npmrc already points the @starkware-libs scope at npm.pkg.github.com.)"
    );
  }
  const provider = new RpcProvider({ nodeUrl: CONFIG.rpcUrl });
  const chainId = (CONFIG.chainId || ((await provider.getChainId()) as string)) as string;

  let discoveryProvider: any;
  if (CONFIG.discoveryUrl) {
    discoveryProvider = new sdk.IndexerDiscoveryProvider(CONFIG.discoveryUrl, CONFIG.poolAddress);
  } else {
    // No discovery service configured: read the pool contract directly over RPC.
    const abi = await getPoolAbi();
    const poolContract = new Contract({ abi, address: CONFIG.poolAddress, providerOrAccount: provider });
    discoveryProvider = new sdk.ContractDiscoveryProvider(poolContract, {
      rateLimit: { maxConcurrent: 4, minDelay: 10 },
    });
  }

  // Ledger Glass is read-only — it discovers and re-encrypts history but never
  // spends, so a real prover is unnecessary. Use the configured one if present,
  // otherwise a stub (the SDK only touches the prover on execute(), which we
  // never call).
  const provingProvider =
    CONFIG.proverUrl
      ? // @ts-ignore proving provider signature varies by SDK build
        new sdk.ProvingServiceProofProvider(CONFIG.proverUrl, chainId)
      : ({ prove: async () => ({ proof: new Uint8Array(), proofFacts: [] }), buildInvocation: async () => ({}) } as any);

  const transfers = sdk.createPrivateTransfers({
    account: wallet.account,
    viewingKeyProvider: { getViewingKey: async () => viewingKey },
    provingProvider,
    discoveryProvider,
    poolContractAddress: CONFIG.poolAddress,
  });
  return { transfers, sdk, provider, discoveryProvider };
}

async function liveData(opts: LoadOpts, token: string): Promise<OwnerData> {
  if (!opts.wallet) throw new Error("Connect your Starknet wallet to read your shielded STRK20 history.");
  if (!opts.viewingKey || opts.viewingKey.length === 0) {
    throw new Error("Enter your STRK20 private viewing key to decrypt your history. It is held in memory only and discarded after use.");
  }
  const { transfers, sdk, provider, discoveryProvider } = await buildTransfers(opts.wallet, opts.viewingKey, token);

  // Shielded balance: sum every unspent note (regardless of token key).
  const noteRes = await transfers.discoverNotes();
  const notesMap = (noteRes.notes ?? new Map()) as Map<bigint, any[]>;
  let raw = 0n;
  for (const list of notesMap.values()) {
    raw += list.reduce((s: bigint, n: any) => s + BigInt(n.amount ?? 0), 0n);
  }
  const balance = raw.toString();

  // History: discover channels, fetch + classify events, map block -> timestamp.
  const { channels } = await transfers.discoverChannels("all");
  const page = await discoveryProvider.fetchHistory(
    opts.wallet.address,
    noteRes.cursor,
    { channels },
    { maxTransactions: 100, blockIdentifier: "latest" }
  );

  const records: ScopeRecord[] = [];
  for (const tx of page.transactions ?? []) {
    const { actions } = sdk.classifyTransaction(tx);
    for (const a of actions) {
      const blockNumber = (tx as any).block_number ?? 0;
      const ts = await provider.getBlock(blockNumber).then((b: any) => b?.timestamp ?? 0);
      const base = { blockNumber, timestamp: ts, token };
      if (a.type === "deposit") records.push({ ...base, side: "in", amount: a.amount.toString(), counterparty: a.fromAddress, note: "Deposit" });
      else if (a.type === "transferReceived") records.push({ ...base, side: "in", amount: a.amount.toString(), counterparty: a.fromAddress, note: "Private transfer received" });
      else if (a.type === "transferSent" || a.type === "transferSelf") records.push({ ...base, side: "out", amount: a.amount.toString(), counterparty: a.toAddress, note: "Private transfer" });
      else if (a.type === "withdrawal") records.push({ ...base, side: "out", amount: a.amount.toString(), counterparty: a.toAddress, note: "Withdrawal" });
    }
  }
  records.sort((x, y) => x.timestamp - y.timestamp);
  return { balance, symbol: "STRK20", records, source: "live" };
}

// Demo mode returns the bundled sample dataset. LIVE mode never falls back to
// demo — it throws a clear error so the UI can tell the user exactly what's
// missing (wallet, viewing key, or the Privacy SDK itself).
export async function loadOwnerData(opts: LoadOpts): Promise<OwnerData> {
  const token = opts.token ?? "STRK20";
  if (CONFIG.demo) {
    return {
      balance: DEMO_BALANCE,
      symbol: "strkBTC",
      records: DEMO_RECORDS,
      source: "demo",
      note: "Sample dataset — set NEXT_PUBLIC_DEMO=0 and connect a wallet + viewing key for live mainnet data.",
    };
  }
  return await liveData(opts, token);
}

// Demo path exposes its master key so the scope link can be built offline.
export function demoMasterKey(): Uint8Array {
  return DEMO_MASTER_KEY;
}
export function demoOwner(): string {
  return DEMO_OWNER;
}
