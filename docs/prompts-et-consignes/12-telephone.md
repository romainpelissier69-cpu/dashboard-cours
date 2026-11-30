# L'app sur ton iPhone (V2.3, P2-M16)

Trois choses : installer l'app sur l'écran d'accueil, voir ton agenda dans l'app Calendrier de l'iPhone, et te connecter
dans l'app installée. Tout se fait sur ton iPhone, sauf la partie 3 (Brevo, une fois, sur le PC).

## 1. Installer l'app sur l'écran d'accueil

1. Ouvre **https://dashboard-cours.vercel.app** dans **Safari** (pas dans un autre navigateur).
2. Touche **Partager** (le carré avec une flèche vers le haut, en bas de l'écran).
3. Fais défiler le menu, touche **Sur l'écran d'accueil**, puis **Ajouter**.
4. Ouvre l'app depuis la nouvelle icône « Cours » : elle s'affiche en plein écran, sans les barres de Safari.

À savoir :
- **L'app installée a son propre stockage**, séparé de Safari. Si tu viens de l'installer, elle est vide : connecte-toi à
  ton compte en ligne (partie 3), puis **Récupérer depuis mon compte** (Paramètres → Compte en ligne).
- Elle se met à jour toute seule (Paramètres → Version → « Vérifier les mises à jour »).
- La barre du haut (heure, batterie) est noire, dans les deux thèmes : c'est voulu, elle reste lisible.

## 2. Voir ton agenda dans le Calendrier de l'iPhone (fichier .ics)

Ce que contient le fichier : tes **échéances** (DS, compositions…), tes **événements** (rendez-vous, sorties,
anniversaires, répétitions comprises) et tes **devoirs**, des 30 derniers jours jusqu'à la fin. Il ne contient **pas** les
cours de ton emploi du temps ni les séances de révision. Le fichier est fabriqué sur ton téléphone : rien ne part sur
Internet.

1. Dans l'app : **Agenda** → bouton **⋯** → **Exporter .ics**.
2. Le menu de partage s'ouvre : choisis **Calendrier**. (Si le menu n'apparaît pas, le fichier est enregistré dans
   **Fichiers → Téléchargements** : touche-le, puis **Ajouter tout**.)
3. Choisis un **calendrier à part** (crée-en un « Cours » dans l'app Calendrier) : tu pourras le masquer ou le supprimer
   d'un coup.
4. Touche **Ajouter tout**.

Pour mettre à jour : refais l'export et importe-le **dans le même calendrier**. Chaque élément a un identifiant fixe :
il est mis à jour, pas dupliqué. Un élément supprimé dans l'app reste dans le Calendrier : supprime-le à la main (ou vide
le calendrier « Cours » puis réimporte).

Ce n'est **pas** un abonnement : le Calendrier ne se met pas à jour tout seul (il faudrait un serveur public ; idée pour
plus tard).

## 3. Se connecter dans l'app installée (code à 6 chiffres)

Le lien de l'e-mail s'ouvre dans Safari, pas dans l'app installée : il ne peut donc pas la connecter. L'app installée se
connecte avec un **code à 6 chiffres** :

1. Paramètres → Compte en ligne → ton adresse e-mail → **Recevoir un code**.
2. Ouvre l'e-mail, **recopie le code** dans l'app, valide.

**Ce que toi seul peux faire, une fois, sur le PC** : brancher Brevo pour que l'e-mail contienne le code (15 minutes) :
partie 4 de [`10-synchronisation.md`](10-synchronisation.md). Sans cela, l'e-mail ne contient qu'un lien et tu ne pourras
pas te connecter dans l'app installée. L'app sait déjà lire le code : rien à changer dans son code.

## 4. Les gestes dans l'Agenda

| Geste | Résultat |
|---|---|
| Toucher une ligne | Ouvre la fenêtre pour la modifier |
| **Appui long** (un peu plus d'une demi-seconde) | Menu : Modifier, Marquer fait (devoirs), Supprimer |
| **Balayer** vers la gauche ou la droite (semaine, mois, liste) | Semaine, mois ou période suivante / précédente |
| Faire défiler vers le haut ou le bas | Fait défiler la page, **sans rien déclencher** |
| Mois : toucher un jour | Sa liste s'affiche sous le calendrier |
| Semaine : « + » à droite d'un jour | Nouvel événement ce jour-là |

## 5. Ce que tu dois vérifier sur ton iPhone

- [ ] L'icône « Cours » est jolie et l'app s'ouvre en plein écran.
- [ ] Aucun défilement sur le côté dans l'Agenda (semaine, mois, jour, liste), en thème clair et sombre.
- [ ] Appui long sur une ligne : le menu s'ouvre (et la fenêtre de modification ne s'ouvre pas en plus).
- [ ] Balayage gauche / droite : change de semaine ; faire défiler la page ne change rien.
- [ ] Taper dans un champ ne fait **pas** zoomer la page.
- [ ] Exporter .ics → Calendrier : les échéances, événements et devoirs arrivent, aux bonnes heures (heure de Paris).
- [ ] Connexion par code dans l'app installée (après Brevo).

Si quelque chose ne va pas : décris ce que tu vois (ou une capture) à Claude.
