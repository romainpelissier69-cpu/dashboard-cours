# Exemples d'import (format `dashboard-import` v1)

Ces fichiers montrent le « contrat » entre le chat Claude et l'application (SPEC §7).
Ils utilisent des identifiants `exemple-…` pour ne jamais toucher à tes vraies données.
Un test (`src/features/importer/examples.test.ts`) vérifie qu'ils restent valides.

| Fichier | Contenu |
|---|---|
| `01-matieres-et-prof.json` | Deux matières et un profil de prof |
| `02-fiches-du-soir.json` | L'import typique du soir : deux fiches en Markdown et un DS avec son périmètre |
| `03-mise-a-jour.json` | Une fiche existante mise à jour (même `id`), une nouvelle fiche et une composition |
| `04-emploi-du-temps.json` | Créneaux fixes, indisponibilité ponctuelle et réglages du planning (avec les préférences de P2-M6) |
| `05-agenda-et-vacances.json` | Vacances, créneau une semaine sur deux, trajet « jours de cours seulement », événements de l'agenda (anniversaire, rendez-vous, devoir) |
| `06-chapitres.json` | Un chapitre avec son cours complet (formules en LaTeX), une fiche rangée dedans et un DS dont le programme est ce chapitre (V2.1) |
| `07-temps-de-revision.json` | Deux sessions de révision chronométrées (P2-M18) : 40 min d'exercices sur un chapitre, 15 min sur une fiche. Normalement le chronomètre de l'app les crée ; Claude n'en écrit que si tu le lui demandes (temps oublié à rattraper) |
| `08-niveaux-de-maitrise.json` | Un niveau de maîtrise (0 à 4) sur un chapitre et un sujet d'entraînement littéraire noté (niveau et note libre) (P2-M19). Le type de matière (`kind`) est dans `01`. Claude ne propose un niveau que si tu le lui demandes |
| `09-evaluation.json` | Une petite évaluation en cours (type `evaluation`, P2-M20) : un QCM sur 10, importance 1 (normale), rattaché à une fiche. Elle compte comme une échéance, pas comme un DS (elle n'entre pas dans les « 2 prochains DS » du Planning) |
| `10-profil-et-copies.json` | « Mon profil » d'une matière (points forts, points faibles, notes) et deux copies (P2-M23) : un DS noté 13,5/20 avec son analyse, rattaché au DS du `02`, et une **copie de référence** anonymisée (ce qu'elle réussit, ce dont s'inspirer). **Aucun fichier** : les photos et PDF s'ajoutent dans l'app, jamais par un import ; Claude n'invente jamais de note |
| `11-flashcards.json` | 20 flashcards **fictives** (P2-M28) avec tout ce qu'il leur faut : deux matières, un chapitre, deux fiches et un DS le 15 janvier 2027. Le seul exemple qui s'importe **tout seul**, sans le `01` : pratique pour essayer un aperçu de l'app |
| `12-ma-journee.json` | Une journée **inventée** (P2-M30) : trois habitudes, deux jours de coches, un entraînement, un ressenti, une nuit estimée et un temps d'écran. S'importe tout seul. Pour **restaurer ou essayer un aperçu** seulement : ces données se saisissent dans l'app, et le connecteur refuse de les écrire |
| `erreurs-exemple.json` | Un bloc volontairement faux, pour voir les messages d'erreur |

Une sauvegarde complète exportée par l'application peut aussi contenir `reviewedOn` (jours cochés) sur les fiches et les chapitres, `studySessions` (temps chronométré, P2-M18, avec `level` et `note` pour un entraînement, P2-M19), ainsi que `revisionTasks` (anciennes séances) : les exemples ci-dessus n'en ont pas besoin.

Une sauvegarde complète peut aussi contenir `files` dans une copie (chemin, nom, type et taille des photos et PDF envoyés depuis l'app, jamais leur contenu) ; un import qui n'en parle pas garde les fichiers déjà là.

Depuis P2-M10 (`SCHEMA_VERSION` 14), une sauvegarde peut aussi contenir `grades` (notes saisies : `{ id, subjectId, date, title?, grade: { value, outOf }, coef?, deadlineId? }`), `sleepLogs` (une nuit par jour de réveil : `{ id: "sommeil-AAAA-MM-JJ", date, bedtime, wakeTime, quality?: 1 à 5 }`) et `screenTimeLogs` (un relevé par jour : `{ id: "ecran-AAAA-MM-JJ", date, minutes, topApp? }`), et `settings.cycleTracking`. Ce sont les données privées du module « Cycle et suivi » : **aucun exemple ici**, le chat ne les produit jamais et le connecteur refuse de les écrire. Un import garde un seul relevé par jour (celui qui arrive remplace celui du même jour).

Depuis P2-M28 (`SCHEMA_VERSION` 15), une sauvegarde peut aussi contenir l'avancement des cartes (`review`, `suspended`) et `"auto": true` sur une session de travail comptée toute seule. Claude ne les produit jamais ; restaurer une sauvegarde sans cocher « Garder mes statuts de révision » les remet comme dans le fichier.

Depuis P2-M30 (`SCHEMA_VERSION` 16), une sauvegarde peut aussi contenir `habits` (la liste des habitudes), `habitDays` (les coches faites **à la main**, une entrée par jour ; une habitude automatique ne s'y écrit jamais), `trainingLogs`, `moodLogs`, `"estimated": true` sur une nuit ou un temps d'écran (« je ne sais plus »), et `settings.firstName` / `settings.nightStartedAt`. Claude peut **lire** les habitudes, rien d'autre de cette liste, et n'en écrit aucune.

Les fichiers `02`, `03`, `05`, `06`, `07`, `08` et `10` s'appuient sur les matières du `01` : importe-les dans l'ordre.

## Dans l'application

1. Écran **Importer** → colle la réponse du chat (le bloc ```` ```json ```` est repéré tout seul) ou charge un fichier.
2. Lis l'**aperçu** : ce qui sera ajouté, mis à jour ou inchangé, et les éventuelles erreurs.
3. Clique sur **Appliquer l'import**. Les fiches et les chapitres importés apparaissent ensuite dans **Aujourd'hui** et **Planning** selon le programme de tes DS.

L'import ne supprime jamais rien. Réimporter le même bloc ne change rien.
Si le bloc est refusé, le bouton **Copier les erreurs pour Claude** prépare un message à recoller dans le chat.

## Consigne du Projet Claude et prompts du soir

La consigne à coller dans le Projet Claude, les prompts à réutiliser chaque soir et le transfert PC ↔ téléphone
sont dans [`../prompts-et-consignes`](../prompts-et-consignes/README.md).
