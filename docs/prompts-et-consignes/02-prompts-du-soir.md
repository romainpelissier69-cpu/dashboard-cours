# Prompts du soir

Chaque prompt se colle dans une conversation de ton **Projet Claude** (voir [`01-consigne-projet-claude.md`](01-consigne-projet-claude.md)).
Remplace ce qui est entre `[CROCHETS]`.
Commence toujours par coller le **contexte** : App → **Paramètres → Restaurer ou importer** → **Copier le contexte**.

Ensuite : copie la réponse de Claude → App → **Paramètres → Restaurer ou importer** → colle → vérifie l'aperçu → **Appliquer l'import**. Les fiches s'affichent dans **Aujourd'hui** et **Planning** selon le programme de tes DS (rempli tout seul depuis la V3.1 ; tu peux le corriger dans Échéances).

---

## 0. Le cours complet d'un chapitre (V2.1, une fois par chapitre)

```text
[COLLE ICI LE CONTEXTE COPIÉ DANS L'APP]

Voici le chapitre [NUMÉRO] de [MATIÈRE] : « [TITRE] » (photos ou PDF du cours ci-dessous).
Écris le COURS COMPLET de ce chapitre pour mon Dashboard Cours (un élément "chapters") :
- toutes les définitions, propriétés et théorèmes avec leurs conditions, les démonstrations au programme,
  les méthodes, des exemples et un exercice type corrigé, dans l'ordre du cours, avec des titres ## I., ## II.… ;
- toutes les formules en LaTeX ($…$ dans le texte, $$…$$ pour les formules importantes), jamais « a/b » ;
- suis fidèlement mon cours et complète seulement ce qui manque.
Si le chapitre existe déjà dans le contexte, réutilise son id et renvoie-le en entier.
Réponds uniquement avec le bloc json.

[AJOUTE TES PHOTOS OU TES PDF]
```

Dans l'aperçu de l'import, laisse cochée **« Garder mes statuts de révision actuels »**.

## 1. Fiches du cours du jour (le plus courant)

```text
[COLLE ICI LE CONTEXTE COPIÉ DANS L'APP]

Voici mes notes du cours de [MATIÈRE] du [JJ/MM] (texte ou photos ci-dessous).
Fais-en une fiche de révision courte pour mon Dashboard Cours, rangée dans son chapitre ("chapterId" du contexte) :
- l'essentiel à retenir (définitions, formules en LaTeX, méthodes) ;
- les pièges ou erreurs fréquentes s'il y en a ;
- 3 à 5 questions d'auto-évaluation à la fin.
Écris aussi ses cartes ("cards"), en suivant la partie FLASHCARDS de ta consigne.
Si le cours de ce jour complète le chapitre, renvoie aussi le chapitre entier mis à jour.
Réponds uniquement avec le bloc json.

[COLLE TES NOTES OU AJOUTE TES PHOTOS]
```

Plusieurs matières le même soir : refais ce prompt pour chaque matière, dans la même conversation (le contexte suffit une fois).

## 2. Un DS ou une composition annoncés

