# Exemples d'import (format `dashboard-import` v1)

Ces fichiers montrent le « contrat » entre le chat Claude et l'application (SPEC §7).
Ils utilisent des identifiants `exemple-…` pour ne jamais toucher à tes vraies données.
Un test (`src/features/importer/examples.test.ts`) vérifie qu'ils restent valides.

| Fichier | Contenu |
|---|---|
| `01-matieres-et-prof.json` | Deux matières et un profil de prof |
| `02-fiches-du-soir.json` | L'import typique du soir : deux fiches en Markdown et un DS avec son périmètre |
| `03-mise-a-jour.json` | Une fiche existante mise à jour (même `id`), une nouvelle fiche et une composition |
| `04-emploi-du-temps.json` | Créneaux fixes, indisponibilité ponctuelle et réglages du planning |
| `05-agenda-et-vacances.json` | Vacances, créneau une semaine sur deux, trajet « jours de cours seulement », événements de l'agenda (anniversaire, rendez-vous, devoir) |
| `erreurs-exemple.json` | Un bloc volontairement faux, pour voir les messages d'erreur |

Les fichiers `02`, `03` et `05` s'appuient sur les matières du `01` : importe-les dans l'ordre.

## Dans l'application

1. Écran **Importer** → colle la réponse du chat (le bloc ```` ```json ```` est repéré tout seul) ou charge un fichier.
2. Lis l'**aperçu** : ce qui sera ajouté, mis à jour ou inchangé, et les éventuelles erreurs.
3. Clique sur **Appliquer l'import**, puis sur **Régénérer le planning**.

L'import ne supprime jamais rien. Réimporter le même bloc ne change rien.
Si le bloc est refusé, le bouton **Copier les erreurs pour Claude** prépare un message à recoller dans le chat.

## Consigne à coller dans le Projet Claude

Copie le bloc ci-dessous dans les instructions de ton Projet Claude (celui qui rédige les fiches).
Avant chaque demande, colle aussi le **Contexte pour Claude** (écran Importer → Copier le contexte) :
il donne les identifiants de tes matières, fiches et échéances.

```text
Quand je te demande des données pour mon Dashboard Cours, réponds avec UN SEUL bloc ```json contenant
un objet au format suivant, sans aucun autre champ (les champs inconnus sont refusés) :

{
  "format": "dashboard-import",
  "version": 1,
  "createdAt": "<date et heure ISO>",
  "subjects":  [ { "id", "name", "color": "#RRGGBB", "coef": nombre, "teacherId"? } ],
  "teachers":  [ { "id", "name", "subjectId", "expectations": [texte], "pitfalls": [texte], "methodNotes": markdown, "updatedAt": "AAAA-MM-JJ" } ],
  "fiches":    [ { "id", "subjectId", "title", "courseDate": "AAAA-MM-JJ", "contentMd": markdown, "tags": [texte], "status": "a_revoir" | "moyen" | "maitrise", "lastReviewedAt"?: "AAAA-MM-JJ" } ],
  "deadlines": [ { "id", "subjectId", "title", "type": "DS" | "composition" | "bac_blanc" | "oral" | "autre", "date": "AAAA-MM-JJ", "startTime"?: "HH:mm", "durationMin"?: nombre, "weight": 1 | 2 | 3, "ficheIds": [id de fiche] } ],
  "events":    [ { "id", "title", "date": "AAAA-MM-JJ", "start"?: "HH:mm", "end"?: "HH:mm", "category": "perso" | "rdv" | "sortie" | "anniversaire" | "devoir" | "autre", "recurrence"?: { "freq": "weekly" | "monthly" | "yearly", "until"?: "AAAA-MM-JJ" }, "blocksRevision": true | false, "subjectId"?, "done"?: true | false, "notes"? } ],
  "holidays":  [ { "id", "label", "start": "AAAA-MM-JJ", "end": "AAAA-MM-JJ" } ]
}

Règles :
- N'inclus que les listes utiles (par exemple seulement "fiches"). Les champs suivis de ? sont facultatifs.
- Réutilise EXACTEMENT les "id" du contexte que je te donne pour modifier un élément existant ou y faire référence.
- Nouvel id : minuscules, chiffres et tirets, stable. Fiche : <matière>-<AAAA-MM-JJ>-<sujet> (ex. histoire-geo-2026-11-17-chine).
- Toute matière citée (subjectId) doit exister dans le contexte ou être ajoutée dans "subjects" du même bloc.
- Dates au format AAAA-MM-JJ, heures sur 24 h (HH:mm). Pas de date inventée : demande-moi si tu ne sais pas.
- contentMd : Markdown simple (titres, listes, gras, italique, tableaux, citations, code). Jamais de HTML.
- Nouvelle fiche : "status": "a_revoir". weight : 1 = normal, 2 = important, 3 = très important.
- "ficheIds": [] veut dire « toutes les fiches de la matière ».
- Un devoir est un événement "category": "devoir" avec "subjectId", "done": false et "blocksRevision": false.
- "blocksRevision": true seulement pour un événement avec horaire qui empêche de réviser (rendez-vous, sortie).
- L'import ne supprime rien : n'envoie que ce qui est nouveau ou modifié.
```

Le format accepte aussi les autres listes de la sauvegarde (`busySlots` avec `weeks`? et `schoolDaysOnly`?, `manualBlocks`,
`slotExceptions`, `revisionTasks`, `journal`, `settings`) : le chat n'a en général pas à les produire.
