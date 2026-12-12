import { Navbar } from "@/components/Navbar";
import { TypewriterHero } from "@/components/TypewriterHero";
import { ChroniclesSection } from "@/components/ChroniclesSection";
import {
  CONTACT,
  EXPERTISE,
  METRICS,
  TIMELINE_MILESTONES,
} from "@/data/portfolio";

export default function Home() {
  return (
    <div className="min-h-screen bg-[#0f1115] text-[#e6edf3]">
      <Navbar />

      <main>
        <TypewriterHero />

        {/* Key Metrics Bar */}
        <section className="border-b border-[#30363d] bg-[#161b22] py-12">
          <div className="mx-auto grid max-w-[1100px] grid-cols-2 gap-6 px-6 md:grid-cols-4">
            {METRICS.map((metric) => (
              <div
                key={metric.label}
                className="rounded-lg border border-[#30363d] bg-[#0f1115] p-5 text-center"
              >
                <div className="text-3xl font-extrabold text-[#58a6ff]">
                  {metric.value}
                </div>
                <div className="mt-1 font-mono text-xs text-[#8b949e]">
                  {metric.label}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 1: The Evolution */}
        <section id="journey" className="border-b border-[#30363d] bg-[#0f1115] py-20">
          <div className="mx-auto max-w-[1100px] px-6">
            <div className="mb-12">
              <p className="mb-2 font-mono text-xs uppercase tracking-widest text-[#58a6ff]">
                Career Trajectory
              </p>
              <h2 className="text-3xl font-extrabold tracking-tight text-[#e6edf3]">
                The Evolution
              </h2>
            </div>

            <div className="relative space-y-8 border-l border-[#30363d] pl-6 sm:pl-8">
              {TIMELINE_MILESTONES.map((item) => (
                <div key={item.year} className="relative">
                  <span
                    className={`absolute -left-[31px] top-1.5 h-3.5 w-3.5 rounded-full border-2 sm:-left-[39px] ${
                      item.highlight
                        ? "border-[#58a6ff] bg-[#58a6ff] shadow-[0_0_12px_rgba(88,166,255,0.8)]"
                        : "border-[#58a6ff] bg-[#0f1115]"
                    }`}
                  />

                  <div
                    className={`rounded-xl border p-6 transition-colors ${
                      item.highlight
                        ? "border-[#58a6ff]/60 bg-[#161b22] shadow-[0_0_24px_rgba(88,166,255,0.08)]"
                        : "border-[#30363d] bg-[#161b22]/60 hover:border-[#58a6ff]/40"
                    }`}
                  >
                    <div className="mb-2 flex flex-wrap items-center gap-3">
                      <span className="rounded bg-[#0f1115] px-2.5 py-0.5 font-mono text-xs font-bold text-[#58a6ff]">
                        {item.year}
                      </span>
                      <h3 className="text-lg font-bold text-[#e6edf3]">
                        {item.title}
                      </h3>
                      {item.org && (
                        <span className="font-mono text-xs text-[#8b949e]">
                          — {item.org}
                        </span>
                      )}
                    </div>

                    <p className="mb-3 text-sm leading-relaxed text-[#8b949e]">
                      {item.description}
                    </p>
                    <p className="text-sm text-[#e6edf3]">
                      <strong className="font-mono text-xs uppercase tracking-wider text-[#58a6ff]">
                        {item.lessonLabel}:{" "}
                      </strong>
                      <span className="italic">{item.lesson}</span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 2: The Chronicles */}
        <ChroniclesSection />

        {/* Section 3: Core Competencies */}
        <section id="expertise" className="border-b border-[#30363d] bg-[#0f1115] py-20">
          <div className="mx-auto max-w-[1100px] px-6">
            <div className="mb-12">
              <p className="mb-2 font-mono text-xs uppercase tracking-widest text-[#58a6ff]">
                Capabilities
              </p>
              <h2 className="text-3xl font-extrabold tracking-tight text-[#e6edf3]">
                Core Competencies
              </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {EXPERTISE.map((skill) => (
                <div
                  key={skill.title}
                  className="rounded-xl border border-[#30363d] bg-[#161b22] p-6 transition-colors hover:border-[#58a6ff]/50"
                >
                  <h3 className="mb-3 font-mono text-base font-bold text-[#58a6ff]">
                    {skill.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#8b949e]">
                    {skill.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer / Contact */}
      <footer id="contact" className="bg-[#161b22] py-20">
        <div className="mx-auto max-w-[1100px] px-6 text-center">
          <h2 className="mb-4 text-3xl font-extrabold tracking-tight text-[#e6edf3]">
            {CONTACT.heading}
          </h2>
          <p className="mx-auto mb-8 max-w-xl text-sm leading-relaxed text-[#8b949e] sm:text-base">
            {CONTACT.subtitle}
          </p>

          <div className="mb-12 flex flex-wrap items-center justify-center gap-4">
            <a
              href={`mailto:${CONTACT.email}`}
              className="rounded-md bg-[#58a6ff] px-6 py-3 text-sm font-semibold text-[#0f1115] transition-colors hover:bg-[#79c0ff]"
            >
              {CONTACT.email}
            </a>
            <a
              href={CONTACT.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md border border-[#30363d] bg-[#0f1115] px-6 py-3 text-sm font-semibold text-[#e6edf3] transition-colors hover:border-[#58a6ff]"
            >
              LinkedIn
            </a>
            <a
              href={CONTACT.resumeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md border border-[#30363d] bg-[#0f1115] px-6 py-3 font-mono text-xs font-semibold text-[#8b949e] transition-colors hover:border-[#58a6ff] hover:text-[#e6edf3]"
            >
              Resume (PDF)
            </a>
          </div>

          <p className="border-t border-[#30363d] pt-8 font-mono text-xs text-[#8b949e]">
            © 2026 Yensea. Built by Naga Chethan P M.
          </p>
        </div>
      </footer>
    </div>
  );
}
