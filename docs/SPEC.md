# SPEC — Dashboard Cours (v1)

> **Phase 1 (v1) terminée.** La suite du projet (état réel du code, règles, phase 2, feuille de route) est décrite dans [`conception.md`](conception.md). Ce document est conservé comme spécification historique de la v1.

> Lis seulement les sections demandées dans le prompt. Les sections sont numérotées pour être citées (« lis §4 et le jalon M3 de §9 »).

## §1. Vision et périmètre

**But** : un site installable (PWA) qui rend l'organisation des cours simple et automatique pour Romain (Terminale, PC Windows). L'application stocke ses données et calcule seule (échéances, temps disponible, planning de révision). Claude (dans un chat séparé) n'intervient que pour rédiger des fiches et produire des données à importer ; l'application n'a besoin d'aucun lien permanent avec lui.

**Vision à long terme** (hors v1) : un « tableau de bord de ma vie » (cours, sport, projets, argent, temps d'écran, graphiques). La v1 ne fait QUE les cours, mais l'architecture doit permettre d'ajouter des modules sans tout réécrire (un dossier `src/features/<module>` par module, navigation configurable).

**Dans la v1** : matières · fiches de cours (markdown) · profils de profs · échéances avec compte à rebours · emploi du temps hebdomadaire · planning de révision automatique · écran « Aujourd'hui » · import/export JSON · installable et hors-ligne.

**Hors v1 (ne pas construire)** : synchronisation multi-appareils, comptes/authentification, Notion, import de calendrier Apple, temps d'écran, IA dans l'application, flashcards/répétition espacée, graphiques avancés, application mobile soignée, notifications push.

## §2. Décisions déjà prises (ne pas remettre en cause sans me demander)

1. Site web installable (PWA), pas d'application de bureau. Utilisation principale : PC Windows (Chrome ou Edge).
2. Pas de synchronisation : un seul appareil, données locales. Un bouton d'export JSON sert de sauvegarde.
3. Aucune IA dans l'application en v1 : tout est calcul déterministe.
4. Dépôt GitHub privé. Le site déployé est public mais ne contient aucune donnée personnelle (elles sont dans le navigateur).
5. Mise en ligne dès le jour 1 (jalon M0), avant toute fonctionnalité.
6. Esthétique soignée = deuxième partie. En v1 : propre, lisible, tokens de design centralisés.
7. Hypothèse à vérifier au jalon M0 : certains hébergeurs affichent une icône/bandeau parasite en bas à droite sur les liens de prévisualisation. Il ne doit y en avoir aucun sur l'URL de production.

## §3. Stack

React 18, TypeScript (strict), Vite, Tailwind, framer-motion, lucide-react, Zustand + `persist`, `react-router` en `HashRouter` (évite les 404 au rechargement d'une sous-page), date-fns (`fr`), zod, vite-plugin-pwa (`registerType: 'autoUpdate'`, manifest en français, icônes 192/512 + maskable), Vitest + Testing Library pour la logique.
Hébergement conseillé : Vercel ou Cloudflare Pages branché sur le dépôt GitHub privé (je fais la connexion à l'hébergeur moi-même depuis son interface ; indique-moi les réglages exacts : commande de build `npm run build`, dossier `dist`).

## §4. Modèle de données

Toutes les entités ont un `id` stable (slug ou uuid). Dates `YYYY-MM-DD`, heures `HH:mm`.

```ts
type Subject = { id: string; name: string; color: string; coef: number; teacherId?: string };

type TeacherProfile = {
  id: string; name: string; subjectId: string;
  expectations: string[];      // ce que le prof valorise (méthode, structure, vocabulaire…)
  pitfalls: string[];          // ce qu'il sanctionne
  methodNotes: string;         // markdown libre
  updatedAt: string;
};

type Fiche = {
  id: string; subjectId: string; title: string;
  courseDate: string;          // date du cours
  contentMd: string;           // markdown sans HTML brut
  tags: string[];
  status: 'a_revoir' | 'moyen' | 'maitrise';
  lastReviewedAt?: string;
};

type Deadline = {
  id: string; subjectId: string; title: string;
  type: 'DS' | 'composition' | 'bac_blanc' | 'oral' | 'autre';
  date: string; startTime?: string; durationMin?: number;
  weight: 1 | 2 | 3;           // importance (3 = très important)
  ficheIds: string[];          // périmètre ; vide = toutes les fiches de la matière
};

type BusySlot = {              // emploi du temps hebdomadaire récurrent
  id: string; weekday: 1|2|3|4|5|6|7;   // 1 = lundi
  start: string; end: string;
  kind: 'cours' | 'sport' | 'autre';
  label: string; subjectId?: string;
};

type ManualBlock = { id: string; date: string; start: string; end: string; label: string }; // indisponibilité ponctuelle

type Settings = {
  dayStart: string;            // défaut "07:30"
  dayEnd: string;              // défaut "21:30"
  maxMinutesPerDayWeek: number;      // défaut 120
  maxMinutesPerDayWeekend: number;   // défaut 240
  sessionMinMin: number;       // défaut 20
  sessionMaxMin: number;       // défaut 45
  baseMinutesPerFiche: number; // défaut 30
  lastExportAt?: string;
};

type RevisionTask = {
  id: string; deadlineId: string; ficheId: string;
  date: string; start: string; end: string;
  pass: 1 | 2 | 3; done: boolean;
};
```

Stockage : un store Zustand `persist` (clé `dashboard-cours:v1`) avec `schemaVersion` et une fonction `migrate`. Demander `navigator.storage.persist()` au premier lancement. Si le dernier export date de plus de 14 jours, afficher un rappel de sauvegarde.

## §5. Écrans v1

Navigation : barre latérale d'icônes à gauche (lucide), titre de page en haut.

1. **Aujourd'hui** (accueil) : prochaines échéances avec J-x, tâches de révision du jour (cochables), minutes prévues, alerte si surcharge.
2. **Semaine** : grille lundi→dimanche avec les créneaux fixes (cours, sport, autre) et les sessions de révision placées. Édition des créneaux fixes.
3. **Échéances** : liste triée, compte à rebours, création/édition, périmètre (fiches concernées).
4. **Planning** : bouton « Générer / régénérer le planning », liste des tâches par jour, alertes de manque de temps.
5. **Matières** : liste (nom, couleur, coef) → page matière avec ses fiches et le profil du prof.
6. **Fiche** : lecture markdown propre, édition simple (zone de texte + aperçu), statut, date de dernière révision.
7. **Import / Export / Paramètres** : voir §7 et §4.

États vides soignés (message + bouton d'action). Tout l'interface en français.

## §6. Algorithme du planning de révision

Module pur `src/features/planner`, aucune dépendance React. Signature indicative :
`generatePlan(input: { today: string; deadlines; fiches; subjects; busySlots; manualBlocks; settings; existingTasks }): { tasks: RevisionTask[]; alerts: Alert[] }`

1. **Créneaux libres** : pour chaque jour de `today` à la dernière échéance, prendre la fenêtre `[dayStart, dayEnd]`, retirer les `BusySlot` du jour de semaine, les `ManualBlock` de la date, et la plage de chaque échéance de ce jour. Garder les trous ≥ `sessionMinMin`.
2. **Passes par fiche** : pour chaque échéance future et chaque fiche de son périmètre, viser trois passes aux dates cibles `J-7`, `J-3`, `J-1` (J = date de l'échéance). Si `joursRestants < 7`, ne garder que les passes encore possibles, au minimum une (à `J-1`, ou aujourd'hui si l'échéance est demain ou aujourd'hui).
3. **Durée d'une passe** : `baseMinutesPerFiche × facteur(status)` avec `a_revoir = 1.5`, `moyen = 1`, `maitrise = 0.5`, arrondie au multiple de 5 min et bornée par `[sessionMinMin, sessionMaxMin]`. La passe 1 compte 100 %, la passe 2 compte 60 %, la passe 3 compte 40 %.
4. **Priorité** : `score = weight × coefMatière / max(1, joursRestants)` ; tri par date cible croissante puis score décroissant, puis `id` (déterminisme).
5. **Placement glouton** : pour chaque tâche, chercher un créneau libre d'abord le jour cible, puis les jours précédents (jamais après la date de l'échéance, jamais dépasser `maxMinutesPerDay` du jour, jamais deux tâches qui se chevauchent). Espacer si possible deux passes d'une même fiche d'au moins 1 jour.
6. **Sorties** : tâches placées + alertes `{deadlineId, missingMin}` pour tout ce qui n'a pas pu être placé (« il manque 90 min avant le DS d'histoire »).
7. **Régénération** : les tâches `done: true` et celles dont la date est passée sont conservées ; seules les tâches futures non faites sont recalculées.

Tests Vitest obligatoires : pas de chevauchement · respect des plafonds journaliers · aucune tâche après l'échéance · alertes quand le temps manque · résultat identique pour la même entrée · tâches `done` conservées · cas limite échéance demain · cas sans fiche.

## §7. Format d'import (« contrat » avec le chat Claude)

Chaque soir, Claude produit un bloc JSON que Romain colle (ou charge en fichier) dans l'écran Import.

```json
{
  "format": "dashboard-import",
  "version": 1,
  "createdAt": "2026-11-17T21:30:00+01:00",
  "subjects": [{ "id": "histoire", "name": "Histoire", "color": "#7BC4A4", "coef": 3 }],
  "teachers": [{ "id": "prof-histoire", "name": "…", "subjectId": "histoire",
                 "expectations": ["…"], "pitfalls": ["…"], "methodNotes": "…", "updatedAt": "2026-11-17" }],
  "fiches": [{ "id": "histoire-2026-11-17-asie-pacifique", "subjectId": "histoire",
               "title": "…", "courseDate": "2026-11-17", "contentMd": "# …", "tags": ["…"], "status": "a_revoir" }],
  "deadlines": [{ "id": "ds-histoire-2026-12-05", "subjectId": "histoire", "title": "DS n°2",
                  "type": "DS", "date": "2026-12-05", "weight": 3, "ficheIds": [] }]
}
```

Règles : validation `zod` stricte (champs inconnus refusés, `version` obligatoire) · import idempotent par `id` (création ou mise à jour) · **aperçu avant application** (« 3 fiches créées, 1 mise à jour, 1 échéance ») avec bouton de confirmation · aucune suppression via l'import · taille limitée à 1 Mo · messages d'erreur clairs en français indiquant le chemin du champ fautif · rendu markdown sans HTML brut.
Export : même format (`dashboard-import` v1, contenant toutes les données + `settings` et `busySlots`), nom de fichier `dashboard-YYYY-MM-DD.json`. Le format d'import accepte aussi `busySlots`, `settings` et `manualBlocks`.

## §8. Design (v1 minimal, cible esthétique pour la partie 2)

Référence visuelle : un dashboard type « glass » — fond pastel (menthe, blanc cassé, touches pêche), bandeau d'accueil vert très foncé, cartes très arrondies (`rounded-2xl`), ombres douces, barre latérale d'icônes, compteurs qui s'animent, cartes colorées par type. Valeurs approximatives à ajuster : vert foncé `#0F2A24`, menthe `#BFE8D4`, pêche `#F8C9B0`, fond `#F4F7F5`.
En v1 : appliquer cette palette via les tokens, cartes arrondies, une animation légère (framer-motion) sur l'apparition des cartes et le compte à rebours. Rien de plus. Aucun graphique en v1.
Mise en page pensée pour écran de PC ; elle ne doit pas casser sur petit écran (responsive simple) mais n'est pas optimisée pour le téléphone.

## §9. Jalons (un jalon = un commit ; plusieurs jalons peuvent s'enchaîner dans une même session)

**M0 — Squelette en ligne.** Projet Vite/React/TS/Tailwind/PWA, page « Hello Dashboard », `HashRouter` avec 2 routes de test, manifest + icônes, lint/test/build OK, dépôt prêt à pousser. *Critères* : j'ouvre l'URL publique sur PC, je clique « Installer », l'app s'ouvre dans sa fenêtre avec une icône, un rechargement sur une sous-route ne casse rien, aucun bandeau parasite en bas à droite, l'app s'ouvre hors-ligne après une première visite.
**M1 — Données et paramètres.** Types (§4), store persisté + migrations, export/import JSON de base, écran Paramètres, rappel de sauvegarde. Tests du store et des schémas zod.
**M2 — Matières, fiches, profils de profs.** CRUD, page matière, lecteur/éditeur markdown, statut des fiches.
**M3 — Échéances.** CRUD, périmètre, compte à rebours, tri, écran Échéances.
**M4 — Emploi du temps.** Créneaux fixes récurrents, indisponibilités ponctuelles, écran Semaine.
**M5 — Planificateur.** Module pur §6 avec tous les tests, écran Planning, alertes.
**M6 — Aujourd'hui.** Écran d'accueil, tâches du jour cochables, résumé des échéances.
**M7 — Import du chat.** Écran Import complet avec aperçu et erreurs claires (§7), jeu d'exemples dans `docs/examples/`.
**M8 — Finitions v1.** États vides, accessibilité de base (focus, contrastes), petits bugs, README court d'utilisation.

Définition de « terminé » pour chaque jalon : critères du jalon + `lint`, `test`, `build` verts + commit + liste de 3 lignes max de ce qui a été fait et de ce qui reste.

## §10. Gestion des limites d'usage (consigne de travail)

- Plusieurs jalons peuvent s'enchaîner dans une même session ; un commit par jalon. `/clear` reste utile si la conversation devient très longue.
- Pour M5 et M7 (les plus complexes) : plan d'abord, code ensuite.
- Ne pas coller de gros documents dans la conversation ; me demander le fichier si nécessaire.
- Réponses courtes : pas de récapitulatif des étapes, pas de ré-explication du code évident.
- Ne pas relancer inutilement `build` ou la suite de tests complète pendant une itération ; lancer les tests ciblés, puis la suite complète à la fin.

## §11. Risques connus

- **Perte de données locales** (cache vidé, autre navigateur) → export JSON + rappel, `navigator.storage.persist()`.
- **Dérive de périmètre** → tout ce qui est hors §1 « Dans la v1 » est refusé jusqu'à la fin de M8.
- **Format d'import qui évolue** → toujours versionné (`version`), migrations explicites.
- **Profil de prof peu fiable** si construit sur une ou deux copies → le champ est une aide, pas une vérité ; il se complète au fil du temps.
