import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface PhraseData {
  text: string;
  badge: string;
  color: string;
  accentBg: string;
  dotColor: string;
  description: string;
}

const PHRASES: PhraseData[] = [
  {
    text: 'Track it.',
    badge: 'Mandate & AutoPay Radar',
    color: 'text-indigo-600 dark:text-indigo-400',
    accentBg: 'bg-indigo-50/80 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800/60',
    dotColor: 'bg-indigo-500',
    description: 'Keep tabs on renewal dates, mandates & debit cycles.',
  },
  {
    text: 'Skip it.',
    badge: '1-Click Trial Cancellation',
    color: 'text-rose-600 dark:text-rose-400',
    accentBg: 'bg-rose-50/80 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60',
    dotColor: 'bg-rose-500',
    description: 'Pause or cancel before surprise charges hit your account.',
  },
  {
    text: 'Save it.',
    badge: 'Average ₹4,200/yr Saved',
    color: 'text-emerald-600 dark:text-emerald-400',
    accentBg: 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60',
    dotColor: 'bg-emerald-500',
    description: 'Keep your hard-earned funds safe from silent recurring drains.',
  },
];

/**
 * Spring configurations inspired by fluid/liquid typography dynamics
 * Elastic overshoot (squash & stretch) matching fluid milk motion design.
 */
const FLUID_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 16,
  mass: 0.6,
};

