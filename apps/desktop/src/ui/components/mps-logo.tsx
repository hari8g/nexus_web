import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type Variants,
} from 'framer-motion';
import { useCallback, useMemo, useRef, type MouseEvent } from 'react';
import { useTheme } from './theme-provider';
import { cn } from '../lib/utils';

const SIZES = {
  xs: 14,
  sm: 18,
  md: 24,
  lg: 40,
  xl: 56,
  '2xl': 72,
  hero: 120,
} as const;

type MpsLogoSize = keyof typeof SIZES;

type AnimationTier = 'micro' | 'standard' | 'hero';

function tierForSize(size: MpsLogoSize): AnimationTier {
  if (size === 'xs' || size === 'sm') return 'micro';
  if (size === 'hero' || size === '2xl' || size === 'xl') return 'hero';
  return 'standard';
}

function OrbitArcs({
  px,
  ringInset,
  tier,
}: {
  px: number;
  ringInset: number;
  tier: AnimationTier;
}) {
  if (tier === 'micro') return null;

  const stroke = Math.max(0.75, px * 0.028);
  const pad = ringInset;

  return (
    <>
      <svg
        className="mps-logo-orbit pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 100 100"
        aria-hidden
      >
        <circle
          cx="50"
          cy="50"
          r={46 - (pad / px) * 46}
          fill="none"
          stroke="var(--mps-orbit-stroke)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray="18 82"
          opacity={0.9}
        />
      </svg>
      <svg
        className="mps-logo-orbit-reverse pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 100 100"
        aria-hidden
      >
        <circle
          cx="50"
          cy="50"
          r={40 - (pad / px) * 40}
          fill="none"
          stroke="var(--mps-orbit-stroke-alt)"
          strokeWidth={stroke * 0.85}
          strokeLinecap="round"
          strokeDasharray="10 90"
          opacity={0.75}
        />
      </svg>
    </>
  );
}

const letterVariants: Variants = {
  rest: { y: 0, opacity: 1 },
  hover: (i: number) => ({
    y: [0, -1.5, 0],
    transition: { delay: i * 0.045, duration: 0.55, ease: [0.22, 1, 0.36, 1] },
  }),
};

