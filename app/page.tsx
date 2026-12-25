'use client'
import { useState } from 'react'
import { useForm, FormProvider } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import Header from '../shared/components/Header'
import Section from '../shared/components/Section'
import Button from '../shared/components/Button'
import { TextareaField, SelectField } from '../shared/components/Fields'

const validUrl = (value: string) => {
  try {
    const u = new URL(value)
    return (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      !u.port &&
      [
        'youtube.com',
        'www.youtube.com',
        'm.youtube.com',
        'music.youtube.com',
        'youtu.be',
      ].includes(u.hostname)
    )
  } catch {
    return false
  }
}

const split = (value: string) => value.split(/\s+/).filter(Boolean)

const schema = z.object({
  urls: z
    .string()
    .refine(
      (v) =>
        split(v).length > 0 &&
        split(v).length <= 20 &&
        split(v).every(validUrl),
      'Saisis de 1 à 20 liens YouTube valides.',
    ),
  quality: z.enum(['128', '192', '256', '320']),
})

type Values = z.infer<typeof schema>

type Job = {
  id: string
  state: 'running' | 'ready' | 'error'
  index: number
  total: number
  phase: string
  percent: number | null
  error?: string
  downloading: number
  converting: number
  concurrency: number
}

async function readJob(response: Response): Promise<Job> {
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Erreur de conversion.')
  return data as Job
}

export default function Home() {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { urls: '', quality: '192' },
  })
  const [message, setMessage] = useState('')
  const [job, setJob] = useState<Job | null>(null)
  const busy = form.formState.isSubmitting
  const count = split(form.watch('urls')).length

  async function download(values: Values) {
    setMessage('')
    setJob(null)
    try {
      let current = await readJob(
        await fetch('/api/download', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            urls: split(values.urls),
            quality: values.quality,
          }),
        }),
      )
      setJob(current)
      while (current.state === 'running') {
        await new Promise((resolve) => setTimeout(resolve, 750))
        current = await readJob(
          await fetch('/api/download?id=' + encodeURIComponent(current.id), {
            cache: 'no-store',
          }),
        )
        setJob(current)
      }
      if (current.state === 'error')
        throw new Error(current.error || 'La conversion a échoué.')
      const response = await fetch(
        '/api/download?files=1&id=' + encodeURIComponent(current.id),
      )
      if (!response.ok)
        throw new Error('Impossible de récupérer la liste des MP3.')
      const { files } = (await response.json()) as { files: string[] }
      for (const file of files) {
        const link = document.createElement('a')
        link.href =
          '/api/download?id=' +
          encodeURIComponent(current.id) +
          '&file=' +
          encodeURIComponent(file)
        link.download = file
        document.body.appendChild(link)
        link.click()
        link.remove()
        if (files.length > 1)
          await new Promise((resolve) => setTimeout(resolve, 500))
      }
      setMessage(
        'Téléchargement des MP3 demandé au navigateur.' +
          (current.error
            ? ' Certaines pistes ont échoué : ' + current.error
            : ''),
      )
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erreur inattendue.')
    }
  }

  return (
    <main className="mx-auto w-[min(760px,calc(100%-32px))] py-12">
      <Header />
      <Section>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Convertir en MP3
        </h1>
        <p className="mt-3 leading-relaxed text-muted">
          Colle des liens YouTube ou une playlist pour récupérer les pistes
          audio.
        </p>
        <FormProvider {...form}>
          <form
            onSubmit={form.handleSubmit(download)}
            className="mt-7 grid gap-4"
          >
            <TextareaField<Values>
              name="urls"
              label="URLs YouTube"
              rows={7}
              disabled={busy}
              placeholder={
                'https://www.youtube.com/watch?v=...\nhttps://www.youtube.com/playlist?list=...'
              }
              hint={count + ' lien(s) · Un lien par ligne, playlist acceptée'}
            />
            <SelectField<Values>
              name="quality"
              label="Qualité MP3"
              disabled={busy}
            >
              {[128, 192, 256, 320].map((q) => (
                <option
                  key={q}
                  value={q}
                >
                  {q} kbps
                </option>
              ))}
            </SelectField>
            <Button
              type="submit"
              disabled={busy || count === 0}
            >
              {busy ? 'Conversion en cours…' : 'Télécharger les MP3'}
            </Button>
          </form>
        </FormProvider>
        {job && (
          <Section
            variant="subtle"
            className="mt-6"
            aria-label="Avancement de la conversion"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <strong>{job.phase}</strong>
              <span className="text-sm text-muted">
                Pistes terminées : {job.index} / {job.total}
              </span>
            </div>
            {job.state === 'running' && (
              <p className="mt-2 text-sm text-muted">
                Téléchargements : {job.downloading}/{job.concurrency} ·
                Conversions : {job.converting}/3
              </p>
            )}
            {job.percent !== null && (
              <div
                role="progressbar"
                aria-label="Progression globale"
                aria-valuenow={job.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-4 h-2.5 overflow-hidden rounded-full bg-border"
              >
                <div
                  className="h-full rounded-full bg-accent transition-[width]"
                  style={{ width: job.percent + '%' }}
                />
              </div>
            )}
          </Section>
        )}
        <div
          className="mt-3 break-words"
          role="status"
          aria-live="polite"
        >
          {message}
        </div>
      </Section>
      <footer className="mt-5 text-sm text-muted">
        Usage local · Télécharge uniquement les contenus que tu es autorisé à
        utiliser.
      </footer>
    </main>
  )
}
