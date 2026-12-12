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
              {AVIONICS_SYSTEMS.map((sys) => (
                <div
                  key={sys.system}
                  className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-6 transition-all hover:-translate-y-0.5 hover:border-[var(--accent)]"
                >
                  <div>
                    <span className="mb-3 inline-block rounded-md bg-[var(--accent-soft)] px-2.5 py-1 font-mono text-xs font-bold text-[var(--accent)]">
                      {sys.dal}
                    </span>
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
                <h3 className="font-mono text-xs uppercase tracking-widest text-[var(--text-secondary)]">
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
                  <h3 className="mb-4 font-mono text-xs uppercase tracking-widest text-[var(--text-secondary)]">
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
                  <h3 className="mb-4 font-mono text-xs uppercase tracking-widest text-[var(--text-secondary)]">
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
