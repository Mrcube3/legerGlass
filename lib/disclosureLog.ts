"use client";

import { RpcProvider, Contract, selector } from "starknet";
import { CONFIG } from "./constants";
import type { WalletState } from "./wallet";
import type { ScopeLink } from "./scope";
import { shortAddr } from "./wallet";

export interface LogEntry {
  owner: string;
  scopeStart: number;
  scopeEnd: number;
  payloadHash: string;
  timestamp: number;
  txHash?: string;
}

// A couple of illustrative entries so /log renders before anyone has deployed
// the contract on a given network.
export const DEMO_LOG: LogEntry[] = [
  { owner: "0xDEM0…OWNER", scopeStart: Math.floor(Date.now() / 1000) - 86400 * 30, scopeEnd: Math.floor(Date.now() / 1000) - 86400 * 10, payloadHash: "0x" + "a1".repeat(32), timestamp: Math.floor(Date.now() / 1000) - 86400 * 9 },
  { owner: "0xDEM0…OWNER", scopeStart: Math.floor(Date.now() / 1000) - 86400 * 8, scopeEnd: Math.floor(Date.now() / 1000) - 86400 * 1, payloadHash: "0x" + "b2".repeat(32), timestamp: Math.floor(Date.now() / 1000) - 86400 * 1 },
];

const ABI = [
  {
    type: "event",
    name: "ScopeMinted",
    kind: "struct",
    members: [
      { name: "owner", type: "core::starknet::contract_address::ContractAddress" },
      { name: "scope_start", type: "u64" },
      { name: "scope_end", type: "u64" },
      { name: "payload_hash", type: "core::felt252" },
      { name: "timestamp", type: "u64" },
    ],
  },
  {
    type: "function",
    name: "mint_scope",
    kind: "function",
    inputs: [
      { name: "owner", type: "core::starknet::contract_address::ContractAddress" },
      { name: "scope_start", type: "u64" },
      { name: "scope_end", type: "u64" },
      { name: "payload_hash", type: "core::felt252" },
    ],
    outputs: [],
    state_mutability: "external",
  },
] as const;

export async function getDisclosureLog(): Promise<{ entries: LogEntry[]; source: "live" | "demo" }> {
  if (!CONFIG.logContract) return { entries: DEMO_LOG, source: "demo" };
  try {
    const provider = new RpcProvider({ nodeUrl: CONFIG.rpcUrl });
    const key = selector.starknetKeccak("ScopeMinted");
    const latest = await provider.getBlockNumber();
    const WINDOW = 100_000; // scan in bounded windows so the query scales
    const events: any[] = [];
    for (let from = 0; from <= latest; from += WINDOW) {
      const to = Math.min(from + WINDOW - 1, latest);
      const res = await provider.getEvents({
        address: CONFIG.logContract,
        keys: [[key.toString()]],
        fromBlock: { blockNumber: from },
        toBlock: { blockNumber: to },
      } as any);
      events.push(...res.events);
    }
    const entries: LogEntry[] = events.map((e: any) => ({
      owner: e.data[0],
      scopeStart: Number(e.data[1]),
      scopeEnd: Number(e.data[2]),
      payloadHash: "0x" + BigInt(e.data[3]).toString(16).padStart(64, "0"),
      timestamp: Number(e.data[4]),
      txHash: e.transactionHash,
    }));
    entries.sort((a, b) => b.timestamp - a.timestamp);
    return { entries: entries.length ? entries : DEMO_LOG, source: "live" };
  } catch {
    return { entries: DEMO_LOG, source: "demo" };
  }
}

export function voyagerTx(hash: string): string {
  return `https://voyager.online/tx/${hash}`;
}
export function voyagerAddr(addr: string): string {
  return `https://voyager.online/contract/${addr}`;
}

// Records a scope mint on-chain. Emits ONLY metadata — never the underlying
// private data or the scope key.
export async function mintScopeOnChain(wallet: WalletState, link: ScopeLink): Promise<string> {
  if (!CONFIG.logContract) {
    throw new Error("No disclosure-log contract configured (NEXT_PUBLIC_LOG_CONTRACT).");
  }
  const contract = new Contract({
    abi: ABI as any,
    address: CONFIG.logContract,
    providerOrAccount: wallet.account,
  });
  const payloadHashFelt = "0x" + BigInt("0x" + link.payloadHash.replace(/^0x/, "")).toString(16);
  const tx = await (contract as any).mint_scope(
    link.owner,
    link.scopeStart,
    link.scopeEnd,
    payloadHashFelt
  );
  return (tx as any).transaction_hash ?? (tx as any).tx_hash ?? "";
}
