export function BackgroundLayer() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Soft Horizon Glows */}
      <div className="animate-bg-pulse absolute -top-32 left-1/5 h-[560px] w-[560px] rounded-full bg-[var(--accent-soft)] blur-3xl" />
      <div className="animate-contour-pulse absolute bottom-0 right-1/6 h-[480px] w-[480px] rounded-full bg-[var(--accent-soft)] blur-3xl" />

      {/* Pulsing Blueprint Coordinate Grid */}
      <div
        className="animate-bg-pulse absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      {/* Fine Silk-Thread Contours + Opposite Specular Light Reflections */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <filter id="silk-sheen" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Fine Silk-Thread Base Contours */}
        <g className="animate-contour-pulse">
          <path
            d="M-100 175 C 260 65, 520 300, 880 185 C 1150 95, 1320 215, 1540 140"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="0.75"
            strokeOpacity="0.24"
          />
          <path
            d="M-100 250 C 280 140, 540 385, 900 265 C 1170 175, 1340 295, 1540 215"
            fill="none"
            stroke="var(--border)"
            strokeWidth="0.75"
            strokeOpacity="0.45"
          />
          <path
            d="M-100 620 C 260 730, 600 505, 940 640 C 1220 745, 1360 585, 1540 670"
            fill="none"
            stroke="var(--border)"
            strokeWidth="0.75"
            strokeOpacity="0.45"
          />
          <path
            d="M-100 745 C 320 830, 640 675, 1020 785 C 1260 845, 1380 725, 1540 800"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="0.75"
            strokeOpacity="0.24"
          />
        </g>

        {/* Top Silk Thread: Light Reflection Gliding Left → Right */}
        <g filter="url(#silk-sheen)">
          <path
            d="M-100 175 C 260 65, 520 300, 880 185 C 1150 95, 1320 215, 1540 140"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="0.9"
            strokeOpacity="0.16"
            strokeLinecap="round"
            strokeDasharray="240 1800"
            className="animate-light-streak"
          />
          <path
            d="M-100 175 C 260 65, 520 300, 880 185 C 1150 95, 1320 215, 1540 140"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="1.2"
            strokeOpacity="0.34"
            strokeLinecap="round"
            strokeDasharray="110 1930"
            className="animate-light-streak"
          />
          <path
            d="M-100 175 C 260 65, 520 300, 880 185 C 1150 95, 1320 215, 1540 140"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.4"
            strokeOpacity="0.45"
            strokeLinecap="round"
            strokeDasharray="28 2012"
            className="animate-light-streak"
          />
        </g>

        {/* Bottom Silk Thread: Light Reflection Gliding Right → Left (Opposite) */}
        <g filter="url(#silk-sheen)">
          <path
            d="M-100 745 C 320 830, 640 675, 1020 785 C 1260 845, 1380 725, 1540 800"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="0.9"
            strokeOpacity="0.16"
            strokeLinecap="round"
            strokeDasharray="240 1800"
            className="animate-light-streak-reverse"
          />
          <path
            d="M-100 745 C 320 830, 640 675, 1020 785 C 1260 845, 1380 725, 1540 800"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="1.2"
            strokeOpacity="0.34"
            strokeLinecap="round"
            strokeDasharray="110 1930"
            className="animate-light-streak-reverse"
          />
          <path
            d="M-100 745 C 320 830, 640 675, 1020 785 C 1260 845, 1380 725, 1540 800"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.4"
            strokeOpacity="0.45"
            strokeLinecap="round"
            strokeDasharray="28 2012"
            className="animate-light-streak-reverse"
          />
        </g>
      </svg>
    </div>
  );
}
