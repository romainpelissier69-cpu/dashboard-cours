# Prompts du soir

Chaque prompt se colle dans une conversation de ton **Projet Claude** (voir [`01-consigne-projet-claude.md`](01-consigne-projet-claude.md)).
Remplace ce qui est entre `[CROCHETS]`.
Commence toujours par coller le **contexte** : App → **Importer** → **Copier le contexte**.

Ensuite : copie la réponse de Claude → App → **Importer** → colle → vérifie l'aperçu → **Appliquer l'import** → **Régénérer le planning**.

---

## 1. Fiches du cours du jour (le plus courant)

```text
[COLLE ICI LE CONTEXTE COPIÉ DANS L'APP]

Voici mes notes du cours de [MATIÈRE] du [JJ/MM] (texte ou photos ci-dessous).
Fais-en une fiche de révision claire et complète pour mon Dashboard Cours :
- l'essentiel à retenir en premier, puis le détail (définitions, formules, dates, exemples, méthodes) ;
- les pièges ou erreurs fréquentes s'il y en a ;
- 3 à 5 questions d'auto-évaluation à la fin.
Si plusieurs chapitres différents ont été vus, fais une fiche par chapitre.
Réponds uniquement avec le bloc json.

[COLLE TES NOTES OU AJOUTE TES PHOTOS]
```

Plusieurs matières le même soir : refais ce prompt pour chaque matière, dans la même conversation (le contexte suffit une fois).

## 2. Un DS ou une composition annoncés

```text
[COLLE ICI LE CONTEXTE COPIÉ DANS L'APP]

Ajoute une échéance : [DS / composition / bac blanc / oral] de [MATIÈRE] le [JJ/MM] à [HH:MM], durée [DURÉE].
Importance : [normal / important / très important].
Ça porte sur : [les chapitres, ou « tout le programme vu »].
Rattache les fiches correspondantes du contexte (ficheIds). Si ça porte sur toute la matière, mets ficheIds vide.
Réponds uniquement avec le bloc json.
```

## 3. Compléter ou corriger une fiche existante

```text
[COLLE ICI LE CONTEXTE COPIÉ DANS L'APP]

Mets à jour la fiche [ID DE LA FICHE, copié du contexte] avec ces éléments en plus : [TES AJOUTS].
Garde le même id et renvoie la fiche entière (le contenu remplace l'ancien).
Réponds uniquement avec le bloc json.
```

Dans l'aperçu de l'import, laisse cochée **« Garder mes statuts de révision actuels »** pour ne pas perdre ton avancement.

## 4. Ce que le prof attend (profil de prof)

```text
[COLLE ICI LE CONTEXTE COPIÉ DANS L'APP]

Voici ce que mon prof de [MATIÈRE] attend en contrôle et ce qu'il reproche souvent : [TES REMARQUES, CORRECTIONS DE COPIE…].
Crée ou mets à jour son profil (teachers) et relie-le à la matière (teacherId).
Réponds uniquement avec le bloc json.
```

## 5. Événements, vacances, devoirs en lot

En général, tu ajoutes ça directement dans l'app (Agenda, ou Paramètres → Calendrier scolaire, ou Bilan du soir pour les devoirs).
Pour en ajouter beaucoup d'un coup :

```text
[COLLE ICI LE CONTEXTE COPIÉ DANS L'APP]

Ajoute à mon agenda :
[EXEMPLES : « vacances de Noël du 19/12 au 03/01 », « dentiste le 27/11 de 17h30 à 18h15 »,
« anniversaire de Léa le 4/12 chaque année », « devoir de maths : exercices 12 p. 84 pour le 26/11 »]
Réponds uniquement avec le bloc json.
```

## 6. Corriger une erreur d'import

Si l'app refuse le bloc : clique sur **Copier les erreurs pour Claude**, puis dans la même conversation :

```text
L'app a refusé ton bloc. Voici les erreurs :

[COLLE LES ERREURS]

Corrige-les et renvoie le bloc json complet, sans rien d'autre.
```

## 7. Fiches à partir d'un chapitre du manuel ou d'un vieux cours

```text
[COLLE ICI LE CONTEXTE COPIÉ DANS L'APP]

Fais une fiche de révision sur [CHAPITRE] de [MATIÈRE], niveau Terminale, à partir de ce document : [PHOTOS / TEXTE].
Date du cours : [JJ/MM] (ou la date d'aujourd'hui si je ne sais pas).
N'invente rien qui ne soit pas dans le document ou dans le programme officiel.
Réponds uniquement avec le bloc json.
```
