# Évaluations, lecture en plein écran et profil du prof (V2.5)

Ce guide explique trois nouveautés de la version 2.5 : le type d'échéance « Évaluation », la lecture d'un cours en plein écran et le profil du prof en deux temps (résumé, puis profil complet).

## 1. Créer une évaluation

Une **évaluation**, c'est une petite évaluation en cours : un QCM, un contrôle sur 10, une interrogation. Ce n'est pas un DS.

1. Va dans **Échéances**, puis touche **Nouvelle échéance**.
2. Donne un titre (par exemple « QCM Japon »), choisis la matière, puis **Type → Évaluation**.
3. L'importance passe toute seule à **Normale**. Tu peux la changer si cette évaluation compte beaucoup.
4. Choisis la date et, si tu veux, l'heure et la durée.
5. Coche les chapitres (ou les fiches) au programme, puis touche **Ajouter l'échéance**.

L'évaluation apparaît dans **Aujourd'hui** (prochaines échéances), dans **Échéances**, dans **l'Agenda** et dans l'export du calendrier (.ics), avec le mot « Évaluation ».

Elle **n'apparaît pas** dans le **Planning** : le Planning montre seulement les 2 prochains DS (DS, composition, bac blanc). C'est voulu.

## 2. Passer un ancien QCM en « Évaluation »

Les échéances que tu avais saisies en « Autre » (par exemple « QCM Chimie ») **restent en « Autre »** : l'app ne les change jamais toute seule.

Pour en passer une en « Évaluation » :

1. Dans **Échéances**, touche le crayon de l'échéance.
2. Choisis **Type → Évaluation**.
3. Touche **Enregistrer**.

L'importance que tu avais choisie ne change pas.

## 3. Lire un cours en plein écran

Dans la page d'une **matière**, chaque chapitre et chaque fiche affiche maintenant ses **premières lignes** en gris. L'aperçu ne coupe jamais une formule en deux ; les tableaux et les blocs de code n'y apparaissent pas.

- Touche le bouton **plein écran** (les deux petites flèches à droite du chapitre ou de la fiche) : le cours s'ouvre sur toute la largeur de l'écran, sans les menus.
- Touche **Retour** en haut à gauche (ou fais le geste « retour » de l'iPhone) : tu reviens **au même endroit** de la page de la matière.
- Le même bouton **Plein écran** existe aussi en haut de la page d'un chapitre et de la page d'une fiche.
- Le petit soleil ou la petite lune en haut à droite change le thème (clair ou sombre).

## 4. Le profil du prof

Dans la page d'une matière, la carte **Profil du prof** est maintenant un **résumé** :

- les 3 premières attentes et les 3 premiers pièges, puis « + 2 autres » s'il y en a plus ;
- une phrase qui dit si des notes de méthode existent.

Pour tout lire, touche le bouton **plein écran** en haut à gauche de la carte, ou **Voir le profil complet**. Tu y trouves toutes les attentes, tous les pièges et les notes de méthode.

Pour **modifier** le profil, utilise toujours le crayon de la carte.

## 5. Ce qu'il faut vérifier sur ton iPhone

Avant de demander le merge, ouvre l'**aperçu Vercel** de la PR et importe ta sauvegarde JSON. L'aperçu a une autre adresse que l'app : il démarre vide. Ensuite :

1. **Tes QCM** : passe à la main tes échéances « Autre » qui sont des QCM en « Évaluation ». Vérifie qu'elles ne sont pas dans le Planning, et qu'elles sont bien dans Aujourd'hui.
2. **Une nouvelle évaluation** : crée-en une et vérifie que l'importance passe bien à « Normale ».
3. **Un vrai cours avec des formules** : ouvre un chapitre de maths ou de physique en plein écran. Les formules et les tableaux doivent être lisibles ; un tableau large doit défiler sur le côté, sans déborder de l'écran.
4. **Le retour au même endroit** : descends loin dans une matière, ouvre une fiche en plein écran, puis reviens avec « Retour », puis avec le geste « retour » de l'iPhone. Tu dois retomber au même endroit.
5. **La longueur des aperçus** : dis-moi si 4 à 5 lignes, c'est trop sur ton téléphone. On peut les raccourcir facilement.
6. **Le profil du prof** : le résumé doit tenir dans la carte, et le profil complet doit être lisible dans les deux thèmes.
