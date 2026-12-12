import { Navbar } from "@/components/Navbar";
import { BackgroundLayer } from "@/components/BackgroundLayer";
import { TypewriterHero } from "@/components/TypewriterHero";
import { EvolutionShowcase } from "@/components/EvolutionShowcase";
import { ChroniclesSection } from "@/components/ChroniclesSection";
import { CONTACT, EXPERTISE, METRICS } from "@/data/portfolio";

export default function Home() {
  return (
    <div className="relative min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] transition-colors duration-300">
      <BackgroundLayer />
      <Navbar />

      <main className="relative z-10">
        <TypewriterHero />

        {/* Key Metrics Bar */}
        <section className="border-b border-[var(--border)] bg-[var(--bg-secondary)]/45 py-12 backdrop-blur-[2px] transition-colors duration-300">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-5 px-6 md:grid-cols-4 lg:px-10">
            {METRICS.map((metric) => (
              <div
                key={metric.label}
                className="rounded-2xl border border-[var(--border)] bg-[var(--bg-primary)] p-5 text-center transition-all hover:-translate-y-0.5 hover:border-[var(--accent)]"
              >
                <div className="text-3xl font-extrabold text-[var(--accent)]">
                  {metric.value}
                </div>
                <div className="mt-1 font-mono text-xs text-[var(--text-secondary)]">
                  {metric.label}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Evolution Progression Showcase */}
        <EvolutionShowcase />

        {/* The Chronicles */}
        <ChroniclesSection />

        {/* Core Competencies */}
        <section
          id="expertise"
          className="border-b border-[var(--border)] bg-transparent py-24 transition-colors duration-300"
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
                  className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-6 transition-all hover:-translate-y-0.5 hover:border-[var(--accent)]"
                >
                  <div className="mb-4 font-mono text-xs font-bold text-[var(--accent)]">
                    {`0${idx + 1} //`}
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
          <p className="mx-auto mb-8 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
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