```text
[COLLE ICI LE CONTEXTE COPIÉ DANS L'APP]

Ajoute une échéance : [DS / composition / bac blanc / oral] de [MATIÈRE] le [JJ/MM] à [HH:MM], durée [DURÉE].
Importance : [normal / important / très important].
Ça porte sur les chapitres : [NUMÉROS OU TITRES].
Mets ces chapitres dans "chapterIds" (ids du contexte) et laisse "ficheIds" vide.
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

## 8. Demander conseil (V2.1)

Dans l'app, sur **Aujourd'hui** (carte repliée, un appui l'ouvre) ou dans **Paramètres → Restaurer ou importer**, carte **« Demander conseil à Claude »** : choisis *Que réviser ce soir ?*,
*Bilan de la semaine* ou *Préparer la prochaine échéance*. L'app copie tout ce dont Claude a besoin : les identifiants,
les fiches et chapitres que tu as cochés ces 14 derniers jours, le programme de tes 2 prochains DS, les chapitres pas revus depuis longtemps, la préparation de tes
échéances et tes derniers bilans du soir, suivis de la question (aucun horaire : tu coches tes fiches). Colle le tout dans
une conversation de ton Projet. Si Claude propose des changements, il termine par un bloc json à importer.

## 9. Le bilan du soir préparé par Claude (V2.6, P2-M25)

Chaque soir de semaine à 19 h, une **tâche planifiée** de Claude lit tes données par le connecteur « Dashboard Cours »
et te pose les questions du bilan du soir ; tu réponds quand tu veux, et Claude met à jour ton journal, tes devoirs, tes
fiches cochées (et ton temps, si tu le demandes). Réglage en 5 minutes : [`25-bilan-du-soir.md`](25-bilan-du-soir.md).

**Texte de la tâche planifiée** (à coller tel quel dans la tâche) :

```text
Bilan du soir de Romain (tâche planifiée, du lundi au vendredi à 19 h, heure de Paris).
Ce n'est pas une mission de code : ne modifie aucun fichier, ne crée ni branche, ni commit, ni pull request.
1. Lis (lecture seule) les parties « CONNECTEUR » et « BILAN DU SOIR » de docs/prompts-et-consignes/01-consigne-projet-claude.md,
   puis suis-les exactement.
2. Utilise le connecteur « Dashboard Cours » : ce sont mes vraies données. Commence par get_evening_review.
3. Écris-moi le résumé et les questions, puis attends mes réponses dans cette conversation : n'appelle write_items
   qu'après mes réponses, et annonce d'abord ce que tu vas enregistrer.
4. Rien n'est supprimé : signale seulement ce qui devrait l'être (« À supprimer dans l'app : … »).
5. Si les outils du connecteur sont absents ou demandent une connexion, dis-le-moi en une phrase
   (« Reconnecte Dashboard Cours dans les réglages de Claude ») et arrête-toi.
```

**Message de secours** (sans tâche planifiée : dans une nouvelle conversation de ton Projet, ou par le rappel de
l'iPhone du guide 25) :

```text
Bilan du soir : suis la partie BILAN DU SOIR de ta consigne (commence par get_evening_review).
```

## 10. Les cartes d'une fiche (V3.2, P2-M28)

Avec le connecteur « Dashboard Cours » : rien d'autre à coller, Claude lit la fiche et enregistre les cartes lui-même.
Pour tes **nouvelles** fiches, tu n'as rien à demander : Claude écrit leurs cartes en même temps.

```text
Fais les cartes de cette fiche : [TITRE DE LA FICHE].

1. Lis la fiche en entier (get_item) : ses cartes sont listées à la suite. N’en refais aucune et ne change jamais leur id.
2. Écris 8 à 15 cartes dans la collection « cards », en suivant la partie FLASHCARDS de ta consigne : une seule idée par carte, une question précise, une réponse en une ou deux lignes, rien qui ne soit dans la fiche.
3. Enregistre-les, puis dis-moi combien tu en as écrit et ce dont tu doutes.
```

## 11. Les cartes des chapitres du prochain DS (V3.2, P2-M28)

C'est le texte du bouton **« Copier la demande »** de l'app (Aujourd'hui, tant que tu n'as aucune carte).
**Premier remplissage** : une seule matière par conversation, en commençant par celle du prochain DS ; pour la suivante, ouvre
une nouvelle conversation et écris la matière à la place du DS. Pas besoin de tout remplir le même jour : l'app te montre
15 nouvelles cartes par jour au plus.

```text
Fais les cartes des chapitres du prochain DS.

1. Lis mon contexte (get_context) : trouve le prochain DS, puis les chapitres et les fiches de son programme.
2. Lis chaque fiche en entier (get_item) : ses cartes sont listées à la suite. N’en refais aucune et ne change jamais leur id.
3. Écris 8 à 15 cartes par fiche dans la collection « cards », en suivant la partie FLASHCARDS de ta consigne : une seule idée par carte, une question précise, une réponse en une ou deux lignes, rien qui ne soit dans la fiche.
4. Enregistre par paquets de 50 cartes au plus, puis dis-moi combien tu en as écrit et ce dont tu doutes.
```
