"use client";

import { useState } from "react";

const NAV_LINKS = [
  { label: "The Journey", href: "#journey" },
  { label: "The Chronicles", href: "#stories" },
  { label: "Expertise", href: "#expertise" },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-[#30363d] bg-[#0f1115]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1100px] items-center justify-between px-6 py-4">
        <a
          href="#"
          className="font-mono text-lg font-bold tracking-widest text-[#e6edf3] transition-colors hover:text-[#58a6ff]"
        >
          YENSEA
        </a>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-[#8b949e] transition-colors hover:text-[#e6edf3]"
            >
              {link.label}
            </a>
          ))}
          <a
            href="#contact"
            className="rounded-md bg-[#58a6ff] px-4 py-2 text-sm font-semibold text-[#0f1115] transition-colors hover:bg-[#79c0ff]"
          >
            Contact
          </a>
        </nav>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="flex h-9 w-9 items-center justify-center rounded-md border border-[#30363d] text-[#8b949e] hover:border-[#58a6ff] hover:text-[#e6edf3] md:hidden"
        >
          {mobileOpen ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 12h18M3 6h18M3 18h18" />
            </svg>
          )}
        </button>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <nav className="flex flex-col gap-3 border-t border-[#30363d] bg-[#0f1115] px-6 py-4 md:hidden">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="text-sm font-medium text-[#8b949e] transition-colors hover:text-[#e6edf3]"
            >
              {link.label}
            </a>
          ))}
          <a
            href="#contact"
            onClick={() => setMobileOpen(false)}
            className="mt-1 inline-block w-fit rounded-md bg-[#58a6ff] px-4 py-2 text-sm font-semibold text-[#0f1115]"
          >
            Contact
          </a>
        </nav>
      )}
    </header>
  );
}