export function MpsLogo({
  size = 'md',
  framed = false,
  interactive = true,
  showWordmark = false,
  className = '',
}: {
  size?: MpsLogoSize;
  framed?: boolean;
  interactive?: boolean;
  showWordmark?: boolean;
  className?: string;
}) {
  const px = SIZES[size];
  const tier = tierForSize(size);
  const { resolvedTheme, themeMode } = useTheme();
  const reduceMotion = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const tiltAmount = tier === 'micro' ? 6 : tier === 'hero' ? 14 : 10;
  const springConfig = { stiffness: 220, damping: 26, mass: 0.55 };

  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [tiltAmount, -tiltAmount]), springConfig);
  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-tiltAmount, tiltAmount]), springConfig);
  const glowX = useSpring(useTransform(pointerX, [-0.5, 0.5], [-10, 10]), {
    stiffness: 160,
    damping: 28,
  });
  const glowY = useSpring(useTransform(pointerY, [-0.5, 0.5], [-10, 10]), {
    stiffness: 160,
    damping: 28,
  });
  const specularX = useSpring(useTransform(pointerX, [-0.5, 0.5], [-12, 12]), springConfig);
  const specularY = useSpring(useTransform(pointerY, [-0.5, 0.5], [-12, 12]), springConfig);

  const handleMove = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (!interactive || !ref.current || reduceMotion) return;
      const rect = ref.current.getBoundingClientRect();
      pointerX.set((event.clientX - rect.left) / rect.width - 0.5);
      pointerY.set((event.clientY - rect.top) / rect.height - 0.5);
    },
    [interactive, pointerX, pointerY, reduceMotion],
  );

  const resetPointer = useCallback(() => {
    pointerX.set(0);
    pointerY.set(0);
  }, [pointerX, pointerY]);

  const fontSize = Math.max(7, Math.round(px * 0.34));
  const ringInset = Math.max(2, Math.round(px * 0.08));
  const radius = '22%';
  const letters = useMemo(() => ['M', 'P', 'S'] as const, []);

  const enableMotion = !reduceMotion;
  const enableOrbit = enableMotion && tier !== 'micro';
  const enableShimmer = enableMotion && tier !== 'micro';
  const enableFloat = enableMotion && tier === 'hero';
  const enableLetterHover = interactive && enableMotion && tier !== 'micro';

  const containerVariants: Variants = {
    rest: { scale: 1 },
    hover: { scale: tier === 'micro' ? 1.05 : 1.07 },
    tap: { scale: 0.94 },
  };

  const mark = (
    <motion.div
      ref={ref}
      className={cn('mps-logo-root relative inline-flex shrink-0 select-none', className)}
      style={{ width: px, height: px }}
      onMouseMove={handleMove}
      onMouseLeave={resetPointer}
      variants={containerVariants}
      initial="rest"
      whileHover={interactive && enableMotion ? 'hover' : undefined}
      whileTap={interactive && enableMotion ? 'tap' : undefined}
      aria-label="MPS"
      role="img"
      data-theme={resolvedTheme}
      data-theme-mode={themeMode}
    >
      {/* Ambient bloom — parallax + breathe */}
      <motion.div
        className={cn(
          'mps-logo-ambient pointer-events-none absolute rounded-[22%]',
          !enableMotion && 'opacity-[var(--mps-ambient-spread)]',
        )}
        style={{
          inset: -Math.max(4, Math.round(px * 0.18)),
          x: enableMotion ? glowX : 0,
          y: enableMotion ? glowY : 0,
          borderRadius: radius,
        }}
      />

      {/* Soft under-glow */}
      <motion.div
        className="pointer-events-none absolute inset-0 rounded-[22%] opacity-40 blur-md"
        style={{
          background: 'var(--mps-gradient-soft)',
          x: enableMotion ? glowX : 0,
          y: enableMotion ? glowY : 0,
          borderRadius: radius,
        }}
      />

      <motion.div
        className={cn('relative h-full w-full', enableFloat && 'mps-logo-float')}
        style={{
          rotateX: enableMotion && interactive ? rotateX : 0,
          rotateY: enableMotion && interactive ? rotateY : 0,
          transformStyle: 'preserve-3d',
        }}
      >
        <div
          className="mps-logo-surface relative h-full w-full overflow-hidden"
          style={{ borderRadius: radius }}
        >
          {/* Specular highlight follows pointer */}
          <motion.div
            className="mps-logo-highlight pointer-events-none absolute inset-0"
            style={{
              x: enableMotion && interactive ? specularX : 0,
              y: enableMotion && interactive ? specularY : 0,
            }}
          />

          {/* Shimmer sweep */}
          {enableShimmer && (
            <div
              className="mps-logo-shimmer pointer-events-none absolute inset-y-0 w-[45%]"
              aria-hidden
            />
          )}

          {/* Orbital arcs */}
          {enableOrbit && <OrbitArcs px={px} ringInset={ringInset} tier={tier} />}

          {/* Inner vignette for depth */}
          <div
            className="pointer-events-none absolute inset-0 opacity-30"
            style={{
              background:
                'radial-gradient(circle at 50% 115%, rgba(0,0,0,0.35) 0%, transparent 55%)',
            }}
          />

          <div className="relative flex h-full w-full items-center justify-center">
            <span
              className="mps-logo-letters inline-flex items-center font-semibold tracking-[-0.1em]"
              style={{ fontSize, lineHeight: 1 }}
            >
              {letters.map((letter, index) =>
                enableLetterHover ? (
                  <motion.span
                    key={letter}
                    custom={index}
                    variants={letterVariants}
                    className="inline-block"
                  >
                    {letter}
                  </motion.span>
                ) : (
                  <span key={letter} className="inline-block">
                    {letter}
                  </span>
                ),
              )}
            </span>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );

  if (showWordmark) {
    return (
      <span className={cn('inline-flex items-center gap-2.5', className)}>
        {framed ? (
          <span
            className="mps-logo-frame inline-flex items-center justify-center rounded-2xl p-1.5 backdrop-blur-sm"
            style={{ width: px + 12, height: px + 12 }}
          >
            {mark}
          </span>
        ) : (
          mark
        )}
        <span className="min-w-0">
          <span className="block text-sm font-semibold tracking-tight text-fg-primary">NexusDesk</span>
          <span className="block text-[10px] font-medium uppercase tracking-[0.18em] text-fg-tertiary">
            MPS
          </span>
        </span>
      </span>
    );
  }

  if (!framed) {
    return mark;
  }

  const pad = px >= 72 ? 8 : Math.max(4, Math.round(px * 0.14));

  return (
    <span
      className={cn(
        'mps-logo-frame inline-flex shrink-0 items-center justify-center overflow-hidden rounded-2xl backdrop-blur-sm',
        className,
      )}
      style={{ width: px + pad * 2, height: px + pad * 2, padding: pad }}
    >
      {mark}
    </span>
  );
}
