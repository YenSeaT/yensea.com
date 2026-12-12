"use client";

import { useEffect, useState } from "react";
import { TIMELINE_MILESTONES, type Milestone } from "@/data/portfolio";

type ViewMode = "constellation" | "climb";

const VIEW_MODES: { id: ViewMode; label: string }[] = [
  { id: "constellation", label: "★ Star Map" },
  { id: "climb", label: "✈ Flight Climb" },
];

const FLIGHT_LEVELS = ["FL000", "FL150", "FL250", "FL350", "FL410"];

const STAR_COORDS = [
  { x: 85, y: 245, size: 8, name: "IGNIS-14" },
  { x: 205, y: 155, size: 9, name: "AEGIS-16" },
  { x: 325, y: 210, size: 10, name: "HYPERION-18" },
  { x: 445, y: 115, size: 11, name: "NEXUS-21" },
  { x: 555, y: 60, size: 14, name: "POLARIS-NOW" },
];

const CLIMB_COORDS = [
  { x: 75, y: 250 },
  { x: 195, y: 195 },
  { x: 320, y: 140 },
  { x: 445, y: 85 },
  { x: 555, y: 40 },
];

const BACKGROUND_STARS = [
  { x: 45, y: 40, r: 1.2 },
  { x: 130, y: 75, r: 1.5 },
  { x: 175, y: 270, r: 1.1 },
  { x: 255, y: 55, r: 1.8 },
  { x: 280, y: 120, r: 1.0 },
  { x: 365, y: 75, r: 1.4 },
  { x: 390, y: 265, r: 1.6 },
  { x: 480, y: 225, r: 1.2 },
  { x: 565, y: 165, r: 1.5 },
  { x: 575, y: 270, r: 1.1 },
  { x: 85, y: 125, r: 1.3 },
  { x: 235, y: 265, r: 1.4 },
];

function MilestoneIcon({ index }: { index: number }) {
  if (index === 0) {
    // 2014 Hardware / Microchip
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="6" y="6" width="12" height="12" rx="2" />
        <path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3" />
      </svg>
    );
  }
  if (index === 1) {
    // 2016 Safety Shield
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    );
  }
  if (index === 2) {
    // 2018 Automation / Jet
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
      </svg>
    );
  }
  if (index === 3) {
    // 2021 Architecture / Layers
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="12 2 2 7 12 12 22 7 12 2" />
        <polyline points="2 17 12 22 22 17" />
        <polyline points="2 12 12 17 22 12" />
      </svg>
    );
  }
  // NOW Command Star
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

