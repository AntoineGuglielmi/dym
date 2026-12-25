# DYM

Petite application locale Next.js pour convertir des vidéos et playlists YouTube en MP3. À utiliser uniquement pour les contenus que vous êtes autorisé à télécharger.

## Prérequis

- Node.js 20.9 ou supérieur
- yt-dlp et FFmpeg installés et accessibles dans le PATH
- Une version récente de yt-dlp (YouTube évolue régulièrement). Selon la version, un moteur JavaScript compatible peut aussi être nécessaire : voir la documentation yt-dlp.

Sous Ubuntu/Debian, installer FFmpeg avec `sudo apt install ffmpeg`. Pour yt-dlp, suivre https://github.com/yt-dlp/yt-dlp#installation.

Vérifier :
```bash
node --version
yt-dlp --version
ffmpeg -version
```

## Démarrage

```bash
npm install
npm run dev
```

Ouvrir http://localhost:3000.

## Utilisation

Coller une URL par ligne (vidéo ou playlist), choisir le débit MP3, puis lancer le téléchargement. Les pistes sont regroupées dans une archive ZIP. La conversion se déroule séquentiellement ; l'interface indique pour l'instant une attente globale, sans progression par piste. Une playlist est limitée aux 100 premières entrées et un lot à 20 URL. Les fichiers temporaires sont supprimés après la création de l'archive ou en cas d'erreur.

L'application est prévue pour un usage local uniquement. Ne pas l'exposer sur Internet : elle lance des processus sur la machine hôte. Aucun compte ni service de stockage externe n'est requis. La disponibilité dépend de YouTube et de yt-dlp ; le débit choisi ne peut pas améliorer la qualité de la source.

## Vérification

```bash
npm run typecheck
npm run build
```
