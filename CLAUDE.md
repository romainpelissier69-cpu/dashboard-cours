# Dashboard Cours — instructions pour Claude Code

Application web personnelle (PWA) qui aide Romain, élève de Terminale, à organiser ses cours : matières, fiches de révision, échéances (DS, compositions), emploi du temps et planning de révision généré automatiquement.
Documentation : au début de chaque session, lis `docs/conception-resume.md`, puis seulement les sections utiles de `docs/conception.md` (référence complète du projet). `docs/SPEC.md` est la spécification historique de la v1 : n'en lis que les sections demandées.
À la fin de chaque jalon, mets à jour son statut (conception §12), le journal (§16) et `docs/conception-resume.md`.

## Règles d'or
- Réponds en français, de façon concise. Code, noms de variables et commits en anglais. Interface utilisateur en français.
- Tu peux enchaîner plusieurs jalons dans la même session, dans l'ordre de la feuille de route (conception §12), avec un commit par jalon.
- Avant un jalon non trivial : propose un plan court et attends mon accord. Exception : si je te demande d'enchaîner des jalons en autonomie, écris le plan en une ligne et continue ; envoie-moi une notification seulement si tu es bloqué ou si une décision produit me revient.
- Lis uniquement les fichiers nécessaires. Pas de refactor, pas de renommage, pas de nouvelle dépendance sans me le demander.
- Avant de dire « terminé » : `npm run lint`, `npm run test` et `npm run build` doivent passer. Indique le résultat en une ligne.
- Un commit par jalon terminé (message court, impératif, en anglais). Ne pousse (`git push`) que si je le demande.
- En cas d'ambiguïté sur le produit, pose UNE question courte plutôt que de deviner.
- Ne jamais mettre de secret, de clé d'API ou de donnée personnelle dans le dépôt.
- Après la mise en ligne d'une grosse mission, demande-moi d'exporter mes données (Paramètres → Exporter) : l'app n'affiche plus de rappel.

## Missions : une mission = une session (règle du 2026-11-29, conception §8.6)
- Chaque mission de la feuille de route (conception §12) se fait dans **sa propre session**, lancée avec un prompt détaillé écrit par Claude dans le chat.
- **La première ligne du prompt est le titre de session** : `Mission M<n> V<version>` (par exemple `Mission M14 V2.2`). Premier geste : applique ce titre à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M14 V2.2 » et continue sans attendre.
- **« Fais la mission N »** (ou « la prochaine mission ») : le prompt est déjà dans le dépôt, dans `docs/prompts-et-consignes/`, fichier `*prompt-m<N>*.md` (N est le numéro après « m », pas celui du fichier). Lis-le **en entier** et exécute-le comme si je l'avais collé. S'il n'existe pas, si la mission est déjà faite ou si un préalable manque, dis-le en une phrase et arrête-toi.
- Suis le prompt, puis mets à jour §12 (statut), §16 (journal) et `docs/conception-resume.md`.

## Données de Romain : ne jamais les perdre (règle permanente, conception §5.5)
- Ne jamais changer `STORAGE_KEY` (`dashboard-cours:v1`) ni l'adresse de production : les données vivent là.
- Tout changement de forme des données = nouvelle `SCHEMA_VERSION` + étape dans `migrate` + test. Ne jamais supprimer une ancienne étape.
- Un champ ajouté est optionnel ou reçoit une valeur par défaut ; une collection ajoutée démarre vide.
- La refonte graphique (V2) ne touche ni au store, ni aux schémas, ni à `persist`.
- La palette (V3) vit dans sa propre clé `dashboard-cours:theme` (identifiant de palette ; `light` et `dark` restent valables), hors du store, des exports et de la synchronisation. Ce n'est pas un changement de `STORAGE_KEY`. Une palette retirée va dans `REPLACED_THEMES`.
- `SCHEMA_VERSION` est à **16** (V4.1, ma journée). Le temps compté tout seul vit dans sa propre clé `dashboard-cours:auto-timer`, hors du store, des exports et de la synchronisation, comme le chronomètre (`dashboard-cours:timer`).
- `src/test/fixtures/v1-backup.json` est figé (« V1, ne pas modifier ») : `frozenBackup.test.ts` doit rester vert. S'il casse, corrige le code, jamais la sauvegarde.

