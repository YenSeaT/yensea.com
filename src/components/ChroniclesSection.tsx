"use client";

import { useEffect, useState } from "react";
import { CHRONICLES, type Chronicle } from "@/data/portfolio";

const IMPACT_BADGES: Record<string, string> = {
  "probe-scade": "5 Days → 4 Hours",
  "pmo-ecosystem": "400k+ Hours Tracked",
  "genai-automation": "6-Yr Backlog → 100% Auto",
};

function ChronicleIcon({ icon }: { icon: Chronicle["icon"] }) {
  if (icon === "search") {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </svg>
    );
  }
  if (icon === "layers") {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="12 2 2 7 12 12 22 7 12 2" />
        <polyline points="2 17 12 22 22 17" />
        <polyline points="2 12 12 17 22 12" />
      </svg>
    );
  }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <rect x="9" y="9" width="6" height="6" />
      <path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2" />
    </svg>
  );
}

export function ChroniclesSection() {
  const [activeChronicle, setActiveChronicle] = useState<Chronicle | null>(null);

  useEffect(() => {
    if (!activeChronicle) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveChronicle(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeChronicle]);

  return (
    <section
      id="stories"
      className="border-b border-[var(--border)] bg-[var(--bg-secondary)]/45 py-24 backdrop-blur-[2px] transition-colors duration-300"
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-10">
        <div className="mb-12">
          <p className="mb-2 font-mono text-xs uppercase tracking-widest text-[var(--accent)]">
            Deep Dives
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            The Chronicles
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {CHRONICLES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveChronicle(item)}
              className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-primary)] p-6 text-left transition-all duration-200 hover:-translate-y-1 hover:border-[var(--accent)] hover:shadow-xl"
            >
              <div>
                <div className="mb-5 flex items-center justify-between gap-2">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--accent)]">
                    <ChronicleIcon icon={item.icon} />
                  </span>
                  <span className="whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--bg-secondary)] px-3 py-1 font-mono text-[11px] text-[var(--accent)]">
                    {item.badge}
                  </span>
                </div>

                <div className="mb-3 inline-block rounded-md bg-[var(--accent-soft)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--accent)]">
                  {IMPACT_BADGES[item.id]}
                </div>

                <h3 className="mb-2.5 text-xl font-bold text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)]">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  {item.summary}
                </p>
              </div>

              <div className="mt-6 flex items-center gap-1.5 font-mono text-xs font-semibold text-[var(--accent)]">
                <span>Read Case Study</span>
                <span className="transition-transform group-hover:translate-x-1">
                  →
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Modal */}
      {activeChronicle && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="chronicle-modal-title"
          onClick={() => setActiveChronicle(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-slide relative max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-6 shadow-2xl sm:p-8"
          >
            <button
              type="button"
              onClick={() => setActiveChronicle(null)}
              aria-label="Close modal"
              className="absolute top-5 right-5 flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              ✕
            </button>

            <span className="mb-3 inline-block rounded-full border border-[var(--border)] bg-[var(--bg-primary)] px-3 py-1 font-mono text-xs text-[var(--accent)]">
              {activeChronicle.badge}
            </span>
            <h2
              id="chronicle-modal-title"
              className="mb-6 pr-8 text-2xl font-extrabold text-[var(--text-primary)]"
            >
              {activeChronicle.modalTitle}
            </h2>

            <div className="space-y-4">
              {activeChronicle.sections.map((sec) => (
                <div
                  key={sec.heading}
                  className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-5"
                >
                  <h3 className="mb-2 font-mono text-sm font-bold text-[var(--accent)]">
                    {sec.heading}
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--text-primary)]/90">
                    {sec.body}
                  </p>
                  {sec.bullets && (
                    <ul className="mt-3 space-y-1.5 border-t border-[var(--border)] pt-3 text-sm text-[var(--text-secondary)]">
                      {sec.bullets.map((b) => (
                        <li key={b.label}>
                          <strong className="text-[var(--text-primary)]">
                            {b.label}:
                          </strong>{" "}
                          {b.text}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
