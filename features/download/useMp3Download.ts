'use client'

import { useEffect, useRef, useState } from 'react'
import { split, type Values } from './downloadForm'

export type Job = {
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

export function useMp3Download() {
  const [message, setMessage] = useState('')
  const [job, setJob] = useState<Job | null>(null)
  const active = useRef<AbortController | null>(null)

  useEffect(() => () => active.current?.abort(), [])

  async function download(values: Values) {
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    const { signal } = controller
    setMessage('')
    setJob(null)
    try {
      let current = await readJob(
        await fetch('/api/download', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            urls: split(values.urls),
            quality: values.quality,
          }),
        }),
      )
      setJob(current)
      while (current.state === 'running') {
        await new Promise((resolve) => setTimeout(resolve, 750))
        if (signal.aborted) return
        current = await readJob(
          await fetch('/api/download?id=' + encodeURIComponent(current.id), {
            cache: 'no-store',
            signal,
          }),
        )
        setJob(current)
      }
      if (current.state === 'error')
        throw new Error(current.error || 'La conversion a échoué.')
      const response = await fetch(
        '/api/download?files=1&id=' + encodeURIComponent(current.id),
        { signal },
      )
      if (!response.ok)
        throw new Error('Impossible de récupérer la liste des MP3.')
      const { files } = (await response.json()) as { files: string[] }
      for (const file of files) {
        if (signal.aborted) return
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
      if (signal.aborted) return
      setMessage(
        'Téléchargement des MP3 demandé au navigateur.' +
          (current.error
            ? ' Certaines pistes ont échoué : ' + current.error
            : ''),
      )
    } catch (error) {
      if (!signal.aborted)
        setMessage(error instanceof Error ? error.message : 'Erreur inattendue.')
    }
  }

  return { download, job, message }
}
