import { NextResponse } from "next/server";
import { spawn } from "node:child_process";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import archiver from "archiver";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function validUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      ["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"].includes(url.hostname);
  } catch { return false; }
}

function run(url: string, quality: string, dir: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn("yt-dlp", [
      "--no-config", "--no-progress", "--no-warnings", "--yes-playlist",
      "--playlist-end", "100", "--extract-audio", "--audio-format", "mp3",
      "--audio-quality", quality + "K", "--no-overwrites",
      "-o", path.join(dir, "%(title).120B [%(id)s].%(ext)s"), "--", url
    ], { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (chunk: Buffer) => { stderr = (stderr + chunk.toString()).slice(-4000); });
    child.on("error", error => reject(new Error(error.message.includes("ENOENT")
      ? "yt-dlp est introuvable. Installe-le et vérifie ton PATH." : error.message)));
    child.on("close", code => code === 0 ? resolve() : reject(new Error(stderr.trim() || "Échec de yt-dlp. Vérifie aussi FFmpeg.")));
  });
}

export async function POST(request: Request) {
  // Local-only application: reject cross-origin browser requests.
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  }
  let dir: string | undefined;
  try {
    const body = await request.json() as { urls?: unknown; quality?: unknown };
    if (!Array.isArray(body.urls) || body.urls.length < 1 || body.urls.length > 20 || !body.urls.every(validUrl) ||
        typeof body.quality !== "string" || !["128", "192", "256", "320"].includes(body.quality)) {
      return NextResponse.json({ error: "Fournis 1 à 20 liens YouTube valides et une qualité prise en charge." }, { status: 400 });
    }
    dir = await mkdtemp(path.join(tmpdir(), "dym-"));
    for (const url of [...new Set(body.urls as string[])]) await run(url, body.quality, dir);
    const files = (await readdir(dir)).filter(file => file.endsWith(".mp3"));
    if (!files.length) throw new Error("Aucun fichier MP3 produit.");
    const archive = archiver("zip", { zlib: { level: 0 } });
    const tempDir = dir;
    archive.on("close", () => { void rm(tempDir, { recursive: true, force: true }); });
    archive.on("error", error => { archive.destroy(error); });
    for (const file of files) archive.file(path.join(dir, file), { name: file });
    const stream = Readable.toWeb(archive) as ReadableStream<Uint8Array>;
    void archive.finalize().catch(error => archive.destroy(error));
    return new Response(stream, { headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="dym-audio.zip"',
      "Cache-Control": "no-store"
    } });
  } catch (error) {
    if (dir) await rm(dir, { recursive: true, force: true });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Erreur inattendue." }, { status: 500 });
  }
}
