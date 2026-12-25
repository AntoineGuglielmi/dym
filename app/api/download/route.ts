import { NextResponse } from "next/server";
import { jobs, publicJob, startJob, validUrl } from "../../../lib/jobs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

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
  if (params.get("files") !== "1" && !params.has("file")) return NextResponse.json(publicJob(job), { headers: { "Cache-Control": "no-store" } });
  if (job.state !== "ready") return NextResponse.json({ error: "Fichiers indisponibles." }, { status: 409 });
  const files = (await readdir(job.dir)).filter(f => f.endsWith(".mp3")).sort();
  if (params.get("files") === "1") return NextResponse.json({ files }, { headers: { "Cache-Control": "no-store" } });
  const name = params.get("file");
  if (!name || !files.includes(name)) return NextResponse.json({ error: "Fichier introuvable." }, { status: 404 });
  const data = await readFile(path.join(job.dir, name));
  return new Response(new Uint8Array(data), { headers: {
    "Content-Type": "audio/mpeg",
    "Content-Disposition": "attachment; filename*=UTF-8''" + encodeURIComponent(name).replace(/['()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase()),
    "Cache-Control": "no-store"
  } });
}
