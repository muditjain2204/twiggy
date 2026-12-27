"use client";

import { useEffect, useRef } from "react";

const PLATES = [
  { bg: "0% 50%", label: "Spicy Paneer" },
  { bg: "50% 50%", label: "Crispy Dosa" },
  { bg: "100% 50%", label: "Gulab Jamun" },
  { bg: "0% 50%", label: "Spicy Paneer" },
  { bg: "50% 50%", label: "Crispy Dosa" },
  { bg: "100% 50%", label: "Gulab Jamun" },
] as const;

// Quadratic Bezier geometry shared identically by the SVG curve and plates
const VB_W = 1200;
const VB_H = 290;
const P0 = { x: -40, y: 258 };
const P1 = { x: 600, y: -38 };
const P2 = { x: 1240, y: 258 };

const ARC_PATH = `M ${P0.x} ${P0.y} Q ${P1.x} ${P1.y} ${P2.x} ${P2.y}`;

function pointOnArc(t: number) {
  const mt = 1 - t;
  const x = mt * mt * P0.x + 2 * mt * t * P1.x + t * t * P2.x;
  const y = mt * mt * P0.y + 2 * mt * t * P1.y + t * t * P2.y;
  const dx = 2 * mt * (P1.x - P0.x) + 2 * t * (P2.x - P1.x);
  const dy = 2 * mt * (P1.y - P0.y) + 2 * t * (P2.y - P1.y);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  return { x, y, angle };
}

function edgeOpacity(t: number) {
  const fade = 0.085;
  if (t < fade) return Math.max(0, t / fade);
  if (t > 1 - fade) return Math.max(0, (1 - t) / fade);
  return 1;
}

