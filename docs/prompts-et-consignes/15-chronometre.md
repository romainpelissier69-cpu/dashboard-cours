# Le chronomètre (V2.4, P2-M18 ; « Je bosse » et temps automatique : V3.2, P2-M28)

L'app mesure le temps que tu passes vraiment à réviser. Rien n'est planifié.

## Ce qui se compte tout seul
- **Tes flashcards**, et la **lecture** d'une fiche ou d'un cours (page normale et plein écran). Pas la modification d'une page.
- Le compte s'arrête **3 minutes** après ton dernier geste, et tout de suite si le téléphone est verrouillé ou l'app cachée. Moins de
  2 minutes de lecture dans la journée : rien n'est noté.
- Aucun message : le temps apparaît dans « Cette semaine » et sur la fiche. Il se corrige ou se supprime comme une autre session.
- Pour l'arrêter : **Paramètres → Temps de travail → « Compter le temps tout seul »**. Le réglage vaut pour cet appareil.

## Sur papier : « Je bosse » (un appui)
1. **Aujourd'hui → carte « Chronomètre » → « Je bosse »** : c'est parti, avec ta dernière matière.
2. Autre matière ? Touche la **pastille** à côté du bouton, avant ou pendant : le temps déjà passé la suit.
3. **« Préciser »** (facultatif, avant, pendant ou après) : le type (Exercices si tu ne dis rien, Cours, Fiche, Entraînement) et le
   chapitre ou la fiche. Après l'arrêt, touche « Dernière session » pour la compléter.

Raccourci : sur la page d'une fiche ou d'un chapitre, le bouton **« Chronométrer »** démarre directement dessus.
Tant que « Je bosse » tourne ou est en pause, rien d'autre n'est compté : ton temps ne compte jamais double.

## Pendant la révision
- **Pause** puis **Reprendre** : le temps de pause n'est pas compté.
- Tant que le chronomètre existe, une **petite barre** reste en bas de chaque écran (au-dessus des onglets sur le téléphone), avec pause et arrêt. Touche-la pour revenir sur Aujourd'hui.
- Tu peux fermer l'app, verrouiller le téléphone ou recharger la page : le temps est calculé à partir de l'heure de départ, il continue de compter.
- L'anneau fait un tour toutes les 25 minutes. C'est juste un repère : rien ne s'arrête tout seul, aucun son, aucune notification.

## Arrêter
- **Arrêter** enregistre une session : la matière, le chapitre ou la fiche, le type et la **durée** en minutes. Aucune heure n'est affichée, seulement des durées.
- Si un chapitre ou une fiche était choisi, le message propose **« Cocher la fiche »** (ou le chapitre). Ce n'est jamais automatique.
- Moins d'une minute : rien n'est enregistré.
- Plus de **4 heures** : l'app te demande si tu as oublié le chronomètre. Tu peux corriger la durée, reprendre, ou ne rien garder.
- Une session commencée avant minuit compte pour le jour où elle a commencé.

## Tu as oublié de le lancer ?
Carte « Chronomètre » → **« Saisir à la main »** (en petit, en haut) : date, durée (boutons 15 min, 30 min, 45 min, 1 h, 1 h 30), matière, chapitre ou fiche, type.
Pour corriger ou supprimer une session du jour, touche-la dans **« Cette semaine » → « Temps révisé aujourd'hui »**.

## Où voir ton temps
- **Aujourd'hui → « Cette semaine »** : minutes par jour (flèches pour les semaines d'avant), temps par matière, bilan de la semaine (total, comparaison avec la semaine d'avant, matière la plus travaillée, meilleur jour, répartition par type).
- **Page d'une fiche ou d'un chapitre** : « X min chronométrées » (pour un chapitre, ses fiches comptent aussi).
- **Page d'une matière** : temps total chronométré.
- **Agenda, vue Jour** : la ligne « Temps révisé : 1 h 20 » et les sessions du jour.
- **« Demander conseil à Claude »** : le bilan contient ton temps des 14 derniers jours, chronométré ou compté tout seul.

## Les limites à connaître
- **Le chronomètre appartient à un seul appareil.** Lancé sur le téléphone, il ne se voit pas sur le PC, et inversement : arrête-le là où tu l'as lancé. Les **sessions enregistrées**, elles, se synchronisent avec ton compte comme le reste.
- Deux onglets ouverts sur le même appareil voient le même chronomètre.
- Le chronomètre en cours n'est pas dans la sauvegarde JSON, seulement les sessions arrêtées.
- La même fiche lue le même jour sur le téléphone et sur le PC donne deux sessions, une par appareil.

## À vérifier sur ton iPhone (aperçu Vercel de la PR)
1. Importe ta sauvegarde JSON dans l'aperçu (adresse différente, donc données vides au départ).
2. Touche « Je bosse », **verrouille l'écran** 5 minutes, puis rouvre l'app : le temps doit avoir avancé d'environ 5 minutes.
3. Ferme complètement l'app installée, rouvre-la : le chronomètre est toujours là.
4. Pause, attends, reprends : le temps de pause n'est pas compté.
5. Utilise tout d'une main : « Je bosse », la pastille de matière, Pause et Arrêter avec le pouce.
6. Ajoute du temps à la main et vérifie qu'il apparaît dans « Cette semaine ».
7. Regarde la barre du bas sur Agenda, Planning, Matières : elle ne doit rien cacher d'important.
8. Lis une fiche 3 minutes en la faisant défiler, sans rien lancer : elle affiche « 3 min chronométrées ». Refais-le avec l'écran
   verrouillé au milieu : ce temps-là n'est pas compté.