export function EvolutionShowcase() {
  const [mode, setMode] = useState<ViewMode>("constellation");
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoPilot, setAutoPilot] = useState(true);

  useEffect(() => {
    if (!autoPilot) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % TIMELINE_MILESTONES.length);
    }, 2400);
    return () => clearInterval(timer);
  }, [autoPilot]);

  const active = TIMELINE_MILESTONES[activeIndex];
  const cumulativeSkills = TIMELINE_MILESTONES.slice(0, activeIndex + 1).flatMap(
    (m) => m.skills
  );

  return (
    <section
      id="journey"
      className="relative overflow-hidden border-b border-[var(--border)] bg-[var(--bg-primary)] py-24 transition-colors duration-300"
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-10">
        {/* Header + Mode Switcher */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-xs uppercase tracking-widest text-[var(--accent)]">
              Flight Path &amp; Progression
            </p>
            <h2 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              The Evolution
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!autoPilot) setActiveIndex(0);
                setAutoPilot((p) => !p);
              }}
              className={`rounded-lg border px-3.5 py-2 font-mono text-xs font-semibold transition-all ${
                autoPilot
                  ? "border-emerald-500 bg-emerald-500/15 text-emerald-500"
                  : "border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
              }`}
            >
              {autoPilot ? "❚❚ Auto-Pilot ON" : "▶ Auto-Pilot Tour"}
            </button>

            <div className="flex gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-secondary)] p-1">
              {VIEW_MODES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setMode(v.id)}
                  className={`rounded-lg px-3.5 py-1.5 font-mono text-xs transition-colors ${
                    mode === v.id
                      ? "bg-[var(--accent)] font-bold text-white dark:text-[#0b0f17]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Cumulative Stacked Progression Bar */}
        <div className="mb-10 rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="font-bold text-[var(--accent)]">
                {active.level}
              </span>
              <span className="text-[var(--text-secondary)]">
                · {cumulativeSkills.length} Stacked Capabilities Unlocked
              </span>
            </div>
            <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
              {active.progress}% Trajectory
            </span>
          </div>

          <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-tertiary)]">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
              style={{ width: `${active.progress}%` }}
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {cumulativeSkills.map((skill) => (
              <span
                key={skill}
                className="rounded-md border border-[var(--border)] bg-[var(--bg-primary)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-primary)]"
              >
                + {skill}
              </span>
            ))}
          </div>
        </div>

        {/* Interactive Canvas + Detail Card */}
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left 7 Cols: Star Map or Flight Climb SVG */}
          <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-6 sm:p-8 lg:col-span-7">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_78%_22%,var(--accent-soft),transparent_55%)]"
            />

            {mode === "constellation" ? (
              <>
                <div className="relative mb-4 flex items-center justify-between font-mono text-xs text-[var(--text-secondary)]">
                  <span>CONSTELLATION // YENSEA-PRIME</span>
                  <span className="text-[var(--accent)]">
                    STAR: {STAR_COORDS[activeIndex].name}
                  </span>
                </div>

                <svg viewBox="0 0 620 310" className="relative w-full overflow-visible">
                  {BACKGROUND_STARS.map((s, i) => (
                    <circle
                      key={i}
                      cx={s.x}
                      cy={s.y}
                      r={s.r}
                      fill="var(--text-secondary)"
                      opacity="0.45"
                    />
                  ))}

                  {STAR_COORDS.slice(0, -1).map((pt, idx) => {
                    const next = STAR_COORDS[idx + 1];
                    const lit = idx < activeIndex;
                    return (
                      <line
                        key={pt.name}
                        x1={pt.x}
                        y1={pt.y}
                        x2={next.x}
                        y2={next.y}
                        stroke={lit ? "var(--accent)" : "var(--border)"}
                        strokeWidth={lit ? 2.5 : 1.5}
                        strokeDasharray={lit ? "8 6" : "4 6"}
                        className={lit ? "animate-road-flow" : ""}
                      />
                    );
                  })}

                  {/* Orbiting Achievement Satellites */}
                  <g
                    transform={`translate(${STAR_COORDS[activeIndex].x}, ${STAR_COORDS[activeIndex].y})`}
                  >
                    <circle
                      r="30"
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth="1"
                      strokeDasharray="4 4"
                      opacity="0.65"
                    />
                    <circle
                      r="46"
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth="0.8"
                      opacity="0.25"
                    />
                    <circle cx="30" cy="0" r="3.5" fill="var(--accent)" />
                    <circle cx="-22" cy="21" r="3" fill="#10b981" />
                  </g>

                  {STAR_COORDS.map((pt, idx) => {
                    const m = TIMELINE_MILESTONES[idx];
                    const isSelected = idx === activeIndex;
                    const isUnlocked = idx <= activeIndex;

                    return (
                      <g
                        key={m.year}
                        onClick={() => {
                          setAutoPilot(false);
                          setActiveIndex(idx);
                        }}
                        onMouseEnter={() => {
                          if (!autoPilot) setActiveIndex(idx);
                        }}
                        className="cursor-pointer"
                      >
                        {isSelected && (
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={pt.size + 14}
                            fill="var(--accent)"
                            opacity="0.16"
                          />
                        )}
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isSelected ? pt.size + 2 : pt.size}
                          fill={
                            isUnlocked ? "var(--accent)" : "var(--bg-primary)"
                          }
                          stroke="var(--accent)"
                          strokeWidth="2"
                        />
                        <text
                          x={pt.x}
                          y={pt.y + pt.size + 20}
                          textAnchor="middle"
                          fill={
                            isSelected
                              ? "var(--accent)"
                              : "var(--text-secondary)"
                          }
                          fontSize="11.5"
                          fontWeight="bold"
                          fontFamily="monospace"
                        >
                          {m.year}
                        </text>
                        <text
                          x={pt.x}
                          y={pt.y - pt.size - 11}
                          textAnchor="middle"
                          fill="var(--text-secondary)"
                          fontSize="9.5"
                          fontFamily="monospace"
                        >
                          {pt.name}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </>
            ) : (
              <>
                <div className="relative mb-4 flex items-center justify-between font-mono text-xs text-[var(--text-secondary)]">
                  <span>VERTICAL FLIGHT CLIMB PROFILE</span>
                  <span className="text-[var(--accent)]">
                    ALT: {FLIGHT_LEVELS[activeIndex]}
                  </span>
                </div>

                <svg viewBox="0 0 620 310" className="relative w-full overflow-visible">
                  {[60, 120, 180, 240].map((y, i) => (
                    <g key={y}>
                      <line
                        x1="46"
                        y1={y}
                        x2="590"
                        y2={y}
                        stroke="var(--border)"
                        strokeDasharray="4 6"
                      />
                      <text
                        x="0"
                        y={y + 4}
                        fill="var(--text-secondary)"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        {FLIGHT_LEVELS[3 - i]}
                      </text>
                    </g>
                  ))}

                  <path
                    d="M 75 250 C 160 250, 150 200, 195 195 C 245 190, 265 145, 320 140 C 375 135, 395 90, 445 85 C 495 80, 515 45, 555 40"
                    fill="none"
                    stroke="var(--road-asphalt)"
                    strokeWidth="9"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 75 250 C 160 250, 150 200, 195 195 C 245 190, 265 145, 320 140 C 375 135, 395 90, 445 85 C 495 80, 515 45, 555 40"
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="3"
                    strokeDasharray="10 10"
                    className="animate-road-flow"
                  />

                  {/* Aircraft Vector Icon at Active Waypoint */}
                  <g
                    transform={`translate(${CLIMB_COORDS[activeIndex].x - 12}, ${CLIMB_COORDS[activeIndex].y - 34}) rotate(-22 12 12)`}
                    className="transition-all duration-500"
                  >
                    <path
                      d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"
                      fill="var(--accent)"
                    />
                  </g>

                  {CLIMB_COORDS.map((pt, idx) => {
                    const m = TIMELINE_MILESTONES[idx];
                    const isSelected = idx === activeIndex;
                    return (
                      <g
                        key={m.year}
                        onClick={() => {
                          setAutoPilot(false);
                          setActiveIndex(idx);
                        }}
                        onMouseEnter={() => {
                          if (!autoPilot) setActiveIndex(idx);
                        }}
                        className="cursor-pointer"
                      >
                        {isSelected && (
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r="20"
                            fill="var(--accent)"
                            opacity="0.18"
                          />
                        )}
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isSelected ? 11 : 8}
                          fill={
                            isSelected ? "var(--accent)" : "var(--bg-primary)"
                          }
                          stroke="var(--accent)"
                          strokeWidth="2.5"
                        />
                        <text
                          x={pt.x}
                          y={pt.y + 26}
                          textAnchor="middle"
                          fill={
                            isSelected
                              ? "var(--accent)"
                              : "var(--text-secondary)"
                          }
                          fontSize="11.5"
                          fontWeight="bold"
                          fontFamily="monospace"
                        >
                          {m.year}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </>
            )}

            {/* Quick Era Selector Strip */}
            <div className="relative mt-6 grid grid-cols-5 gap-2 border-t border-[var(--border)] pt-4">
              {TIMELINE_MILESTONES.map((m, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={m.year}
                    type="button"
                    onClick={() => {
                      setAutoPilot(false);
                      setActiveIndex(idx);
                    }}
                    className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 font-mono text-xs transition-all ${
                      isSelected
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:border-[var(--accent)]/60"
                    }`}
                  >
                    <MilestoneIcon index={idx} />
                    <span className="font-bold">{m.year}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right 5 Cols: Detail Card */}
          <div className="lg:col-span-5">
            <DetailCard item={active} index={activeIndex} />
          </div>
        </div>
      </div>
    </section>
  );
}

