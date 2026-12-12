"use client";

import { useEffect, useState } from "react";
import { TYPEWRITER_ROLES } from "@/data/portfolio";

export function TypewriterHero() {
  const [roleIndex, setRoleIndex] = useState(0);
  const [displayed, setDisplayed] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const currentRole = TYPEWRITER_ROLES[roleIndex];

    const timeout = setTimeout(
      () => {
        if (!isDeleting) {
          const next = currentRole.slice(0, displayed.length + 1);
          setDisplayed(next);
          if (next === currentRole) {
            setTimeout(() => setIsDeleting(true), 1400);
          }
        } else {
          const next = currentRole.slice(0, displayed.length - 1);
          setDisplayed(next);
          if (next === "") {
            setIsDeleting(false);
            setRoleIndex((prev) => (prev + 1) % TYPEWRITER_ROLES.length);
          }
        }
      },
      isDeleting ? 45 : 85
    );

    return () => clearTimeout(timeout);
  }, [displayed, isDeleting, roleIndex]);

  return (
    <section className="relative overflow-hidden border-b border-[#30363d] pt-32 pb-20 md:pt-40 md:pb-28">
      {/* Subtle aerospace grid glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(88,166,255,0.12),transparent_55%)]"
      />

      <div className="relative mx-auto max-w-[1100px] px-6">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#30363d] bg-[#161b22] px-3.5 py-1.5 font-mono text-xs text-[#8b949e]">
          <span>System.Status:</span>
          <span className="inline-flex items-center gap-1.5 font-bold text-[#00ff00]">
            <span className="h-2 w-2 rounded-full bg-[#00ff00] animate-status-blink" />
            ONLINE
          </span>
        </div>

        <h1 className="mb-6 text-4xl font-extrabold tracking-tight sm:text-5xl md:text-6xl">
          <span className="bg-gradient-to-b from-[#ffffff] to-[#8b949e] bg-clip-text text-transparent">
            I am{" "}
          </span>
          <span className="text-[#58a6ff]">
            {displayed}
            <span className="ml-0.5 inline-block w-[3px] bg-[#58a6ff] animate-status-blink">
              &nbsp;
            </span>
          </span>
        </h1>

        <p className="mb-10 max-w-2xl text-base leading-relaxed text-[#8b949e] sm:text-lg">
          <strong className="text-[#e6edf3]">Yensea</strong> (noun): Derived from{" "}
          <span className="font-mono text-[#e6edf3]">Yen</span> (Naga) +{" "}
          <span className="font-mono text-[#e6edf3]">Sea</span> (Chethan). A digital
          headquarters for strategic avionics leadership, operational innovation, and
          safety-critical architecture.
        </p>

        <div className="flex flex-wrap gap-4">
          <a
            href="#stories"
            className="rounded-md bg-[#58a6ff] px-6 py-3 text-sm font-semibold text-[#0f1115] transition-all hover:-translate-y-0.5 hover:bg-[#79c0ff]"
          >
            Read the Stories
          </a>
          <a
            href="#journey"
            className="rounded-md border border-[#30363d] bg-[#161b22] px-6 py-3 text-sm font-semibold text-[#e6edf3] transition-all hover:-translate-y-0.5 hover:border-[#58a6ff]"
          >
            Trace the Path
          </a>
        </div>
      </div>
    </section>
  );
}
