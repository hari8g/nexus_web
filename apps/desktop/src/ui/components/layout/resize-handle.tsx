import type { MouseEvent as ReactMouseEvent } from 'react';

export function ResizeHandle({
  axis,
  onResize,
  min,
  max,
  invert,
}: {
  axis: 'horizontal' | 'vertical';
  onResize: (size: number) => void;
  min: number;
  max?: number;
  invert?: boolean;
}) {
  const isHorizontal = axis === 'horizontal';

  return (
    <div
      role="separator"
      aria-orientation={isHorizontal ? 'vertical' : 'horizontal'}
      className={
        isHorizontal
          ? 'group relative w-px shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-nexus-blue/20'
          : 'group relative h-px shrink-0 cursor-row-resize bg-transparent transition-colors hover:bg-nexus-blue/20'
      }
      onMouseDown={(startE: ReactMouseEvent<HTMLDivElement>) => {
        startE.preventDefault();
        const sizeEl = (invert
          ? startE.currentTarget.nextElementSibling
          : startE.currentTarget.previousElementSibling) as HTMLElement | null;
        const startSize = isHorizontal
          ? (sizeEl?.getBoundingClientRect().width ?? min)
          : (sizeEl?.getBoundingClientRect().height ?? min);
        const startPos = isHorizontal ? startE.clientX : startE.clientY;

        const onMove = (e: MouseEvent) => {
          const delta = isHorizontal
            ? invert
              ? startPos - e.clientX
              : e.clientX - startPos
            : startPos - e.clientY;
          const next = startSize + delta;
          onResize(max ? Math.min(max, Math.max(min, next)) : Math.max(min, next));
        };

        const onUp = () => {
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
        };

        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      }}
    />
  );
}
