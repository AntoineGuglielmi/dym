import type { ComponentProps } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../lib/ClassName'

const variants = cva(
  'rounded-xl px-4 py-3 font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60',
  {
    variants: {
      variant: {
        primary: 'bg-accent text-background hover:opacity-90',
        secondary: 'bg-surface text-foreground',
      },
    },
    defaultVariants: { variant: 'primary' },
  },
)

type Props = ComponentProps<'button'> & VariantProps<typeof variants>

export default function Button({ className, variant, ...buttonProps }: Props) {
  return (
    <button
      {...buttonProps}
      className={cn(variants({ variant }), className)}
    />
  )
}
