import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '../lib/ClassName'

const variants = cva('rounded-2xl', {
  variants: {
    variant: { default: 'bg-surface p-5 sm:p-10', subtle: 'bg-background p-4' },
  },
  defaultVariants: { variant: 'default' },
})

type Props = ComponentProps<'section'> & VariantProps<typeof variants>

export default function Section({ className, variant, ...props }: Props) {
  return (
    <section
      {...props}
      className={cn(variants({ variant }), className)}
    />
  )
}
