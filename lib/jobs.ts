import { spawn } from "node:child_process";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";

type Job = {
  id: string; state: "running" | "ready" | "error"; index: number; total: number;
  phase: string; percent: number | null; title: string; error?: string; dir: string;
};
const globalJobs = globalThis as typeof globalThis & { dymJobs?: Map<string, Job> };
export const jobs = globalJobs.dymJobs ??= new Map<string, Job>();

export function validUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password && !u.port &&
      ["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"].includes(u.hostname);
  } catch { return false; }
}

function run(url: string, quality: string, job: Job): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn("yt-dlp", [
      "--no-config", "--newline", "--progress", "--js-runtimes", "node",
      "--retries", "2", "--fragment-retries", "2", "--extractor-retries", "2",
      "--format", "bestaudio/best", "--no-playlist",
      "--extract-audio", "--audio-format", "mp3", "--audio-quality", quality + "K", "--no-overwrites",
      "--progress-template", "download:DYM_PROGRESS:%(progress._percent_str)s",
      "--print", "before_dl:DYM_TITLE:%(title)s",
      "--print", "post_process:DYM_CONVERT",
      "--no-simulate", "-o", path.join(job.dir, "%(title).120B [%(id)s].%(ext)s"), "--", url
    ], { stdio: ["ignore", "pipe", "pipe"] });
    let pending = "", stderr = "";
    child.stdout.on("data", (chunk: Buffer) => {
      pending += chunk.toString();
      const lines = pending.split(/\r?\n/); pending = lines.pop() ?? "";
      for (const line of lines) {
        if (line.startsWith("DYM_TITLE:")) { /* Track progress is aggregated at job level. */ }
        else if (line.startsWith("DYM_PROGRESS:")) {
          const n = parseFloat(line.slice(13).trim());
          if (Number.isFinite(n)) { /* Per-track progress is not a global percentage. */ }
        } else if (line.startsWith("DYM_CONVERT")) { /* Conversion runs in parallel. */ }
      }
    });
    child.stderr.on("data", (chunk: Buffer) => { stderr = (stderr + chunk.toString()).slice(-4000); });
    child.on("error", error => reject(new Error(error.message.includes("ENOENT") ? "yt-dlp est introuvable. Vérifie ton PATH." : error.message)));
    child.on("close", code => {
      if (code === 0) { resolve(); return; }
      const lines = stderr.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      const lastError = [...lines].reverse().find(line => line.includes("ERROR:")) ?? lines.at(-1);
      const detail = lastError?.replace(/^.*?ERROR:\s*/, "").slice(0, 500);
      if (stderr.includes("403") || stderr.includes("Forbidden")) {
        reject(new Error("YouTube refuse le téléchargement (HTTP 403). Mets yt-dlp à jour et vérifie que Node.js est accessible. " + (detail ?? "")));
      } else {
        reject(new Error(detail || "Échec de yt-dlp. Vérifie aussi FFmpeg."));
      }
    });
  });
}

// Resolve playlists once, then process individual videos with bounded concurrency.
function expand(url: string): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const child = spawn("yt-dlp", [
      "--no-config", "--js-runtimes", "node", "--flat-playlist",
      "--skip-download", "--print", "%(id)s", "--yes-playlist", "--", url
    ], { stdio: ["ignore", "pipe", "pipe"] });
    let output = "", errors = "";
    child.stdout.on("data", (chunk: Buffer) => { output += chunk.toString(); });
    child.stderr.on("data", (chunk: Buffer) => { errors = (errors + chunk.toString()).slice(-2000); });
    child.on("error", reject);
    child.on("close", code => {
      if (code !== 0) { reject(new Error(errors.trim() || "Impossible de lire la playlist.")); return; }
      const ids = output.split(/\\r?\\n/).map(x => x.trim()).filter(x => /^[a-zA-Z0-9_-]{11}$/.test(x));
      if (!ids.length) { reject(new Error("Aucune vidéo trouvée.")); return; }
      resolve(ids.map(id => "https://www.youtube.com/watch?v=" + id));
    });
  });
}

export async function startJob(urls: string[], quality: string) {
  const dir = await mkdtemp(path.join(tmpdir(), "dym-"));
  const job: Job = { id: randomUUID(), state: "running", index: 0, total: urls.length, phase: "Analyse des liens / playlists", percent: null, title: "", dir };
  jobs.set(job.id, job);
  void (async () => {
    try {
      const tracks: string[] = [];
      for (const url of urls) tracks.push(...await expand(url));
      const queue = [...new Set(tracks)];
      job.total = queue.length;
      job.index = 0;
      job.phase = "Téléchargement et conversion en parallèle";
      job.percent = 0;
      let next = 0, completed = 0;
      const errors: string[] = [];
      async function worker() {
        while (next < queue.length) {
          const url = queue[next++];
          try { await run(url, quality, job); }
          catch (error) { errors.push(error instanceof Error ? error.message : "Erreur de téléchargement."); }
          completed++;
          job.index = completed;
          job.percent = Math.round(completed / queue.length * 100);
        }
      }
      await Promise.all(Array.from({ length: Math.min(3, queue.length) }, () => worker()));
      if (!(await readdir(dir)).some(f => f.endsWith(".mp3"))) throw new Error(errors[0] || "Aucun fichier MP3 produit.");
      job.phase = errors.length ? `MP3 prêts (${errors.length} échec(s))` : "MP3 prêts";
      if (errors.length) job.error = errors[0];
      job.state = "ready";
    } catch (error) {
      job.state = "error"; job.error = error instanceof Error ? error.message : "Erreur inattendue.";
      await rm(dir, { recursive: true, force: true });
    } finally {
      const timer = setTimeout(() => { jobs.delete(job.id); void rm(dir, { recursive: true, force: true }); }, 30 * 60 * 1000);
      timer.unref();
    }
  })();
  return job;
}

export function publicJob(job: Job) {
  const { dir: _dir, ...status } = job;
  return status;
}