## Stack (décidée, ne pas changer)
React 18 + TypeScript + Vite · Tailwind CSS · framer-motion · lucide-react · Zustand (avec `persist`) · react-router en `HashRouter` · date-fns (locale `fr`) · zod · vite-plugin-pwa · Vitest · police Manrope (`@fontsource-variable/manrope`, fichier latin seul) · KaTeX (formules, chargé à la demande).
Pas de backend, pas de compte, pas d'appel réseau en v1. Les données restent dans le navigateur (localStorage via Zustand persist).

## Conventions
- Structure : `src/app` (routes, layout), `src/features/<nom>` (subjects, fiches, deadlines, schedule, planner, importer), `src/lib` (fonctions pures), `src/store`, `src/ui` (composants génériques).
- La logique de calcul (planner, dates, scores) vit dans `src/lib` ou `src/features/planner` en fonctions PURES, testées avec Vitest. Les composants React n'ont pas de logique métier.
- Statut d'une fiche (V3.2) : toujours `ficheStatus` ou `withFicheStatus` (`src/features/cards/ficheStatus.ts`), jamais `fiche.status` lu directement ; il est calculé par les flashcards et ne se réécrit jamais.
- Habitudes (V4.1) : une habitude automatique (`auto`) se **calcule** (`src/features/habits/habits.ts`), elle ne s'écrit jamais dans `habitDays`. Le jour de vie finit à 4 h (`lifeDay`) ; les cours gardent `todayLocal()`. Une valeur `estimated` ne coche rien et n'entre dans aucune moyenne.
- Dates stockées en chaîne locale `YYYY-MM-DD` et heures en `HH:mm` (jamais de `Date` sérialisée en UTC) pour éviter les bugs de fuseau. Fuseau Europe/Paris, semaine commençant le lundi, format 24 h.
- Tous les tokens de design (couleurs, rayons, ombres) sont dans `tailwind.config` et `src/ui/tokens.ts`, afin de pouvoir refaire l'esthétique plus tard sans toucher aux écrans.
- Palettes (V3.1.1, conception §9.7) : chaque palette de `tokens.ts` définit toutes les couleurs (variables CSS `--c-<nom>` par bloc `[data-theme]`) et son schéma clair ou sombre ; les palettes unies (`PLAIN_IDS`) n'ont ni dégradé à deux couleurs, ni halo, ni lueur. Un écran se relit dans plusieurs palettes claires et sombres. Contrastes testés dans **chaque** palette. Couleur de matière affichée via `subjectDisplay(hex, palette)` / `SubjectChip` (`src/lib/color.ts`, `src/ui`), jamais en dur. Animations : composants de `src/ui` (`Stagger`, `AnimatedNumber`, `AnimatedBars`…), `transform` et `opacity` seulement, survol réservé aux pointeurs précis ; au survol, seules les couleurs changent.
- Markdown des fiches : rendu sans HTML brut (pas de `rehype-raw`). Formules LaTeX (`$…$`, `$$…$$`) rendues par KaTeX via `src/ui/MathTex.tsx` (`trust: false`), seule source de HTML injecté.

## Commandes
`npm run dev` · `npm run build` · `npm run preview` · `npm run test` · `npm run lint`

## Environnement
- **PC Windows** (session locale) : commandes compatibles PowerShell / Git Bash. Chemins avec `/` dans le code et la config.
- **Session cloud** (lancée depuis le téléphone, claude.ai/code ou l'app Claude, quand le PC est éteint) : machine Linux.
  - Au début : `npm ci` (les dépendances ne sont pas installées).
  - Pas de navigateur ni de données réelles : vérifie avec lint, tests et build ; décris ce que Romain doit regarder sur son téléphone.
  - Travaille sur la branche de la session, jamais directement sur `main`. À la fin de chaque jalon, commit, pousse cette branche
    et ouvre (ou mets à jour) une pull request vers `main` : c'est l'exception à « ne pousse que si je le demande ».
    Ne merge pas : Romain merge depuis GitHub, et Vercel déploie `main` en production (https://dashboard-cours.vercel.app).
    Exception (Romain, 2026-12-29) : une **petite retouche** (affichage, animation, petit correctif, sans toucher au store, aux schémas, à `persist` ni à la synchronisation) se merge directement, dès que lint, tests, build et aperçu Vercel passent. Au moindre doute sur la taille ou sur les données, demande.
  - Jamais de données de test sur le site de production.
- Guide côté Romain : `docs/prompts-et-consignes/04-coder-depuis-le-telephone.md`.
