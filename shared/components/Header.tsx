import type { ComponentProps } from 'react'
import { cn } from '../lib/ClassName'

export default function Header({
  className,
  ...props
}: ComponentProps<'header'>) {
  return (
    <header
      {...props}
      className={cn('mb-8 flex items-center gap-4', className)}
    >
      <span className="text-3xl font-extrabold tracking-tighter text-accent">
        DYM
      </span>
      <span className="text-xs tracking-widest text-muted">
        LOCAL AUDIO TOOL
      </span>
    </header>
  )
}
