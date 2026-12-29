"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AboutSlide, DEFAULT_ABOUT_SLIDES } from "@/lib/about-slides";

type MotionPreset = {
  from: { scale: number; x: string; y: string };
  to: { scale: number; x: string; y: string };
};

const KEN_BURNS_PRESETS: MotionPreset[] = [
  {
    from: { scale: 1.0, x: "0%", y: "0%" },
    to: { scale: 1.12, x: "-1.5%", y: "-1.5%" },
  },
  {
    from: { scale: 1.12, x: "1.5%", y: "1%" },
    to: { scale: 1.0, x: "0%", y: "0%" },
  },
  {
    from: { scale: 1.02, x: "1.5%", y: "0%" },
    to: { scale: 1.12, x: "-1.5%", y: "1%" },
  },
  {
    from: { scale: 1.1, x: "-1.5%", y: "-1%" },
    to: { scale: 1.01, x: "1%", y: "0.5%" },
  },
];

const SLIDE_MS = 5000;
const FADE_S = 1.2;

export function AboutSlideshow({ slides }: { slides?: AboutSlide[] }) {
  const effectiveSlides = slides && slides.length > 0 ? slides : DEFAULT_ABOUT_SLIDES;
  const [active, setActive] = useState(0);
  const reduceMotion = useReducedMotion();

  const safeActive = active < effectiveSlides.length ? active : 0;

  useEffect(() => {
    if (effectiveSlides.length <= 1) return;
    const t = setInterval(() => {
      setActive((i) => (i + 1) % effectiveSlides.length);
    }, SLIDE_MS);
    return () => clearInterval(t);
  }, [safeActive, effectiveSlides.length]);

  const currentCaption = effectiveSlides[safeActive]?.caption?.trim();

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#1a0a02]">
      {effectiveSlides.map((s, i) => {
        const isActive = i === safeActive;
        const motionPreset = KEN_BURNS_PRESETS[i % KEN_BURNS_PRESETS.length];
        return (
          <motion.img
            key={s.id || s.src}
            src={s.src}
            alt={s.alt || "AKITDA Ernakulam Event Photo"}
            loading={i === 0 ? "eager" : "lazy"}
            className="absolute inset-0 h-full w-full object-cover object-[50%_25%] will-change-transform brightness-[0.97] contrast-[1.04] saturate-[1.06]"
            style={{ zIndex: isActive ? 2 : 1 }}
            initial={false}
            animate={
              isActive
                ? reduceMotion
                  ? { opacity: 1 }
                  : {
                      opacity: 1,
                      scale: [motionPreset.from.scale, motionPreset.to.scale],
                      x: [motionPreset.from.x, motionPreset.to.x],
                      y: [motionPreset.from.y, motionPreset.to.y],
                    }
                : { opacity: 0 }
            }
            transition={{
              opacity: { duration: FADE_S, ease: "easeInOut" },
              default: { duration: SLIDE_MS / 1000 + FADE_S, ease: "linear" },
            }}
          />
        );
      })}

      {/* Warm cinematic color grade & vignette matching the orange section */}
      <div className="pointer-events-none absolute inset-0 z-[3] bg-gradient-to-t from-[#180802]/80 via-orange-950/10 to-amber-500/10" />
      <div className="pointer-events-none absolute inset-0 z-[3] shadow-[inset_0_0_60px_rgba(24,8,2,0.45)]" />

      {/* Caption + indicators */}
      <div className="absolute inset-x-0 bottom-0 z-[4] flex items-end justify-between gap-4 p-4 md:p-5">
        <p className="text-sm md:text-base font-semibold text-orange-50 drop-shadow-md">
          {currentCaption || ""}
        </p>
        {effectiveSlides.length > 1 && (
          <div className="flex items-center gap-1.5 shrink-0">
            {effectiveSlides.map((s, i) => (
              <button
                key={s.id || s.src}
                type="button"
                aria-label={`Show photo ${i + 1}`}
                onClick={() => setActive(i)}
                className={`h-1.5 rounded-full transition-all duration-500 ${
                  i === safeActive
                    ? "w-6 bg-orange-300 shadow-[0_0_8px_rgba(253,186,116,0.8)]"
                    : "w-1.5 bg-white/45 hover:bg-orange-200/80"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
