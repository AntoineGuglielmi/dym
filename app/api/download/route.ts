import { NextResponse } from "next/server";
import { jobs, publicJob, startJob, validUrl } from "../../../lib/jobs";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import archiver from "archiver";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  try {
    const body = await request.json() as { urls?: unknown; quality?: unknown };
    if (!Array.isArray(body.urls) || body.urls.length < 1 || body.urls.length > 20 || !body.urls.every(validUrl) ||
        typeof body.quality !== "string" || !["128", "192", "256", "320"].includes(body.quality))
      return NextResponse.json({ error: "Fournis 1 à 20 liens YouTube valides et une qualité prise en charge." }, { status: 400 });
    const job = await startJob([...new Set(body.urls as string[])], body.quality);
    return NextResponse.json(publicJob(job), { status: 202 });
  } catch {
    return NextResponse.json({ error: "Impossible de démarrer la conversion." }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const job = jobs.get(params.get("id") ?? "");
  if (!job) return NextResponse.json({ error: "Tâche introuvable." }, { status: 404 });
  if (params.get("zip") !== "1") return NextResponse.json(publicJob(job), { headers: { "Cache-Control": "no-store" } });
  if (job.state !== "ready") return NextResponse.json({ error: "Archive indisponible." }, { status: 409 });
  const files = (await readdir(job.dir)).filter(f => f.endsWith(".mp3"));
  const archive = archiver("zip", { zlib: { level: 0 } });
  archive.on("error", error => archive.destroy(error));
  for (const file of files) archive.file(path.join(job.dir, file), { name: file });
  const stream = Readable.toWeb(archive) as ReadableStream<Uint8Array>;
  void archive.finalize().catch(error => archive.destroy(error));
  return new Response(stream, { headers: {
    "Content-Type": "application/zip", "Content-Disposition": 'attachment; filename="dym-audio.zip"', "Cache-Control": "no-store"
  } });
}
