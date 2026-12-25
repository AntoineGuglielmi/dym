'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { schema, split, type Values } from './downloadForm'

export function useDownloadForm() {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { urls: '', quality: '192' },
  })
  const count = split(form.watch('urls')).length
  return { form, count }
}
