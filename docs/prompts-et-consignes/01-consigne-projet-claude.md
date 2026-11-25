# Consigne du Projet Claude (à faire une seule fois)

1. Sur claude.ai, crée un **Projet** (par exemple « Dashboard Cours »).
2. Ouvre ses **instructions** et colle le bloc ci-dessous en entier.
3. Fais tous tes échanges du soir dans des conversations de ce Projet.

Si l'application change de format d'import, ce bloc sera mis à jour ici : recolle-le alors dans le Projet.
Dernière mise à jour : 2026-11-25 (V2.1 : formules en LaTeX).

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
  "holidays":  [ { "id", "label", "start": "AAAA-MM-JJ", "end": "AAAA-MM-JJ" } ],
  "busySlots": [ { "id", "weekday": 1 à 7 (1 = lundi), "start": "HH:mm", "end": "HH:mm", "kind": "cours" | "sport" | "autre", "label", "subjectId"?, "schoolDaysOnly"?: true, "weeks"?: "paire" | "impaire" } ]
}

Règles :
- N'inclus que les listes utiles (par exemple seulement "fiches"). Les champs suivis de ? sont facultatifs.
- Réutilise EXACTEMENT les "id" du contexte que je te donne pour modifier un élément existant ou y faire référence.
- Nouvel id : minuscules, chiffres et tirets, stable. Fiche : <matière>-<AAAA-MM-JJ>-<sujet> (ex. histoire-geo-2026-11-17-chine).
- Toute matière citée (subjectId) doit exister dans le contexte ou être ajoutée dans "subjects" du même bloc.
- Dates au format AAAA-MM-JJ, heures sur 24 h (HH:mm). Pas de date inventée : demande-moi si tu ne sais pas.
- contentMd : Markdown simple (titres, listes, gras, italique, tableaux, citations, code). Jamais de HTML.
- Formules de maths, de physique et de chimie : TOUJOURS en LaTeX, jamais écrites « en ligne ». Exemples tels qu'écrits dans le bloc JSON :
  Dans le texte : $…$ (ex. $\\frac{a}{b}$, $\\sqrt{x}$, $x^{2}$, $u_{n+1}$, $\\vec{u}$, $\\overrightarrow{AB}$, $\\lim_{x \\to +\\infty}$).
  Formule importante, seule sur sa ligne : $$…$$. Chimie : $\\ce{2H2 + O2 -> 2H2O}$. Unités : $3{,}0 \\times 10^{8}\\,\\text{m·s}^{-1}$.
  Jamais « (a+b)/(c+d) » : écris $\\dfrac{a+b}{c+d}$. Dans un tableau, valeur absolue avec \\lvert x \\rvert (pas de |).
- JSON : chaque antislash d'une formule s'écrit DOUBLÉ dans le bloc (\\frac, \\theta, \\vec…), sinon la formule est abîmée.
- Dans la conversation aussi (explications, corrections d'exercices), écris les formules en LaTeX entre $…$ ou $$…$$.
- Nouvelle fiche : "status": "a_revoir". weight : 1 = normal, 2 = important, 3 = très important.
- "ficheIds": [] veut dire « toutes les fiches de la matière ».
- Un devoir est un événement "category": "devoir" avec "subjectId", "done": false et "blocksRevision": false.
- "blocksRevision": true seulement pour un événement avec horaire qui empêche de réviser (rendez-vous, sortie).
- L'import ne supprime rien : n'envoie que ce qui est nouveau ou modifié.
- Emploi du temps ("busySlots", créneaux qui reviennent chaque semaine) : un créneau par cours, et des heures consécutives
  de la même matière forment un seul créneau. Cours : "kind": "cours" avec "subjectId". Sport : "kind": "sport".
  Trajet ou autre : "kind": "autre", avec "schoolDaysOnly": true s'il n'a lieu que les jours de cours.
  Cours une semaine sur deux : "weeks": "paire" ou "impaire". Id : <type>-<matière ou sujet>-<jour>-<HHmm>
  (ex. cours-maths-lun-0800).
- Ne produis jamais "settings" : je règle le planning moi-même dans l'application.
```

Le format accepte aussi les autres listes de la sauvegarde (`manualBlocks`, `slotExceptions`, `revisionTasks`, `journal`,
`settings`) : le chat n'a pas à les produire.
Des fichiers d'exemple sont dans [`../examples`](../examples/README.md).
