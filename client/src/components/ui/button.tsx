import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/60 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-teal-600 text-white shadow-sm shadow-teal-600/25 hover:bg-teal-500 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400',
        secondary:
          'bg-zinc-900/6 text-zinc-900 hover:bg-zinc-900/10 border border-zinc-900/10 dark:bg-white/8 dark:text-zinc-100 dark:hover:bg-white/14 dark:border-white/10',
        ghost:
          'text-zinc-700 hover:bg-zinc-900/6 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/8 dark:hover:text-white',
        destructive:
          'bg-rose-600 text-white shadow-sm hover:bg-rose-500 dark:bg-rose-500/90 dark:hover:bg-rose-500',
        outline:
          'border border-zinc-900/15 bg-transparent text-zinc-900 hover:bg-zinc-900/5 dark:border-white/15 dark:text-zinc-100 dark:hover:bg-white/6',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-8 px-3 text-xs rounded-lg',
        lg: 'h-11 px-6 text-sm rounded-xl',
        icon: 'h-9 w-9 p-0 rounded-xl',
        'icon-sm': 'h-7 w-7 p-0 rounded-lg',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
