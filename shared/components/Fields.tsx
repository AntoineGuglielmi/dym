'use client'

import { useId, type ComponentProps, type ReactNode } from 'react'
import { useFormContext, type FieldValues, type Path } from 'react-hook-form'
import { cn } from '../lib/ClassName'

const control =
  'w-full rounded-xl border border-border bg-background px-4 py-3 text-foreground focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-60'

type FieldProps<T extends FieldValues> = {
  name: Path<T>
  label: string
  hint?: string
  className?: string
}

function Shell({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string
  label: string
  hint?: string
  error?: string
  children: ReactNode
}) {
  return (
    <div className="grid gap-2">
      <label
        htmlFor={id}
        className="font-semibold"
      >
        {label}
      </label>
      {children}
      {hint && (
        <small
          id={id + '-hint'}
          className="text-muted"
        >
          {hint}
        </small>
      )}
      {error && (
        <small
          id={id + '-error'}
          role="alert"
          className="text-red-400"
        >
          {error}
        </small>
      )}
    </div>
  )
}

export function TextareaField<T extends FieldValues>({
  name,
  label,
  hint,
  className,
  ...props
}: FieldProps<T> & Omit<ComponentProps<'textarea'>, 'name'>) {
  const { register, getFieldState, formState } = useFormContext<T>()
  const id = useId(),
    error = getFieldState(name, formState).error?.message
  return (
    <Shell {...{ id, label, hint, error }}>
      <textarea
        {...props}
        {...register(name)}
        id={id}
        aria-invalid={!!error}
        aria-describedby={
          error ? id + '-error' : hint ? id + '-hint' : undefined
        }
        className={cn(control, className)}
      />
    </Shell>
  )
}

export function InputField<T extends FieldValues>({
  name,
  label,
  hint,
  className,
  ...props
}: FieldProps<T> & Omit<ComponentProps<'input'>, 'name'>) {
  const { register, getFieldState, formState } = useFormContext<T>()
  const id = useId(),
    error = getFieldState(name, formState).error?.message
  return (
    <Shell {...{ id, label, hint, error }}>
      <input
        {...props}
        {...register(name)}
        id={id}
        aria-invalid={!!error}
        aria-describedby={
          error ? id + '-error' : hint ? id + '-hint' : undefined
        }
        className={cn(control, className)}
      />
    </Shell>
  )
}

export function SelectField<T extends FieldValues>({
  name,
  label,
  hint,
  className,
  children,
  ...props
}: FieldProps<T> & Omit<ComponentProps<'select'>, 'name'>) {
  const { register, getFieldState, formState } = useFormContext<T>()
  const id = useId(),
    error = getFieldState(name, formState).error?.message
  return (
    <Shell {...{ id, label, hint, error }}>
      <select
        {...props}
        {...register(name)}
        id={id}
        aria-invalid={!!error}
        aria-describedby={
          error ? id + '-error' : hint ? id + '-hint' : undefined
        }
        className={cn(control, className)}
      >
        {children}
      </select>
    </Shell>
  )
}
