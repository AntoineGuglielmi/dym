import { spawn } from "node:child_process";
import { mkdtemp, readdir, rm, rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";

type Job = {
  id: string; state: "running" | "ready" | "error"; index: number; total: number;
  phase: string; percent: number | null; title: string; error?: string; dir: string;
  downloading: number; converting: number; concurrency: number;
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


function execute(command: string, args: string[], onLine?: (line: string) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let pending = "", stderr = "";
    child.stdout.on("data", (chunk: Buffer) => {
      pending += chunk.toString();
      const lines = pending.split(/\r?\n/); pending = lines.pop() ?? "";
      lines.forEach(line => onLine?.(line));
    });
    child.stderr.on("data", (chunk: Buffer) => { stderr = (stderr + chunk.toString()).slice(-4000); });
    child.on("error", error => reject(new Error(command + " : " + error.message)));
    child.on("close", code => {
      if (pending) onLine?.(pending);
      if (code === 0) resolve();
      else reject(new Error(stderr.trim().slice(-1000) || command + " a échoué."));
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
      const ids = output.split(/\r?\n/).map(x => x.trim()).filter(x => /^[a-zA-Z0-9_-]{11}$/.test(x));
      if (!ids.length) { reject(new Error("Aucune vidéo trouvée.")); return; }
      resolve(ids.map(id => "https://www.youtube.com/watch?v=" + id));
    });
  });
}


async function download(url: string, dir: string): Promise<string> {
  let file = "";
  await execute("yt-dlp", ["--no-config", "--newline", "--no-progress", "--js-runtimes", "node",
    "--retries", "2", "--fragment-retries", "2", "--extractor-retries", "2",
    "--format", "bestaudio/best", "--no-playlist", "--no-overwrites",
    "--print", "after_move:DYM_FILE:%(filepath)s", "--no-simulate",
    "-o", path.join(dir, "%(title).120B [%(id)s].%(ext)s"), "--", url],
    line => { if (line.startsWith("DYM_FILE:")) file = line.slice(9); });
  if (!file || path.dirname(file) !== dir) throw new Error("Fichier audio introuvable.");
  return file;
}

async function convert(file: string, quality: string) {
  const output = file.slice(0, -path.extname(file).length) + ".mp3";
  const temp = output + ".part";
  try {
    await execute("ffmpeg", ["-nostdin", "-hide_banner", "-loglevel", "error", "-y",
      "-i", file, "-vn", "-c:a", "libmp3lame", "-b:a", quality + "k", "-f", "mp3", temp]);
    await rename(temp, output);
    if (file !== output) await rm(file, { force: true });
  } catch (error) {
    await rm(temp, { force: true });
    throw error;
  }
}

export async function startJob(urls: string[], quality: string) {
  const dir = await mkdtemp(path.join(tmpdir(), "dym-"));
  const job: Job = { id: randomUUID(), state: "running", index: 0, total: urls.length,
    phase: "Analyse des liens / playlists", percent: null, title: "", dir,
    downloading: 0, converting: 0, concurrency: 3 };
  jobs.set(job.id, job);
  void (async () => {
    try {
      const tracks: string[] = [];
      for (const url of urls) tracks.push(...await expand(url));
      const queue = [...new Set(tracks)];
      job.total = queue.length;
      job.phase = "Téléchargement et conversion en parallèle";
      job.percent = 0;
      let next = 0, completed = 0, successes = 0, streak = 0;
      const errors: string[] = [];
      const pending: string[] = [];
      const waiters: (() => void)[] = [];
      let downloadsDone = false;
      const wake = () => { for (const fn of waiters.splice(0)) fn(); };
      const wait = () => new Promise<void>(resolve => waiters.push(resolve));
      const finish = () => { job.index = ++completed; job.percent = Math.round(completed / queue.length * 100); };
      async function converter() {
        while (true) {
          if (!pending.length) {
            if (downloadsDone) return;
            await wait(); continue;
          }
          const file = pending.shift()!;
          job.converting++;
          try { await convert(file, quality); successes++; }
          catch (error) { errors.push(error instanceof Error ? error.message : "Conversion impossible."); }
          finally { job.converting--; finish(); }
        }
      }
      const converters = Array.from({ length: 3 }, () => converter());
      await new Promise<void>(resolve => {
        let active = 0, cooldownUntil = 0;
        function pump() {
          if (Date.now() < cooldownUntil) {
            setTimeout(pump, cooldownUntil - Date.now()); return;
          }
          while (active < job.concurrency && next < queue.length) {
            const url = queue[next++];
            active++; job.downloading++;
            void (async () => {
              try {
                pending.push(await download(url, dir));
                wake();
                if (++streak >= 10) { job.concurrency = Math.min(5, job.concurrency + 1); streak = 0; }
              } catch (error) {
                const message = error instanceof Error ? error.message : "Téléchargement impossible.";
                errors.push(message); finish(); streak = 0;
                if (/403|429|too many requests|forbidden/i.test(message)) {
                  job.concurrency = Math.max(1, job.concurrency - 1);
                  cooldownUntil = Math.max(cooldownUntil, Date.now() + 5000);
                }
              } finally {
                active--; job.downloading--;
                if (next === queue.length && active === 0) { downloadsDone = true; wake(); resolve(); }
                else pump();
              }
            })();
          }
        }
        pump();
      });
      await Promise.all(converters);
      if (!successes || !(await readdir(dir)).some(f => f.endsWith(".mp3"))) throw new Error(errors[0] || "Aucun fichier MP3 produit.");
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
