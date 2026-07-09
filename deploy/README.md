# VMS — site multiservices

Site statique (HTML + JS + Three.js). Aucune étape de build nécessaire.

## Fichiers
- `index.html` — la page
- `support.js` — runtime nécessaire au rendu de la page (ne pas supprimer)
- `vms-scene.js` — la scène 3D (camion, tonte, rénovation intérieure)
- `assets/vms-logo.png` — logo VMS
- `robots.txt`, `sitemap.xml` — SEO, référencent `https://vms.fr/`

## Déployer sur GitHub + Vercel
1. Crée un nouveau dépôt GitHub et pousse le contenu de ce dossier à la racine du dépôt.
2. Sur [vercel.com](https://vercel.com), clique "Add New Project", importe ce dépôt.
3. Aucune configuration nécessaire : Framework = "Other", Build Command = vide, Output Directory = `.` (racine).
4. Déployer — le site est en ligne.

## Nom de domaine vms.fr

Le site est déjà préparé pour ce domaine (balise `<link rel="canonical">`, Open Graph, `sitemap.xml`). Pour l'activer :

1. **Vérifier la disponibilité** : [whois.afnic.fr](https://www.afnic.fr/en/domain-names-and-support/everything-there-is-to-know-about-domain-names/find-a-domain-name-or-a-holder-using-whois/) (registre officiel des `.fr`). Si `vms.fr` n'apparaît pas dans le Whois, il est libre.
2. **Réserver le domaine** chez un registrar accrédité Afnic (OVH, Gandi, Ionos, Infomaniak...) — quelques euros à quelques dizaines d'euros par an. Cette étape nécessite un paiement et une identité, donc à faire toi-même.
3. **Relier le domaine au projet Vercel** : dans le dashboard Vercel → ton projet → *Settings* → *Domains* → ajoute `vms.fr` (et `www.vms.fr` en redirection si tu veux). Vercel indique les enregistrements DNS à créer (A/CNAME) chez ton registrar.
4. **Propagation** : compte 10 min à quelques heures selon le registrar. Une fois actif, `https://vms.fr` sert directement ce site.

Si `vms.fr` est déjà pris, vérifie aussi `vms-multiservices.fr` (déjà utilisé comme adresse e‑mail dans le footer du site) ou d'autres extensions (`.com`, `.io`).
