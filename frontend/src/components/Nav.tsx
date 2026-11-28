"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "./ui";

const LINKS = [
  { href: "/", label: "기준 검색" },
  { href: "/compare", label: "기준 비교" },
  { href: "/report", label: "리포트" },
];

export function Logo({ light }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="9" fill={light ? "#ffffff" : "#214a33"} />
        <path d="M7 21 L12 14 L16 18 L20 10 L25 21" fill="none" stroke={light ? "#214a33" : "#ffffff"} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="20" cy="10" r="2.6" fill="#D9862A" />
      </svg>
      <span className={cx("text-[17px] font-extrabold tracking-tight", light ? "text-white" : "text-forest-900")}>FITMAP</span>
    </span>
  );
}

export function Nav() {
  const path = usePathname();
  return (
    <header className="no-print sticky top-0 z-30 border-b border-line/70 bg-bg/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="FITMAP 홈">
          <Logo />
        </Link>
        <nav className="flex items-center gap-1 rounded-full border border-line bg-white p-1">
          {LINKS.map((l) => {
            const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={cx(
                  "rounded-full px-3 py-1.5 text-[13px] font-semibold transition sm:px-4 sm:text-sm",
                  active ? "bg-forest-800 text-white" : "text-ink-2 hover:text-forest-800",
                )}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
