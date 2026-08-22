import "./globals.css";
import type { Metadata } from "next";
import { WalletProvider } from "@/components/WalletProvider";
import Nav from "@/components/Nav";

export const metadata: Metadata = {
  title: "Ledger Glass — scoped disclosure for STRK20",
  description:
    "Share a window into your STRK20 history. Scoped, time-limited viewing keys for Starknet shielded balances.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <WalletProvider>
          <Nav />
          <main className="wrap">{children}</main>
        </WalletProvider>
      </body>
    </html>
  );
}
