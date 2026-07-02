import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export function ScrollPane({
  header,
  footer,
  children,
  className,
  bodyClassName,
}: {
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <div className={cn('flex h-full min-h-0 flex-col overflow-hidden', className)}>
      {header ? <div className="shrink-0">{header}</div> : null}
      <div
        className={cn(
          'min-h-0 flex-1 overflow-y-auto overscroll-contain',
          bodyClassName,
        )}
      >
        {children}
      </div>
      {footer ? <div className="shrink-0">{footer}</div> : null}
    </div>
  );
}
