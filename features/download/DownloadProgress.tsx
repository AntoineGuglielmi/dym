import Section from '../../shared/components/Section'
import type { Job } from './useMp3Download'

export default function DownloadProgress({ job }: { job: Job }) {
  return (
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
    
  )
}
