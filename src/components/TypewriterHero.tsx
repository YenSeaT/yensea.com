"use client";

import { useEffect, useState } from "react";
import { CONTACT, TYPEWRITER_ROLES } from "@/data/portfolio";

export function TypewriterHero() {
  const [roleIndex, setRoleIndex] = useState(0);
  const [displayed, setDisplayed] = useState(TYPEWRITER_ROLES[0]);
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
    <section className="relative overflow-hidden border-b border-[var(--border)] pt-32 pb-20 md:pt-40 md:pb-28">
      {/* Subtle Avionics Radar / Blueprint Grid Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,var(--accent-soft),transparent_58%)]"
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 600 600"
        className="pointer-events-none absolute -top-24 -right-24 h-[460px] w-[460px] opacity-20 dark:opacity-25"
      >
        <circle
          cx="300"
          cy="300"
          r="120"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1"
          strokeDasharray="6 6"
        />
        <circle
          cx="300"
          cy="300"
          r="200"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1"
          strokeDasharray="10 8"
        />
        <circle
          cx="300"
          cy="300"
          r="280"
          fill="none"
          stroke="var(--border)"
          strokeWidth="1"
        />
        <path
          d="M 20 300 H 580 M 300 20 V 580"
          stroke="var(--border)"
          strokeWidth="1"
          strokeDasharray="4 8"
        />
      </svg>

      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 lg:grid-cols-12 lg:px-10">
        <div className="lg:col-span-8">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-secondary)] px-3.5 py-1.5 font-mono text-xs text-[var(--text-secondary)] shadow-sm">
            <span>System.Status:</span>
            <span className="inline-flex items-center gap-1.5 font-bold text-emerald-500">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-status-blink" />
              ONLINE
            </span>
            <span className="hidden border-l border-[var(--border)] pl-2.5 text-[var(--text-secondary)] sm:inline">
              DAL A–D · TQL-5
            </span>
          </div>

          <h1 className="mb-6 text-4xl font-extrabold tracking-tight sm:text-5xl md:text-6xl">
            <span className="text-[var(--text-primary)]">I am </span>
            <span className="text-[var(--accent)]">
              {displayed}
              <span className="ml-0.5 inline-block w-[3px] bg-[var(--accent)] animate-status-blink">
                &nbsp;
              </span>
            </span>
          </h1>

          <p className="mb-10 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
            <strong className="text-[var(--text-primary)]">Yensea</strong> (noun):
            Derived from{" "}
            <span className="font-mono text-[var(--text-primary)]">Yen</span>{" "}
            (Naga) +{" "}
            <span className="font-mono text-[var(--text-primary)]">Sea</span>{" "}
            (Chethan). A digital headquarters for strategic avionics leadership,
            operational innovation, and safety-critical architecture.
          </p>

          <div className="flex flex-wrap items-center gap-3.5">
            <a
              href="#journey"
              className="rounded-lg bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-[var(--accent-hover)] dark:text-[#0b0f17]"
            >
              Explore Star Map →
            </a>
            <a
              href="#stories"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg-secondary)] px-6 py-3 text-sm font-semibold text-[var(--text-primary)] transition-all hover:-translate-y-0.5 hover:border-[var(--accent)]"
            >
              Read the Chronicles
            </a>
            <a
              href={CONTACT.resumeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg-tertiary)] px-5 py-3 font-mono text-xs font-semibold text-[var(--text-secondary)] transition-all hover:-translate-y-0.5 hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              Resume.pdf ↗
            </a>
          </div>
        </div>

        {/* Right Side Avionics Flight-Deck Graphic */}
        <div className="hidden lg:col-span-4 lg:flex lg:justify-end">
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)]/90 p-6 shadow-xl backdrop-blur-sm">
            <div className="mb-4 flex items-center justify-between font-mono text-[11px] text-[var(--text-secondary)]">
              <span>FWS // TELEMETRY</span>
              <span className="text-emerald-500">NOMINAL</span>
            </div>
            <svg viewBox="0 0 240 150" className="mb-4 w-full overflow-visible">
              <circle cx="120" cy="75" r="56" fill="none" stroke="var(--border)" strokeDasharray="4 4" />
              <circle cx="120" cy="75" r="36" fill="none" stroke="var(--accent)" strokeOpacity="0.45" />
              <line x1="20" y1="75" x2="220" y2="75" stroke="var(--border)" />
              <line x1="120" y1="10" x2="120" y2="140" stroke="var(--border)" />
              <path
                d="M 38 112 Q 120 35 202 48"
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.5"
                strokeDasharray="6 6"
                className="animate-road-flow"
              />
              {/* 2014 Start Node */}
              <circle cx="38" cy="112" r="4" fill="var(--bg-primary)" stroke="var(--accent)" strokeWidth="2" />
              <text x="38" y="130" textAnchor="middle" fill="var(--text-secondary)" fontSize="10" fontWeight="bold" fontFamily="monospace">
                2014
              </text>
              {/* Midpoint Milestones */}
              <circle cx="94" cy="72" r="2.5" fill="var(--accent)" opacity="0.7" />
              <circle cx="148" cy="50" r="2.5" fill="var(--accent)" opacity="0.7" />
              {/* NOW Peak Node */}
              <circle cx="202" cy="48" r="10" fill="var(--accent)" opacity="0.2" />
              <circle cx="202" cy="48" r="5" fill="var(--accent)" />
              <text x="202" y="32" textAnchor="middle" fill="var(--accent)" fontSize="10" fontWeight="bold" fontFamily="monospace">
                NOW
              </text>
            </svg>
            <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
              <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] p-2.5">
                <div className="text-[var(--text-secondary)]">AUTHORITY</div>
                <div className="font-bold text-[var(--accent)]">DAL A – D</div>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] p-2.5">
                <div className="text-[var(--text-secondary)]">QUALIFICATION</div>
                <div className="font-bold text-[var(--accent)]">TQL-5</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
