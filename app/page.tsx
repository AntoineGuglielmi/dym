"use client";

import { useState } from "react";

type Job = { id: string; state: "running" | "ready" | "error"; index: number; total: number; phase: string; percent: number | null; title: string; error?: string };

async function readJob(response: Response): Promise<Job> {
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Erreur de conversion.");
  return data as Job;
}

export default function Home() {
  const [urls, setUrls] = useState("");
  const [quality, setQuality] = useState("192");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [job, setJob] = useState<Job | null>(null);
  const count = urls.split(/\s+/).filter(Boolean).length;

  async function download(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage(""); setJob(null);
    try {
      let current = await readJob(await fetch("/api/download", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls: urls.split(/\s+/).filter(Boolean), quality }),
      }));
      setJob(current);
      while (current.state === "running") {
        await new Promise(resolve => setTimeout(resolve, 750));
        current = await readJob(await fetch("/api/download?id=" + encodeURIComponent(current.id), { cache: "no-store" }));
        setJob(current);
      }
      if (current.state === "error") throw new Error(current.error || "La conversion a échoué.");
      const response = await fetch("/api/download?files=1&id=" + encodeURIComponent(current.id));
      if (!response.ok) throw new Error("Impossible de récupérer la liste des MP3.");
      const { files } = await response.json() as { files: string[] };
      for (const file of files) {
        const link = document.createElement("a");
        link.href = "/api/download?id=" + encodeURIComponent(current.id) + "&file=" + encodeURIComponent(file);
        link.download = file;
        document.body.appendChild(link);
        link.click();
        link.remove();
        if (files.length > 1) await new Promise(resolve => setTimeout(resolve, 500));
      }
      setMessage("Téléchargement des MP3 demandé au navigateur.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Erreur inattendue.");
    } finally { setBusy(false); }
  }

  return (
    <main>
      <header><span className="brand">DYM</span><span className="tag">LOCAL AUDIO TOOL</span></header>
      <section className="panel">
        <h1>Convertir en MP3</h1>
        <p>Colle des liens YouTube ou une playlist pour récupérer les pistes audio.</p>
        <form onSubmit={download}>
          <label htmlFor="urls">URLs YouTube</label>
          <textarea id="urls" value={urls} onChange={e => setUrls(e.target.value)} placeholder={"https://www.youtube.com/watch?v=...\nhttps://www.youtube.com/playlist?list=..."} rows={7} required disabled={busy} />
          <small>{count} lien{count > 1 ? "s" : ""} · Un lien par ligne, playlist acceptée</small>
          <label htmlFor="quality">Qualité MP3</label>
          <select id="quality" value={quality} onChange={e => setQuality(e.target.value)} disabled={busy}>
            {[128, 192, 256, 320].map(q => <option key={q} value={q}>{q} kbps</option>)}
          </select>
          <button type="submit" disabled={busy || count === 0}>{busy ? "Conversion en cours…" : "Télécharger les MP3"}</button>
        </form>
        {job && <section className="progress-panel" aria-label="Avancement de la conversion">
          <div className="progress-heading"><strong>{job.phase}</strong><span>Pistes terminées : {job.index} / {job.total}</span></div>
          {job.title && <p className="track-title">{job.title}</p>}
          {job.state === "ready" ? <div className="progress-track"><div className="progress-fill" style={{ width: "100%" }} /></div>
            : job.state === "running" && (job.percent !== null
              ? <><div className="progress-track" role="progressbar" aria-label="Téléchargement de la piste" aria-valuenow={job.percent} aria-valuemin={0} aria-valuemax={100}><div className="progress-fill" style={{ width: job.percent + "%" }} /></div><small>Progression globale : {Math.round(job.percent)} %</small></>
              : <div className="progress-track" role="progressbar" aria-label={job.phase}><div className="progress-indeterminate" /></div>)}
        </section>}
        <div className="status-message" role="status" aria-live="polite">{message}</div>
      </section>
      <footer>Usage local · Télécharge uniquement les contenus que tu es autorisé à utiliser.</footer>
    </main>
  );
}
