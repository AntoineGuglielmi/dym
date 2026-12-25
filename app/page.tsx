'use client'

import Header from '../shared/components/Header'
import Section from '../shared/components/Section'
import DownloadForm from '../features/download/DownloadForm'
import DownloadProgress from '../features/download/DownloadProgress'
import { useMp3Download } from '../features/download/useMp3Download'

export default function Home() {
  const { download, job, message } = useMp3Download()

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
        <DownloadForm download={download} />
        {job && <DownloadProgress job={job} />}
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
