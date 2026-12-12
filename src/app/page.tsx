import { Navbar } from "@/components/Navbar";
import { BackgroundLayer } from "@/components/BackgroundLayer";
import { TypewriterHero } from "@/components/TypewriterHero";
import { EvolutionShowcase } from "@/components/EvolutionShowcase";
import { ChroniclesSection } from "@/components/ChroniclesSection";
import {
  AVIONICS_SYSTEMS,
  AWARDS,
  CERTIFICATIONS,
  CONTACT,
  EDUCATION,
  EXPERTISE,
  METRICS,
} from "@/data/portfolio";

function MetricCornerVisual({
  type,
}: {
  type: (typeof METRICS)[number]["type"];
}) {
  if (type === "soi") {
    // 7/8 Green (87.5%) + 1/8 Amber (12.5%) SVG Pie Chart
    // Circumference for r=11 is 2*pi*11 ≈ 69.115
    // 7/8 = 60.476, 1/8 = 8.639
    return (
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        aria-label="7 of 8 Green, 1 Amber audit pie chart"
        className="shrink-0"
      >
        <circle
          cx="16"
          cy="16"
          r="11"
          fill="none"
          stroke="#10b981"
          strokeWidth="6"
          strokeDasharray="60.48 69.12"
          transform="rotate(-90 16 16)"
        />
        <circle
          cx="16"
          cy="16"
          r="11"
          fill="none"
          stroke="#f59e0b"
          strokeWidth="6"
          strokeDasharray="8.64 69.12"
          strokeDashoffset="-60.48"
          transform="rotate(-90 16 16)"
        />
      </svg>
    );
  }
  if (type === "hours") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
    );
  }
  if (type === "value") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
        <polyline points="16 7 22 7 22 13" />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function SystemIcon({ index }: { index: number }) {
  if (index === 0) {
    // FWS Alert / Radar
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    );
  }
  if (index === 1) {
    // Fire Detection
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
      </svg>
    );
  }
  if (index === 2) {
    // Integrated Displays
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="3" width="20" height="14" rx="2" />
        <line x1="8" y1="21" x2="16" y2="21" />
        <line x1="12" y1="17" x2="12" y2="21" />
      </svg>
    );
  }
  // BITE Self-Diagnostics
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}