export default function MilkTextMotion() {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [splashKey, setSplashKey] = useState<number>(0);

  // Auto-cycle through phrases unless the user is hovering
  useEffect(() => {
    if (isHovered) return;
    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % PHRASES.length);
      setSplashKey((k) => k + 1);
    }, 2800);
    return () => clearInterval(interval);
  }, [isHovered]);

  const handleSelect = useCallback((index: number) => {
    setActiveIndex(index);
    setSplashKey((k) => k + 1);
  }, []);

  return (
    <div
      className="relative mx-auto flex flex-col items-center justify-center select-none mt-6 mb-2"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Hidden semantic heading for screen readers and SEO */}
      <h1 className="sr-only">Track it. Skip it. Save it.</h1>

      {/* SVG Liquid Filter Definition for organic droplet/gooey effect */}
      <svg className="absolute h-0 w-0 pointer-events-none" aria-hidden="true">
        <defs>
          <filter id="milk-gooey">
            <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -9"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      {/* Main kinetic typography headline */}
      <div className="flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-5 gap-y-2 py-2">
        {PHRASES.map((phrase, idx) => {
          const isActive = idx === activeIndex;
          const words = phrase.text.split('');

          return (
            <motion.button
              key={phrase.text}
              type="button"
              onClick={() => handleSelect(idx)}
              className="relative group cursor-pointer inline-flex items-center outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-2xl px-2 py-1 transition-all duration-300"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              aria-pressed={isActive}
            >
              {/* Fluid Pill Background for the active phrase */}
              {isActive && (
                <motion.div
                  layoutId="milk-fluid-pill"
                  className={`absolute inset-0 rounded-2xl border shadow-sm ${phrase.accentBg}`}
                  transition={{
                    type: 'spring',
                    stiffness: 380,
                    damping: 24,
                    mass: 0.7,
                  }}
                />
              )}

              {/* Fluid Liquid Droplet Splashes */}
              <AnimatePresence>
                {isActive && (
                  <motion.div
                    key={`splash-${splashKey}-${idx}`}
                    className="absolute -top-3 right-2 pointer-events-none"
                    initial={{ opacity: 0, scale: 0 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    {/* Droplet 1 */}
                    <motion.span
                      className={`absolute h-2 w-2 rounded-full ${phrase.dotColor}`}
                      initial={{ y: 0, x: 0, scale: 1, opacity: 0.9 }}
                      animate={{
                        y: -16,
                        x: 8,
                        scale: [1, 1.3, 0],
                        opacity: [0.9, 0.7, 0],
                      }}
                      transition={{ duration: 0.65, ease: 'easeOut' }}
                    />
                    {/* Droplet 2 */}
                    <motion.span
                      className={`absolute h-1.5 w-1.5 rounded-full ${phrase.dotColor}`}
                      initial={{ y: 0, x: 0, scale: 1, opacity: 0.9 }}
                      animate={{
                        y: -12,
                        x: -10,
                        scale: [1, 1.2, 0],
                        opacity: [0.9, 0.6, 0],
                      }}
                      transition={{ duration: 0.55, ease: 'easeOut', delay: 0.05 }}
                    />
                    {/* Droplet 3 */}
                    <motion.span
                      className={`absolute h-1 w-1 rounded-full ${phrase.dotColor}`}
                      initial={{ y: 0, x: 0, scale: 1, opacity: 0.8 }}
                      animate={{
                        y: -8,
                        x: 16,
                        scale: [1, 1, 0],
                        opacity: [0.8, 0.4, 0],
                      }}
                      transition={{ duration: 0.45, ease: 'easeOut', delay: 0.1 }}
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Letter-by-letter fluid kinetic typography */}
              <span className="relative z-10 flex items-baseline text-4xl sm:text-6xl font-extrabold tracking-tight font-sans">
                {words.map((char, charIdx) => {
                  return (
                    <motion.span
                      key={`${char}-${charIdx}`}
                      className={`inline-block origin-bottom ${
                        isActive
                          ? phrase.color
                          : 'text-slate-800 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white'
                      }`}
                      animate={
                        isActive
                          ? {
                              y: [0, -10, 0],
                              scaleY: [1, 1.22, 0.92, 1],
                              scaleX: [1, 0.88, 1.08, 1],
                            }
                          : {
                              y: 0,
                              scaleY: 1,
                              scaleX: 1,
                            }
                      }
                      transition={{
                        ...FLUID_SPRING,
                        delay: isActive ? charIdx * 0.035 : 0,
                      }}
                      whileHover={{
                        y: -8,
                        scaleY: 1.28,
                        scaleX: 0.86,
                        rotate: [-2, 2, 0],
                        transition: { duration: 0.25 },
                      }}
                    >
                      {char === ' ' ? '\u00A0' : char}
                    </motion.span>
                  );
                })}
              </span>

              {/* Pulsing indicator drop next to each period or at the end */}
              <motion.span
                className={`relative z-10 ml-1.5 h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full ${
                  isActive ? phrase.dotColor : 'bg-slate-300 dark:bg-slate-700'
                }`}
                animate={
                  isActive
                    ? {
                        scale: [1, 1.45, 1],
                        opacity: [0.8, 1, 0.8],
                      }
                    : { scale: 1, opacity: 0.6 }
                }
                transition={{
                  repeat: isActive ? Infinity : 0,
                  duration: 1.4,
                  ease: 'easeInOut',
                }}
              />
            </motion.button>
          );
        })}
      </div>

      {/* Fluid Liquid Wave Ribbon beneath the text */}
      <div className="relative mt-2 h-4 w-full max-w-md overflow-hidden opacity-80">
        <svg
          viewBox="0 0 400 24"
          className="w-full h-full text-indigo-500/30 dark:text-indigo-400/25"
          preserveAspectRatio="none"
        >
          <motion.path
            d="M 0 12 Q 50 4, 100 12 T 200 12 T 300 12 T 400 12 V 24 H 0 Z"
            fill="currentColor"
            animate={{
              d: [
                'M 0 12 Q 50 4, 100 12 T 200 12 T 300 12 T 400 12 V 24 H 0 Z',
                'M 0 12 Q 50 18, 100 12 T 200 12 T 300 12 T 400 12 V 24 H 0 Z',
                'M 0 12 Q 50 4, 100 12 T 200 12 T 300 12 T 400 12 V 24 H 0 Z',
              ],
            }}
            transition={{
              duration: 3,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        </svg>
      </div>

      {/* Interactive Micro-Cue / Floating Contextual Pill */}
      <AnimatePresence mode="wait">
        <motion.div
          key={PHRASES[activeIndex].badge}
          initial={{ opacity: 0, y: 8, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.95 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="mt-3 inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/90 px-3 py-1 text-xs font-medium text-slate-600 shadow-xs backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-400"
        >
          <span className={`h-1.5 w-1.5 rounded-full ${PHRASES[activeIndex].dotColor}`} />
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            {PHRASES[activeIndex].badge}:
          </span>
          <span>{PHRASES[activeIndex].description}</span>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
