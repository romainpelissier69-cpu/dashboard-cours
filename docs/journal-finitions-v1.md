# Journal des finitions de la V1 (branche `v1-finitions`)

Chaque ligne = un changement visible ou un correctif, avec son commit. Pour annuler l'un d'eux : « annule <commit> »
(un `git revert` propre, puisqu'il y a un commit par changement).

## Changements faits de moi-même

| # | Avant | Après | Pourquoi | Commit |
|---|---|---|---|---|
| 1 | Un événement annuel du 29 février n'apparaissait que les années bissextiles | Il tombe le 28 février les autres années | Même règle que le correctif mensuel de la PR n° 1 (un 31 tombe le dernier jour des mois courts) | `dfc54e0` |
| 2 | Rappel de sauvegarde après 14 jours | Après 7 jours | Les guides disent « une fois par semaine » | `9759287` |
| 3 | `formatIssues` (code mort, utilisé seulement par ses tests) | Supprimé ; `formatPath` reste testé | Dette n° 14 | `cb158ff` |
| 4 | Une nouvelle version restait invisible jusqu'au prochain rechargement | Bandeau « Nouvelle version disponible » avec un bouton Recharger ; jamais de rechargement automatique | Limite n° 10 ; ne pas perdre une saisie en cours | `e41b5bf` |
| 5 | Aucune idée de la place prise par les données | Paramètres → Stockage : espace utilisé, barre, alerte à 70 % d'environ 5 Mo | Beaucoup de fiches à venir | `7386d71` |
| 6 | Champs Heure et Durée d'une échéance marqués seulement « Facultatif » | « Facultatif ; bloque ce créneau dans le planning » et « Facultatif ; 60 min si vide » (60 en exemple) | Limite n° 9 : rendre visible ce que fait (ou non) une échéance sans heure. Le planificateur ne place déjà aucune séance le jour J : pas de changement de calcul | `6f608b9` |
| 7 | Import limité à 1 Mo | 5 Mo | **Bug** : avec environ 300 fiches, une sauvegarde dépasse 1 Mo et n'aurait pas pu être restaurée | `b03e805` |
| 8 | Une mise à jour des données (migration) réécrivait le stockage sans copie | Copie brute dans `dashboard-cours:backup-before-migration` avant toute migration (version plus ancienne **ou plus récente**) ; test figé de la V1 | Protection des données (§4 de la mission) | `2563601` |
| 9 | — | Paramètres → Stockage : « Copie de sécurité » (date, versions, bouton Télécharger) et état de la protection contre l'effacement ; l'écran Importer sait relire cette copie | Pouvoir s'en servir sans aide | `2735ba3` |
| 10 | Bloc du chat coupé au milieu : « JSON invalide à la ligne 14… » | « JSON incomplet : le bloc semble coupé à la fin… Recopie-le en entier » | Message plus juste dans le cas le plus fréquent (réponse du chat tronquée) | `9978e16` |
| 11 | Sur téléphone, le titre d'une séance était écrasé (un mot par ligne) ; cases à cocher de 16 px | Le titre passe à la ligne ; zone tactile d'environ 44 px pour les cases (séances, devoirs) ; menu latéral plus haut | Vérification à 390 px | `56fb817` |
| 12 | L'Agenda s'ouvrait en vue semaine même sur téléphone (7 colonnes qui défilent) | Vue jour par défaut sur un écran de moins de 640 px ; semaine ailleurs. Un lien `?vue=` garde la vue demandée | Lisibilité sur téléphone | `8af0754` |
| 13 | Planning : « Libère des créneaux dans Semaine » | « … dans l'Agenda » | L'écran Semaine n'existe plus | `0ea2f6b` |
| 14 | « Cette semaine est paire (numéro de semaine officiel) » | « … (calcul par défaut) » ; bouton « Revenir au calcul par défaut » | Depuis la PR n° 1, le calcul ne suit plus le numéro ISO en 2027 | `64815e5` |
| 15 | Paramètres : « Session minimale / maximale » | « Séance minimale / maximale » | Vocabulaire unique : « séance » partout | `2e78e85` |
| 16 | Bilan du soir : « PC : TP pour dans 2 semaines » donnait le titre « TP pour » ; « SES : lire » devenait « SES: lire » | Titre « TP » ; espace gardée avant « : » | Typographie française et formulations courantes | `ce5d6aa` |
| 17 | — | Tests ajoutés : examen du jour déjà passé, passage 2026 → 2027 (semaine 53), passage à l'heure d'été 2027 | Passe de tests §3.E | `006cba8` |
| 18 | La consigne du Projet Claude ne décrivait pas l'emploi du temps | Elle décrit `busySlots` (cours, sport, trajets, semaines paires) et interdit `settings` | Premier remplissage à partir d'une photo d'emploi du temps | `c350276` |

## P2-M6 : préférences du planificateur

Paramètres → Planning de révision → **Préférences (facultatif)**. Rien ne change tant qu'elles sont vides.

- **Début de journée le week-end** : aucune séance avant cette heure le samedi et le dimanche.
- **Pause entre deux séances** : minutes libres entre deux séances.
- **Délai après le sport** : minutes libres après chaque créneau de sport.
- **Plage préférée** : les séances y vont d'abord, puis dans le reste de la journée (le jour visé reste prioritaire).
- **Reproposer les séances manquées** : une séance passée non cochée est replacée avant son échéance à la régénération.

Données : `SCHEMA_VERSION` 6, sans rien à transformer ; la copie de sécurité est faite au premier lancement (vérifié en local avec la sauvegarde figée). Tests : 8 tests du planificateur, test de migration, test de parcours du formulaire.

## Choix faits en hésitant (le plus simple et le plus prévisible)

- **Une seule copie avant migration**, remplacée par la suivante, plutôt qu'une copie par version : le stockage ne grossit pas à chaque mise à jour. Si le stockage est plein, l'ancienne copie est d'abord effacée pour faire de la place.
- **Échéance sans heure** : pas d'heure par défaut inventée (un DS sans heure reste sans heure) ; le formulaire explique la conséquence.
- **Apostrophes** : l'interface mélange ' et ’. Je ne les ai pas uniformisées : beaucoup de fichiers et de tests touchés pour un gain invisible. À faire avec la refonte (V2).
- **P2-M6** : fait à la demande de Romain, dans la même PR (voir ci-dessous).

## Vérifications faites

- Lint, tests et build verts à chaque commit.
- Aperçu local (jamais la production), à 1280 × 800 et 390 × 844 : exemples `01` à `05` importés dans l'ordre, réimport sans changement, `erreurs-exemple.json`, bloc coupé, fiche contenant des ```, gros jeu fictif hors dépôt (300 fiches, 40 échéances : planning en 185 ms, 562 ko de stockage), pas de défilement horizontal de page sur téléphone, console sans erreur, Échap ferme les fenêtres et rend le focus, mise à jour PWA annoncée puis rechargée, précache hors-ligne en place.
- Les gestes de la grille (glisser, redimensionner, appui long, Ctrl+Z, « cette fois seulement ») sont couverts par les tests de parcours de P2-M1 et P2-M2 ; je ne les ai pas refaits à la main.
- Données de test effacées de l'aperçu local à la fin.

## Limites restantes (connues, pour la V2)

- Vues semaine et mois : elles défilent horizontalement sur téléphone (la vue jour est maintenant celle par défaut).
- Bundle JS unique d'environ 640 kB.
