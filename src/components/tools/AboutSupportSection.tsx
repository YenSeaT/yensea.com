import Link from "next/link";
import { CONTACT } from "@/data/portfolio";

export function AboutSupportSection() {
  return (
    <section
      id="about"
      className="mt-16 rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)]/80 p-6 sm:p-8"
    >
      <div className="grid items-center gap-8 md:grid-cols-12">
        <div className="md:col-span-8">
          <div className="mb-2 font-mono text-xs font-semibold tracking-wider text-[var(--accent)] uppercase">
            About &amp; Zero-Data Guarantee
          </div>
          <h2 className="mb-3 text-xl font-bold text-[var(--text-primary)]">
            Built for Confidential Engineering Environments
          </h2>
          <p className="mb-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            Many everyday utilities—PDF mergers, file/Excel comparers, diagramming apps, and
            keep-awake pages—either lock basic features behind subscriptions or upload your files to
            third-party servers. In aerospace and enterprise environments, that makes them unusable
            for sensitive documents.
          </p>
          <p className="mb-4 text-sm leading-relaxed text-[var(--text-secondary)]">
            Every tool on <span className="font-mono text-[var(--text-primary)]">yensea.com/tools</span>{" "}
            runs <strong className="text-[var(--text-primary)]">100% locally in your browser</strong>.
            No files are uploaded, no telemetry or ads are injected, and there are zero popups.
          </p>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <a
              href={CONTACT.github}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] px-3.5 py-2 font-mono text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              Source &amp; Portfolio on GitHub ↗
            </a>
            <Link
              href="/#contact"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] px-3.5 py-2 font-mono text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
            >
              Feedback / Request a Tool
            </Link>
          </div>
        </div>

        {/* Quiet, non-intrusive Support QR card (no popups) */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-5 text-center md:col-span-4">
          <div className="mb-2 flex h-28 w-28 items-center justify-center rounded-lg border border-dashed border-[var(--border)] bg-white p-2 text-slate-900">
            {/* Minimal static QR-style mark; replace with /support-qr.png for payment/UPI/coffee link */}
            <svg
              viewBox="0 0 100 100"
              className="h-full w-full"
              aria-label="Support QR placeholder"
            >
              <rect x="6" y="6" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="6" />
              <rect x="14" y="14" width="10" height="10" fill="currentColor" />
              <rect x="68" y="6" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="6" />
              <rect x="76" y="14" width="10" height="10" fill="currentColor" />
              <rect x="6" y="68" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="6" />
              <rect x="14" y="76" width="10" height="10" fill="currentColor" />
              <rect x="40" y="10" width="8" height="8" fill="currentColor" />
              <rect x="52" y="18" width="8" height="8" fill="currentColor" />
              <rect x="40" y="34" width="8" height="8" fill="currentColor" />
              <rect x="52" y="42" width="12" height="8" fill="currentColor" />
              <rect x="10" y="42" width="10" height="8" fill="currentColor" />
              <rect x="26" y="46" width="8" height="12" fill="currentColor" />
              <rect x="42" y="56" width="8" height="12" fill="currentColor" />
              <rect x="68" y="44" width="8" height="10" fill="currentColor" />
              <rect x="82" y="52" width="10" height="12" fill="currentColor" />
              <rect x="56" y="70" width="10" height="8" fill="currentColor" />
              <rect x="72" y="74" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="5" />
              <rect x="42" y="80" width="8" height="12" fill="currentColor" />
            </svg>
          </div>
          <div className="font-mono text-xs font-semibold text-[var(--text-primary)]">
            Support This Project
          </div>
          <p className="mt-1 text-[11px] leading-snug text-[var(--text-secondary)]">
            100% free &amp; ad-free. Drop your UPI / BuyMeACoffee QR at{" "}
            <code className="font-mono text-[var(--accent)]">public/support-qr.png</code>.
          </p>
        </div>
      </div>
    </section>
  );
}
