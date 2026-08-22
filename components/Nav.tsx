"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { WalletButton } from "./WalletProvider";

export default function Nav() {
  const path = usePathname();
  const links = [
    { href: "/", label: "Home" },
    { href: "/owner", label: "Owner" },
    { href: "/log", label: "Disclosure log" },
  ];
  return (
    <header className="nav">
      <Link href="/" className="brand" style={{ color: "inherit" }}>
        <span className="mark" />
        <span className="name">
          Ledger<b>Glass</b>
        </span>
      </Link>
      <nav className="links">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={path === l.href ? "active" : ""}>
            {l.label}
          </Link>
        ))}
        <WalletButton />
      </nav>
    </header>
  );
}
