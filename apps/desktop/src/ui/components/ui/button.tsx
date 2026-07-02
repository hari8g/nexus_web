import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type ButtonHTMLAttributes } from 'react';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium text-sm transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed titlebar-no-drag',
  {
    variants: {
      variant: {
        primary: 'nexus-btn-primary text-white',
        secondary:
          'bg-bg-elevated text-fg-primary border border-border-default shadow-sm hover:bg-bg-overlay hover:shadow-md',
        ghost: 'text-fg-secondary hover:text-fg-primary hover:bg-bg-highlight',
        danger: 'bg-nexus-red text-white hover:opacity-90 shadow-sm',
        accept: 'bg-nexus-green text-white hover:opacity-90 font-semibold shadow-sm',
        reject:
          'bg-bg-overlay text-fg-secondary border border-border-default hover:bg-bg-highlight',
      },
      size: {
        xs: 'px-2.5 py-1 text-xs h-7 rounded-md',
        sm: 'px-3 py-1.5 h-8',
        md: 'px-4 py-2 h-9',
        lg: 'px-5 py-2.5 h-10 text-base rounded-xl',
        icon: 'p-1.5 h-8 w-8',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'sm' },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={buttonVariants({ variant, size, className })} {...props} />
  ),
);
Button.displayName = 'Button';
