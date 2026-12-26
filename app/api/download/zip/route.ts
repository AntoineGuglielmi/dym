import archiver from 'archiver'
import { readdir } from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import { NextResponse } from 'next/server'
import { jobs } from '../../../../lib/jobs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get('id')
  const job = jobs.get(id ?? '')
  if (!job) return NextResponse.json({ error: 'Tâche introuvable.' }, { status: 404 })
  if (job.state !== 'ready')
    return NextResponse.json({ error: 'Fichiers indisponibles.' }, { status: 409 })

  const files = (await readdir(job.dir)).filter((file) => file.endsWith('.mp3')).sort()
  if (!files.length)
    return NextResponse.json({ error: 'Aucun MP3 disponible.' }, { status: 404 })

  // MP3 files are already compressed: store them without recompressing.
  const archive = archiver('zip', { store: true, forceZip64: true })
  const stream = Readable.toWeb(archive) as ReadableStream<Uint8Array>
  archive.on('error', (error) => archive.destroy(error))
  for (const file of files) archive.file(path.join(job.dir, file), { name: file })
  void archive.finalize().catch((error: Error) => archive.destroy(error))

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': 'attachment; filename="dym-mp3.zip"',
      'Cache-Control': 'no-store',
    },
  })
}