export function FoodArcTrack() {
  const plateRefs = useRef<Array<HTMLDivElement | null>>([]);
  const hoveredRef = useRef<number | null>(null);
  const pausedRef = useRef(false);
  const progressRef = useRef(0);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");

    const layoutPlates = (progress: number) => {
      const count = PLATES.length;
      for (let i = 0; i < count; i++) {
        const el = plateRefs.current[i];
        if (!el) continue;
        const t = (progress + i / count) % 1;
        const { x, y, angle } = pointOnArc(t);
        const centerDist = Math.abs(t - 0.5) * 2; // 0 at center, 1 at edges
        const isHovered = hoveredRef.current === i;
        const scale = isHovered ? 1.08 : 1.08 - centerDist * 0.14;
        const tilt = isHovered ? 0 : angle * 0.35;
        const opacity = edgeOpacity(t);
        const zIndex = isHovered ? 40 : Math.round((1 - centerDist) * 20) + 1;

        el.style.left = `${(x / VB_W) * 100}%`;
        el.style.top = `${(y / VB_H) * 100}%`;
        el.style.transform = `translate3d(-50%, -50%, 0) rotate(${tilt.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = String(zIndex);
      }
    };

    layoutPlates(progressRef.current);
    if (media.matches) return;

    let rafId = 0;
    let lastTime = performance.now();
    // Smooth, unhurried orbit (~24s per full sweep)
    const speedPerMs = 1 / 24_000;

    const tick = (now: number) => {
      const dt = Math.min(now - lastTime, 64);
      lastTime = now;
      if (!pausedRef.current) {
        progressRef.current = (progressRef.current + dt * speedPerMs) % 1;
      }
      layoutPlates(progressRef.current);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      onMouseLeave={() => {
        pausedRef.current = false;
        hoveredRef.current = null;
      }}
      className="relative mx-auto mt-6 w-full max-w-[1440px] select-none sm:mt-4"
    >
      {/* Left/right soft cream vignette mask so plates glide smoothly into the horizon */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-30 w-[10%] sm:w-[9%]"
        style={{
          background:
            "linear-gradient(to right, #faf8f5 18%, rgba(250,248,245,0))",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-30 w-[10%] sm:w-[9%]"
        style={{
          background:
            "linear-gradient(to left, #faf8f5 18%, rgba(250,248,245,0))",
        }}
      />

      <div className="relative mx-auto aspect-[1200/290] w-[150%] -translate-x-[16.7%] sm:w-[112%] sm:-translate-x-[5.3%] lg:w-full lg:translate-x-0">
        {/* Single clean warm yellow-to-orange curved arc line */}
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          aria-hidden="true"
          className="h-full w-full overflow-visible"
          fill="none"
        >
          <defs>
            <linearGradient
              id="twiggyWarmArc"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="0%"
            >
              <stop offset="0%" stopColor="#ffd166" stopOpacity="0" />
              <stop offset="16%" stopColor="#ffd166" stopOpacity="0.9" />
              <stop offset="38%" stopColor="#ffb703" />
              <stop offset="56%" stopColor="#ff8500" />
              <stop offset="78%" stopColor="#fa581b" />
              <stop offset="100%" stopColor="#fa581b" stopOpacity="0" />
            </linearGradient>

            <filter id="warmArcGlow" x="-10%" y="-40%" width="120%" height="180%">
              <feGaussianBlur stdDeviation="14" />
            </filter>
          </defs>

          {/* Soft golden-orange ambient glow */}
          <path
            d={ARC_PATH}
            stroke="url(#twiggyWarmArc)"
            strokeWidth="26"
            strokeLinecap="round"
            opacity="0.3"
            filter="url(#warmArcGlow)"
          />

          {/* Clean single curved yellow-to-orange line */}
          <path
            d={ARC_PATH}
            stroke="url(#twiggyWarmArc)"
            strokeWidth="7"
            strokeLinecap="round"
          />
        </svg>

        {/* Circular ceramic plates orbiting along the curved line */}
        {PLATES.map((plate, i) => (
          <div
            key={`${plate.label}-${i}`}
            ref={(el) => {
              plateRefs.current[i] = el;
            }}
            onMouseEnter={() => {
              pausedRef.current = true;
              hoveredRef.current = i;
            }}
            onMouseLeave={() => {
              pausedRef.current = false;
              hoveredRef.current = null;
            }}
            style={{
              left: "50%",
              top: "50%",
              opacity: 0,
              willChange: "transform, opacity",
            }}
            className="group absolute cursor-pointer transition-[z-index]"
          >
            {/* Inner plate handles the crisp GPU pop-out animation on hover */}
            <div className="relative flex flex-col items-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-3 group-hover:scale-[1.22]">
              {/* Porcelain ceramic plate */}
              <div className="relative h-[86px] w-[86px] rounded-full bg-white p-[5px] shadow-[0_14px_30px_rgba(78,34,8,0.16),0_3px_8px_rgba(78,34,8,0.08)] ring-1 ring-[#efe7de] transition-shadow duration-300 group-hover:shadow-[0_26px_48px_rgba(250,88,27,0.28),0_8px_18px_rgba(78,34,8,0.16)] group-hover:ring-2 group-hover:ring-[#ffb703]/70 sm:h-[130px] sm:w-[130px] sm:p-[7px] lg:h-[152px] lg:w-[152px] lg:p-[8px]">
                {/* Inner dish rim */}
                <div className="relative h-full w-full overflow-hidden rounded-full ring-1 ring-black/5">
                  <div
                    className="hero-food-sprite h-full w-full scale-[1.06] transition-transform duration-300 group-hover:scale-[1.12]"
                    style={{
                      backgroundPosition: plate.bg,
                      backgroundSize: "300% 100%",
                    }}
                  />
                  {/* Delicate glossy porcelain highlight */}
                  <div
                    className="pointer-events-none absolute inset-0 rounded-full"
                    style={{
                      background:
                        "radial-gradient(circle at 28% 24%, rgba(255,255,255,0.26) 0%, rgba(255,255,255,0) 48%)",
                    }}
                  />
                </div>
              </div>

              {/* Subtle floating dish pill revealed on hover */}
              <span className="pointer-events-none absolute top-full mt-2 translate-y-1 rounded-full bg-[#272421]/92 px-3 py-1 text-[11px] font-semibold whitespace-nowrap text-white opacity-0 shadow-lg backdrop-blur-sm transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 sm:text-[12px]">
                {plate.label}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
