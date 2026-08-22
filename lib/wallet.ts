"use client";

import { Account, RpcProvider, WalletAccountV6 } from "starknet";
import { CONFIG } from "./constants";

export interface WalletState {
  address: string;
  account: Account;
  provider: RpcProvider;
  // Wallet API metadata — STRK20 private actions require a Wallet-API-capable
  // wallet (Ready) at version >= 0.10.
  walletId?: string;
  walletApiVersion?: string;
  strk20Capable: boolean;
}

// EIP-6963 provider discovery — the modern, reliable way to find an installed
// Starknet wallet (Ready, Argent X, Braavos, …). Falls back to the legacy
// `window.starknet` injection if no EIP-6963 provider announces itself.
async function discoverWallet(): Promise<{ ext: any; info?: any } | null> {
  if (typeof window === "undefined") return null;
  const found: Record<string, any> = {};
  const onAnnounce = (e: any) => {
    const detail = e?.detail;
    if (detail?.info?.rdns) found[detail.info.rdns] = detail;
  };
  window.addEventListener("eip6963:announceProvider", onAnnounce as EventListener);
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  await new Promise((r) => setTimeout(r, 120));
  window.removeEventListener("eip6963:announceProvider", onAnnounce as EventListener);

  const list = Object.values(found);
  if (list.length > 0) {
    // Prefer a wallet that advertises STRK20 / Ready; otherwise the first one.
    const preferred =
      list.find((d) => /ready/i.test(d.info?.name ?? "")) ?? list[0];
    return { ext: preferred.provider, info: preferred.info };
  }
  const legacy = (window as any).starknet;
  if (legacy) return { ext: legacy };
  return null;
}

function detectWallet(ext: any, info?: any): { id?: string; version?: string; capable: boolean } {
  const id: string | undefined = info?.rdns ?? info?.uuid ?? ext?.id ?? ext?.name;
  const version: string | undefined = ext?.version ?? ext?.walletApiVersion ?? info?.version;
  // All modern injected wallets expose `request`, so they can at least connect.
  // STRK20 private flows additionally need Wallet API >= 0.10.
  const v = version ?? "";
  const capable =
    typeof ext?.request === "function" &&
    (v === "" || v.localeCompare("0.10", undefined, { numeric: true }) >= 0);
  return { id, version, capable };
}

async function authorize(ext: any): Promise<string> {
  if (typeof ext.enable === "function") {
    await ext.enable();
  } else if (typeof ext.request === "function") {
    await ext.request({ type: "wallet_requestAccounts" });
  }
  const address: string | undefined =
    ext.selectedAddress ?? ext.accounts?.[0] ?? ext.address ?? ext?.account?.address;
  if (!address) throw new Error("Wallet connected but returned no account address.");
  return address;
}

// Connects to an injected Starknet wallet. For STRK20 private reads we prefer
// WalletAccountV6 (Ready), which lets the wallet perform proving + discovery
// internally — the app never sees the master viewing key. Falls back to a
// standard injected Account for the read-only SDK path.
export async function connectWallet(): Promise<WalletState> {
  const provider = new RpcProvider({ nodeUrl: CONFIG.rpcUrl });
  const discovered = await discoverWallet();
  if (!discovered) {
    throw new Error(
      "No Starknet wallet detected. Install the Ready extension (or Argent X / Braavos) and reload."
    );
  }
  const { ext, info } = discovered;

  const address = await authorize(ext);
  const { id, version, capable } = detectWallet(ext, info);

  let account: Account;
  if (capable) {
    try {
      account = new WalletAccountV6({ address, walletProvider: ext, provider }) as unknown as Account;
    } catch {
      account = ext.account ?? new Account({ provider, address, signer: ext });
    }
  } else {
    account = ext.account ?? new Account({ provider, address, signer: ext });
  }

  return { address, account, provider, walletId: id, walletApiVersion: version, strk20Capable: capable };
}

export function shortAddr(a: string): string {
  if (!a) return "";
  return a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a;
}
