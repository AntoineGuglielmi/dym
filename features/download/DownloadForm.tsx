'use client'

import { FormProvider } from 'react-hook-form'
import Button from '../../shared/components/Button'
import { TextareaField, SelectField } from '../../shared/components/Fields'
import type { Values } from './downloadForm'
import { useDownloadForm } from './useDownloadForm'

export default function DownloadForm({
  download,
}: {
  download: (values: Values) => Promise<void>
}) {
  const { form, count } = useDownloadForm()
  const busy = form.formState.isSubmitting

  return (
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
  )
}
