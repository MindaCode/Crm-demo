import type { HTMLAttributes } from 'react';
import clsx from 'clsx';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'clickable' | 'highlighted';
  title?: string;
}

export function Card({ variant = 'default', title, className, children, ...rest }: CardProps) {
  return (
    <div
      className={clsx(
        'rounded-2xl border bg-surface p-5 transition-all duration-200',
        variant === 'default' && 'border-line/60 shadow-[var(--shadow-sm)]',
        variant === 'clickable' && [
          'cursor-pointer border-line/60 shadow-[var(--shadow-sm)]',
          'hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5 hover:border-brand-primary/30',
        ],
        variant === 'highlighted' && [
          'border-brand-primary/25 shadow-[var(--shadow-glow)]',
          'bg-gradient-to-br from-surface to-brand-primary/[0.03]',
        ],
        className
      )}
      {...rest}
    >
      {title && (
        <h3 className="mb-3 text-sm font-semibold tracking-tight text-content-primary">{title}</h3>
      )}
      {children}
    </div>
  );
}
