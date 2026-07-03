# VMS — site multiservices

Site statique (HTML + JS + Three.js). Aucune étape de build nécessaire.

## Fichiers
- `index.html` — la page
- `support.js` — runtime nécessaire au rendu de la page (ne pas supprimer)
- `vms-scene.js` — la scène 3D (camion, tonte, rénovation intérieure)
- `assets/vms-logo.png` — logo VMS

## Déployer sur GitHub + Vercel
1. Crée un nouveau dépôt GitHub et pousse le contenu de ce dossier à la racine du dépôt.
2. Sur [vercel.com](https://vercel.com), clique "Add New Project", importe ce dépôt.
3. Aucune configuration nécessaire : Framework = "Other", Build Command = vide, Output Directory = `.` (racine).
4. Déployer — le site est en ligne.