function DetailCard({ item, index }: { item: Milestone; index: number }) {
  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-[var(--accent)] bg-[var(--bg-secondary)] p-6 sm:p-8 shadow-lg">
      <div>
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--accent)]">
              {item.year}
            </span>
            <span className="font-mono text-xs text-[var(--text-secondary)]">
              {item.level}
            </span>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] text-[var(--accent)]">
            <MilestoneIcon index={index} />
          </span>
        </div>

        {item.org && (
          <div className="mb-1 font-mono text-xs font-semibold text-[var(--accent)]">
            {item.org}
          </div>
        )}

        <h3 className="mb-3 text-2xl font-extrabold text-[var(--text-primary)]">
          {item.title}
        </h3>
        <p className="mb-6 text-sm leading-relaxed text-[var(--text-secondary)]">
          {item.description}
        </p>

        <div className="mb-5">
          <div className="mb-2 font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
            Key Achievements
          </div>
          <div className="flex flex-wrap gap-1.5">
            {item.achievements.map((ach) => (
              <span
                key={ach}
                className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400"
              >
                ✓ {ach}
              </span>
            ))}
          </div>
        </div>

        <div className="mb-6">
          <div className="mb-2 font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
            Skills Unlocked
          </div>
          <div className="flex flex-wrap gap-1.5">
            {item.skills.map((skill) => (
              <span
                key={skill}
                className="rounded border border-[var(--border)] bg-[var(--bg-primary)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-primary)]"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      </div>

      <p className="border-t border-[var(--border)] pt-4 text-xs text-[var(--text-primary)]">
        <strong className="font-mono uppercase tracking-wider text-[var(--accent)]">
          {item.lessonLabel}:{" "}
        </strong>
        <span className="italic">{item.lesson}</span>
      </p>
    </div>
  );
}
