"use client";

import { useState } from "react";

export default function Home() {
  const [urls, setUrls] = useState("");
  const [quality, setQuality] = useState("192");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const count = urls.split(/\s+/).filter(Boolean).length;

  async function download(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls: urls.split(/\s+/).filter(Boolean), quality }),
      });
      if (!response.ok) {
        const error = await response.json() as { error?: string };
        throw new Error(error.error || "La conversion a échoué.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "dym-audio.zip";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setMessage("Archive prête. Le téléchargement a démarré.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Erreur inattendue.");
    } finally {
      setBusy(false);
    }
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
          <div role="status" aria-live="polite">{message}</div>
        </form>
      </section>
      <footer>Usage local · Télécharge uniquement les contenus que tu es autorisé à utiliser.</footer>
    </main>
  );
}
