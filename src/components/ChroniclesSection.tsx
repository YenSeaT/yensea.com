"use client";

import { useEffect, useState } from "react";
import { CHRONICLES, type Chronicle } from "@/data/portfolio";

function ChronicleIcon({ icon }: { icon: Chronicle["icon"] }) {
  if (icon === "search") {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </svg>
    );
  }
  if (icon === "layers") {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="12 2 2 7 12 12 22 7 12 2" />
        <polyline points="2 17 12 22 22 17" />
        <polyline points="2 12 12 17 22 12" />
      </svg>
    );
  }
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
    <section id="stories" className="border-b border-[#30363d] bg-[#161b22] py-20">
      <div className="mx-auto max-w-[1100px] px-6">
        <div className="mb-12">
          <p className="mb-2 font-mono text-xs uppercase tracking-widest text-[#58a6ff]">
            Deep Dives
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-[#e6edf3]">
            The Chronicles
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {CHRONICLES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveChronicle(item)}
              className="group flex flex-col justify-between rounded-xl border border-[#30363d] bg-[#0f1115] p-6 text-left transition-all duration-200 hover:-translate-y-1 hover:border-[#58a6ff] hover:shadow-[0_0_24px_rgba(88,166,255,0.12)]"
            >
              <div>
                <div className="mb-5 flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#30363d] bg-[#161b22] text-[#58a6ff]">
                    <ChronicleIcon icon={item.icon} />
                  </span>
                  <span className="rounded-full border border-[#30363d] bg-[#161b22] px-3 py-1 font-mono text-[11px] text-[#58a6ff]">
                    {item.badge}
                  </span>
                </div>
                <h3 className="mb-3 text-xl font-bold text-[#e6edf3] transition-colors group-hover:text-[#58a6ff]">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#8b949e]">{item.summary}</p>
              </div>

              <div className="mt-6 flex items-center gap-1.5 font-mono text-xs font-semibold text-[#58a6ff]">
                <span>Read Case Study</span>
                <span className="transition-transform group-hover:translate-x-1">→</span>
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-slide relative max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#30363d] bg-[#161b22] p-6 shadow-2xl sm:p-8"
          >
            <button
              type="button"
              onClick={() => setActiveChronicle(null)}
              aria-label="Close modal"
              className="absolute top-5 right-5 flex h-8 w-8 items-center justify-center rounded-md border border-[#30363d] text-[#8b949e] transition-colors hover:border-[#58a6ff] hover:text-[#e6edf3]"
            >
              ✕
            </button>

            <span className="mb-3 inline-block rounded-full border border-[#30363d] bg-[#0f1115] px-3 py-1 font-mono text-xs text-[#58a6ff]">
              {activeChronicle.badge}
            </span>
            <h2
              id="chronicle-modal-title"
              className="mb-6 pr-8 text-2xl font-extrabold text-[#e6edf3]"
            >
              {activeChronicle.modalTitle}
            </h2>

            <div className="space-y-6">
              {activeChronicle.sections.map((sec) => (
                <div key={sec.heading} className="rounded-lg border border-[#30363d] bg-[#0f1115] p-5">
                  <h3 className="mb-2 font-mono text-sm font-bold text-[#58a6ff]">
                    {sec.heading}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#e6edf3]/90">{sec.body}</p>
                  {sec.bullets && (
                    <ul className="mt-3 space-y-1.5 border-t border-[#30363d] pt-3 text-sm text-[#8b949e]">
                      {sec.bullets.map((b) => (
                        <li key={b.label}>
                          <strong className="text-[#e6edf3]">{b.label}:</strong> {b.text}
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
