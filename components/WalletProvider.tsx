"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { connectWallet, WalletState, shortAddr } from "@/lib/wallet";

interface WalletCtx {
  wallet: WalletState | null;
  connecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
}

const Ctx = createContext<WalletCtx>({
  wallet: null,
  connecting: false,
  error: null,
  connect: async () => {},
  disconnect: () => {},
});

export function WalletProvider({ children }: { children: ReactNode }) {
  const [wallet, setWallet] = useState<WalletState | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connect = async () => {
    setConnecting(true);
    setError(null);
    try {
      const w = await connectWallet();
      setWallet(w);
    } catch (e: any) {
      setError(e?.message ?? "Could not connect wallet.");
    } finally {
      setConnecting(false);
    }
  };
  const disconnect = () => setWallet(null);

  return <Ctx.Provider value={{ wallet, connecting, error, connect, disconnect }}>{children}</Ctx.Provider>;
}

export function useWallet() {
  return useContext(Ctx);
}

export function WalletButton() {
  const { wallet, connecting, connect, disconnect } = useWallet();
  if (wallet) {
    return (
      <button className="ghost mono" onClick={disconnect} title="Disconnect">
        {shortAddr(wallet.address)}
        {wallet.strk20Capable && (
          <span style={{ color: "var(--shield)", marginLeft: 6 }} title="STRK20-capable wallet (Wallet API)">
            ●
          </span>
        )}
      </button>
    );
  }
  return (
    <button className="primary" onClick={connect} disabled={connecting}>
      {connecting ? "Connecting…" : "Connect wallet"}
    </button>
  );
}