export default function Home() {
  return (
    <div className="relative min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] transition-colors duration-300">
      <BackgroundLayer />
      <Navbar />

      <main className="relative z-10">
        <TypewriterHero />

        {/* Key Metrics Bar */}
        <section className="border-b border-[var(--border)] bg-[var(--bg-secondary)]/45 py-12 backdrop-blur-[2px] transition-colors duration-300">
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 px-6 sm:grid-cols-2 md:grid-cols-4 lg:px-10">
            {METRICS.map((metric) => (
              <div
                key={metric.label}
                className="relative flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-primary)] p-5 transition-all hover:-translate-y-0.5 hover:border-[var(--accent)]"
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="text-3xl font-extrabold text-[var(--accent)]">
                    {metric.value}
                  </div>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-secondary)]">
                    <MetricCornerVisual type={metric.type} />
                  </span>
                </div>

                {metric.type === "soi" ? (
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                    <span className="text-[var(--text-secondary)]">Audits:</span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-700 dark:border-emerald-400/30 dark:text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      7/8 Green
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/45 bg-amber-500/20 px-2 py-0.5 font-bold text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                      1 Amber
                    </span>
                  </div>
                ) : (
                  <div className="font-mono text-xs text-[var(--text-secondary)]">
                    {metric.label}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Evolution Progression Showcase */}
        <EvolutionShowcase />

        {/* The Chronicles */}
        <ChroniclesSection />

        {/* Avionics Domain Expertise Matrix */}
        <section
          id="systems"
          className="border-b border-[var(--border)] bg-transparent py-24 transition-colors duration-300"
        >
          <div className="mx-auto max-w-7xl px-6 lg:px-10">
            <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="mb-2 font-mono text-xs uppercase tracking-widest text-[var(--accent)]">
                  Safety-Critical Platforms
                </p>
                <h2 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
                  Avionics Domain Matrix
                </h2>
              </div>
              <p className="max-w-md text-sm text-[var(--text-secondary)]">
                End-to-end architecture, integration, and EASA/FAA certification
                across DAL A through DAL D airborne systems.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
              {AVIONICS_SYSTEMS.map((sys, idx) => (
                <div
                  key={sys.system}
                  className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-6 transition-all hover:-translate-y-0.5 hover:border-[var(--accent)]"
                >
                  <div>
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <span className="inline-block rounded-md bg-[var(--accent-soft)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--accent)]">
                        {sys.dal}
                      </span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] text-[var(--accent)]">
                        <SystemIcon index={idx} />
                      </span>
                    </div>
                    <h3 className="mb-2 text-lg font-bold text-[var(--text-primary)]">
                      {sys.system}
                    </h3>
                    <p className="mb-4 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {sys.specialization}
                    </p>
                  </div>
                  <div className="border-t border-[var(--border)] pt-3 font-mono text-xs text-[var(--text-primary)]">
                    {sys.programs}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Core Competencies */}
        <section
          id="expertise"
          className="border-b border-[var(--border)] bg-[var(--bg-secondary)]/45 py-24 backdrop-blur-[2px] transition-colors duration-300"
        >
          <div className="mx-auto max-w-7xl px-6 lg:px-10">
            <div className="mb-12">
              <p className="mb-2 font-mono text-xs uppercase tracking-widest text-[var(--accent)]">
                Capabilities
              </p>
              <h2 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
                Core Competencies
              </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {EXPERTISE.map((skill, idx) => (
                <div
                  key={skill.title}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--bg-primary)] p-6 transition-all hover:-translate-y-0.5 hover:border-[var(--accent)]"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[var(--accent)]">
                      {`0${idx + 1} //`}
                    </span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--accent)]">
                      {idx === 0 ? (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        </svg>
                      ) : idx === 1 ? (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="4" y="4" width="16" height="16" rx="2" />
                          <rect x="9" y="9" width="6" height="6" />
                        </svg>
                      ) : (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M3 3v18h18" />
                          <path d="m19 9-5 5-4-4-3 3" />
                        </svg>
                      )}
                    </span>
                  </div>
                  <h3 className="mb-3 font-mono text-base font-bold text-[var(--text-primary)]">
                    {skill.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                    {skill.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Awards, Education & Certifications */}
        <section
          id="credentials"
          className="border-b border-[var(--border)] bg-transparent py-24 transition-colors duration-300"
        >
          <div className="mx-auto max-w-7xl px-6 lg:px-10">
            <div className="mb-12">
              <p className="mb-2 font-mono text-xs uppercase tracking-widest text-[var(--accent)]">
                Track Record &amp; Foundations
              </p>
              <h2 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
                Awards, Education &amp; Credentials
              </h2>
            </div>

            <div className="grid gap-8 lg:grid-cols-12">
              {/* Awards */}
              <div className="space-y-4 lg:col-span-7">
                <h3 className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[var(--text-secondary)]">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                    <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                    <path d="M4 22h16" />
                    <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
                    <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
                    <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
                  </svg>
                  Honors &amp; Recognition
                </h3>
                {AWARDS.map((award) => (
                  <div
                    key={`${award.title}-${award.org}`}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-5 transition-colors hover:border-[var(--accent)]/60"
                  >
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-base font-bold text-[var(--text-primary)]">
                        ★ {award.title}
                      </span>
                      <span className="rounded bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--accent)]">
                        {award.org}
                      </span>
                    </div>
                    <p className="text-sm text-[var(--text-secondary)]">
                      {award.detail}
                    </p>
                  </div>
                ))}
              </div>

              {/* Education & Certifications */}
              <div className="space-y-6 lg:col-span-5">
                <div>
                  <h3 className="mb-4 flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[var(--text-secondary)]">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                      <path d="M6 12v5c3 3 9 3 12 0v-5" />
                    </svg>
                    Education
                  </h3>
                  <div className="space-y-3">
                    {EDUCATION.map((edu) => (
                      <div
                        key={edu.degree}
                        className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-5"
                      >
                        <div className="text-base font-bold text-[var(--text-primary)]">
                          {edu.degree}
                        </div>
                        <div className="mt-0.5 font-mono text-xs text-[var(--accent)]">
                          {edu.school}
                        </div>
                        <div className="mt-1 text-xs text-[var(--text-secondary)]">
                          {edu.focus}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-6">
                  <h3 className="mb-4 flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[var(--text-secondary)]">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="8" r="6" />
                      <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
                    </svg>
                    Certifications &amp; Standards
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {CERTIFICATIONS.map((cert) => (
                      <span
                        key={cert}
                        className="rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                      >
                        {cert}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer / Contact */}
      <footer
        id="contact"
        className="relative z-10 bg-[var(--bg-secondary)]/50 py-20 backdrop-blur-[2px] transition-colors duration-300"
      >
        <div className="mx-auto max-w-7xl px-6 text-center lg:px-10">
          <h2 className="mb-4 text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            {CONTACT.heading}
          </h2>
          <p className="mx-auto mb-8 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            {CONTACT.subtitle}
          </p>

          <div className="mb-12 flex flex-wrap items-center justify-center gap-3.5">
            <a
              href={`mailto:${CONTACT.email}`}
              className="rounded-lg bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] dark:text-[#0b0f17]"
            >
              {CONTACT.email}
            </a>
            <a
              href={CONTACT.github}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] px-5 py-3 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
            >
              GitHub ↗
            </a>
            <a
              href={CONTACT.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] px-5 py-3 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
            >
              LinkedIn ↗
            </a>
            <a
              href={CONTACT.resumeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg-tertiary)] px-5 py-3 font-mono text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              Resume (PDF)
            </a>
            <a
              href={CONTACT.detailedResumeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg-tertiary)] px-5 py-3 font-mono text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              Detailed CV (PDF)
            </a>
          </div>

          <p className="border-t border-[var(--border)] pt-8 font-mono text-xs text-[var(--text-secondary)]">
            © 2026 Yensea. Built by Naga Chethan P M.
          </p>
        </div>
      </footer>
    </div>
  );
}
