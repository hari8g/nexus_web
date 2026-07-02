import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { X } from 'lucide-react';
import { FEATURE_TOUR_STEPS } from './feature-tour-steps';

type Rect = {
  top: number;
  left: number;
  width: number;
  height: number;
};

const STATUS_LEGEND = [
  { color: 'text-nexus-blue', dot: 'bg-nexus-blue', name: 'Blue', label: 'Working' },
  { color: 'text-nexus-green', dot: 'bg-nexus-green', name: 'Green', label: 'Done' },
  { color: 'text-nexus-amber', dot: 'bg-nexus-amber', name: 'Yellow', label: 'Waiting for your response' },
  { color: 'text-nexus-red', dot: 'bg-nexus-red', name: 'Red', label: 'Error' },
] as const;

const PAD = 8;

function measureTarget(selector: string): Rect | null {
  const elements = document.querySelectorAll(selector);
  for (const el of elements) {
    if (!(el instanceof HTMLElement)) continue;
    el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    const box = el.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0) continue;
    return {
      top: box.top - PAD,
      left: box.left - PAD,
      width: box.width + PAD * 2,
      height: box.height + PAD * 2,
    };
  }
  return null;
}

export function FeatureTour({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<Rect | null>(null);

  const step = FEATURE_TOUR_STEPS[stepIndex];
  const isLast = stepIndex === FEATURE_TOUR_STEPS.length - 1;

  const updateRect = useCallback(() => {
    if (!open || !step) {
      setTargetRect(null);
      return;
    }
    setTargetRect(step.target ? measureTarget(step.target) : null);
  }, [open, step]);

  useLayoutEffect(() => {
    if (!open) {
      setStepIndex(0);
      setTargetRect(null);
      return;
    }
    updateRect();
  }, [open, stepIndex, updateRect]);

  useEffect(() => {
    if (!open) return;
    const onResize = () => updateRect();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    const timer = window.setInterval(updateRect, 200);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
      window.clearInterval(timer);
    };
  }, [open, updateRect]);

  if (!open || !step) return null;

  const popoverStyle = (() => {
    if (!targetRect) {
      return {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        maxWidth: 320,
      } as const;
    }

    const margin = 16;
    const popoverWidth = 300;

    if (step.placement === 'right') {
      return {
        top: Math.max(margin, targetRect.top),
        left: Math.min(window.innerWidth - popoverWidth - margin, targetRect.left + targetRect.width + margin),
        maxWidth: popoverWidth,
      } as const;
    }

    if (step.placement === 'bottom') {
      return {
        top: targetRect.top + targetRect.height + margin,
        left: Math.max(
          margin,
          Math.min(targetRect.left, window.innerWidth - popoverWidth - margin),
        ),
        maxWidth: popoverWidth,
      } as const;
    }

    return {
      top: Math.max(margin, targetRect.top - margin),
      left: Math.max(
        margin,
        Math.min(targetRect.left, window.innerWidth - popoverWidth - margin),
      ),
      transform: 'translateY(-100%)',
      maxWidth: popoverWidth,
    } as const;
  })();

  const handleNext = () => {
    if (isLast) {
      onClose();
      return;
    }
    setStepIndex((i) => i + 1);
  };

  const handleBack = () => {
    if (stepIndex === 0) return;
    setStepIndex((i) => i - 1);
  };

  return (
    <div className="fixed inset-0 z-[200] titlebar-no-drag" role="dialog" aria-modal="true">
      {targetRect ? (
        <>
          <div
            className="pointer-events-none absolute bg-black/55 transition-all duration-200"
            style={{ top: 0, left: 0, right: 0, height: Math.max(0, targetRect.top) }}
          />
          <div
            className="pointer-events-none absolute bg-black/55 transition-all duration-200"
            style={{
              top: targetRect.top,
              left: 0,
              width: Math.max(0, targetRect.left),
              height: targetRect.height,
            }}
          />
          <div
            className="pointer-events-none absolute bg-black/55 transition-all duration-200"
            style={{
              top: targetRect.top,
              left: targetRect.left + targetRect.width,
              right: 0,
              height: targetRect.height,
            }}
          />
          <div
            className="pointer-events-none absolute bg-black/55 transition-all duration-200"
            style={{
              top: targetRect.top + targetRect.height,
              left: 0,
              right: 0,
              bottom: 0,
            }}
          />
          <div
            className="pointer-events-none absolute rounded-xl ring-2 ring-nexus-blue/80 ring-offset-2 ring-offset-transparent transition-all duration-200"
            style={{
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
            }}
          />
        </>
      ) : (
        <div className="absolute inset-0 bg-black/55" />
      )}

      <div
        className="absolute rounded-2xl border border-border-subtle bg-bg-base p-4 shadow-2xl"
        style={popoverStyle}
      >
        <div className="mb-2 flex items-start justify-between gap-3">
          <h3 className="text-[15px] font-semibold text-fg-primary">{step.title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-fg-tertiary hover:bg-bg-overlay hover:text-fg-secondary"
            aria-label="Close tour"
          >
            <X size={14} />
          </button>
        </div>

        <p className="text-[13px] leading-relaxed text-fg-secondary">{step.description}</p>

        {step.showStatusLegend && (
          <ul className="mt-3 space-y-1.5 text-[12px] text-fg-secondary">
            {STATUS_LEGEND.map((item) => (
              <li key={item.name} className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${item.dot}`} />
                <span>
                  <span className={`font-medium ${item.color}`}>{item.name}</span>
                  {' — '}
                  {item.label}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-[11px] tabular-nums text-fg-tertiary">
            {stepIndex + 1}/{FEATURE_TOUR_STEPS.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBack}
              disabled={stepIndex === 0}
              className="rounded-lg border border-border-subtle px-3 py-1.5 text-[12px] font-medium text-fg-secondary transition-colors hover:bg-bg-overlay disabled:cursor-not-allowed disabled:opacity-40"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="rounded-lg bg-nexus-blue px-3 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-nexus-blue/90"
            >
              {isLast ? 'Finish' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
