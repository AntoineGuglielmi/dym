import { cva, VariantProps } from 'class-variance-authority'
import { ComponentProps } from 'react'
import { cn } from '@/lib/ClassName'

type SectionProps = ComponentProps<'section'> &
  VariantProps<typeof SectionVariants>

const SectionVariants = cva('Section', {
  variants: {
    variant: {
      default: '',
      other: '',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

export default function Section({
  className,
  variant,
  children,
  ...sectionProps
}: SectionProps) {
  return (
    <section
      {...sectionProps}
      className={cn(SectionVariants({ variant, className }))}
    >
      {children}
    </section>
  )
}
