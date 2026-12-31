Mission M31 V4.2

# 37 — Prompt de la mission P2-M31 (V4.2, s'organiser)

> Prompt **prêt à lancer** une fois M30 dans `main`. Nouvelle session Claude Code, puis : `Mission M31 V4.2 : fais la mission 31 du dépôt`.
> Troisième des cinq missions de la V4. Elle refait l'Agenda autour de la semaine et ajoute « À faire », les priorités, le bouton « + » et la préparation du lendemain.

Premier geste : applique ce titre à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M31 V4.2 » et continue sans attendre.

Vérifie ensuite les préalables :
- M30 est dans `main` : `SCHEMA_VERSION` 16, collection `habits`. Sinon, dis-le en une phrase et arrête-toi.
- `EVENT_CATEGORIES` ne contient pas `tache`. Sinon la mission est faite : dis-le et arrête-toi.

---

# RÉGLAGE DE LA SESSION
- **Modèle** : Opus 5.6. **Effort** : élevé (données et agenda, l'écran le plus dense de l'app).
- **Où** : PC de préférence (glisser-déposer, trois vues à regarder), sinon cloud avec Playwright.
- **Taille** : grosse mission, au moins 1 h 30.
- **Autonomie** : plan en une ligne puis enchaîne. Une question courte seulement si tu es bloqué.
- **Mise en ligne en deux temps** : aperçu essayé, puis merge **et** connecteur redéployé dans la foulée.
- Romain n'est pas développeur et dicte à la voix : mots simples.

# À LIRE, dans cet ordre
1. `CLAUDE.md`, `docs/conception-resume.md`.
2. **[`34-v4-reference.md`](34-v4-reference.md) en entier**, surtout §8, §11, §13.
3. `docs/conception.md` : §3.2 (Agenda), §5.1, §5.5, §6.6, §10.2.
4. Code : tout `src/features/agenda`, `src/features/schedule` (`schedule.ts`, `WeekGrid.tsx`, `gridActions.ts`, `ItemEditor.tsx`, `BusySlotsSection.tsx`), `src/lib/ics.ts`, `src/lib/dates.ts`, `src/features/deadlines` (`deadlines.ts`, `program.ts`, formulaire), `src/features/habits/*`, `src/features/today/*`, `src/features/connector/connectorData.ts`, `src/features/importer/importFormat.ts`, `src/features/account/merge.ts`, `src/ui/tokens.ts`, `useTouchGestures`, `FloatingPanel`, `ContextMenu`.

# OBJECTIF
Romain ouvre l'Agenda et voit sa **semaine** : le lycée en un seul bloc, le sport, et en bas de chaque jour ce qui est vraiment important. Dessous, ce qu'il y a à faire aujourd'hui et ce qui arrive. Ajouter quelque chose prend **deux appuis** depuis n'importe où. Le soir, l'app aide à préparer le lendemain, sac compris. Un jour sans cours se déclare en un geste.

---

# 1. LES DONNÉES (`SCHEMA_VERSION` 17)

**Réutilise les événements** : une tâche est un `CalendarEvent`. Elle profite ainsi de la synchronisation, de la recherche, de l'export .ics, du connecteur et de l'annulation déjà en place. Pas de nouvelle collection.

| Où | Champ | Règle |
|---|---|---|
| `EVENT_CATEGORIES` | + `tache` | libellé « À faire » ; toute la journée ou avec une heure ; `done` comme un devoir ; `blocksRevision` faux |
| `events` | `priority?: 1 \| 2 \| 3` | absente = l'app propose (§2.1) ; présente = choix de Romain, gagne toujours |
| `events` | `doneOn?: date[]` | pour une tâche ou un devoir **répété** : dates cochées ; `done` ne sert qu'aux non répétés |
| `deadlines` | rien | la priorité vient de `weight` et de la date |
| `holidays` | `kind?: 'sans-cours'` | « Pas cours ce jour-là », id `sans-cours-<date>`, un seul jour, libellé « Pas cours » |
| `subjects` | `bag?: string[]` | ce qu'il faut dans le sac pour cette matière, 8 au plus, 40 caractères chacun |
| `settings` | `bagAlways?: string[]`, `bagSport?: string[]` | ce qu'il faut tous les jours de cours, et les jours de sport |
| `habitDays` | `bag?: true` | « sac prêt » ce soir-là |

- **Migration 17** : aucune transformation ; test depuis 16, 15 et la sauvegarde figée.
- **Attention à `holidays.kind`** : une vraie période de vacances suspend les cours **et** les créneaux « jours de classe seulement » (`isSchoolDaySlot`). Un jour « sans cours » ne retire **que les cours** : le sport du soir reste. Relis **chaque** usage de `holidayOn` et `holidays` (`grep`) et décide : l'agenda et le planificateur (cours retirés seulement), le bilan du soir et le connecteur (pas de « Vacances : rien à faire ce soir »), le fond coloré des vacances (non, un simple libellé), les réglages (« Calendrier scolaire » liste les deux séparément), les habitudes (`cours` ne compte pas), `nextSchoolDay` (jour sauté).
- **Fusion** : `SET_FIELDS` pour `events.doneOn`, `subjects.bag` ; `priority` champ normal ; deux « sans cours » du même jour ont le même id, donc aucun doublon.
- **Import, export, conflits** : libellés (« Priorité », « Fait le », « Sac »), exemple `docs/examples/13-taches-et-priorites.json`.
- **Export .ics** : une tâche sort en événement d'une journée, titre précédé de « À faire : », une tâche faite n'est pas exportée. Priorité dans `PRIORITY` (RFC 5545 : 1 très important, 5 important, absent sinon). Un jour sans cours n'est pas exporté. Identifiants stables.
- **Connecteur** : `tache`, `priority` et `sans-cours` lisibles et écrivables par `write_items` (Claude peut ajouter une tâche). `bag` lisible. Mets à jour les descriptions des outils et la consigne du Projet : « une chose à faire = événement de catégorie `tache` ; ne mets `priority` que si Romain le dit ».

---

# 2. LA LOGIQUE PURE

## 2.1 Priorités (`src/features/agenda/priority.ts`)
`priorityOf(item, ctx)` → `{ value: 1 | 2 | 3, suggested: boolean }`. Un choix de Romain gagne. Sinon, première règle qui s'applique :

| Élément | Très important (3) | Important (2) | Normal (1) |
|---|---|---|---|
| Échéance | `weight` 3, ou `weight` 2 à J-2 ou moins | `weight` 2, ou `weight` 1 à J-1 | le reste |
| Devoir | dû aujourd'hui ou demain et pas fait | dû dans 2 ou 3 jours | le reste |
| Tâche | en retard de 2 jours ou plus | due aujourd'hui | le reste |
| Rendez-vous | — | catégorie `rdv` | |
| Anniversaire, sortie, perso, autre | — | — | toujours |
| Habitude | — | — | toujours |

Un élément fait n'a plus de priorité affichée. `sortByPriority` : priorité décroissante, puis heure, puis échéances avant devoirs avant tâches, puis titre. Chaque ligne du tableau a son test.

## 2.2 Les deux listes (`todo.ts`)
- `todoToday(data, today)` : tâches et devoirs du jour, échéances du jour, ce qui est en retard et pas fait (en premier, sous « Reste à faire »), et les devoirs à **faire** ce soir pour le prochain jour de cours (sous « Pour demain »).
- `upcoming(data, today, days = 14)` : échéances, devoirs, tâches, rendez-vous, sorties et anniversaires à partir de demain, groupés par jour, sans les cours ni le sport hebdomadaire. Sept lignes puis « Voir la suite ».
- Une tâche répétée n'apparaît qu'une fois, à sa prochaine date non cochée.

## 2.3 La semaine de vie (`lifeWeek.ts`)
`lifeDay(date, data)` rend, pour chaque jour :
- `school?: { start, end, count }` : **un seul bloc** du début du premier cours à la fin du dernier (« Cours 8 h – 18 h »), trous compris ; rien si pas de cours ; `noSchool: true` si jour « sans cours ». Les cours sautés ou déplacés (`slotExceptions`) sont pris en compte.
- `sport[]` : créneaux `sport` et entraînements enregistrés ce jour-là (un entraînement fait sur un créneau prévu ne donne qu'une ligne, avec une coche).
- `timed[]` : rendez-vous, sorties et événements avec heure, échéances avec heure.
- `important[]` : priorités 3 puis 2, sans heure ou à rendre ce jour-là.
- `others` : nombre d'éléments normaux non montrés.

## 2.4 Le sac (`bag.ts`)
`bagFor(date, data)` : pour le prochain jour de cours, dans l'ordre des cours, sans doublon (comparaison sans casse ni accent) : `bagAlways`, puis `subject.bag` de chaque matière du jour, puis `bagSport` si un sport est prévu, puis « Devoir de maths à rendre » pour chaque devoir dû. Chaque ligne dit pourquoi (« Maths, 10 h »).

---

# 3. L'AGENDA DE LA VIE (`/agenda`)

## 3.1 Le haut de l'écran
- Titre « Agenda », la période (« 11 – 17 janvier »), flèches précédent et suivant, « Cette semaine ».
- **Un petit bouton à trois positions** : Jour, Semaine, Mois (`role="radiogroup"`, 36 px de haut sur ordinateur, 44 px sur téléphone), la position active glisse (0,25 s). **L'écran s'ouvre toujours sur la semaine**, téléphone compris : change `defaultView`. `?vue=` garde le dessus, et `?vue=liste` continue de marcher (la liste passe dans le menu « ⋯ », avec l'export .ics et les filtres).
- À droite : le bouton **« + »** (§6).
- Changer de vue garde le jour choisi. Transition entre vues : fondu de 0,2 s, jamais de déplacement de tout l'écran.

## 3.2 Vue semaine
```
┌ lun 11 ┬ mar 12 ┬ mer 13 ┬ JEU 14 ┬ ven 15 ┬ sam 16 ┬ dim 17 ┐
│ Cours  │ Cours  │ Cours  │ Cours  │ Pas    │        │        │
│ 8 – 18h│ 8 – 17h│ 8 – 12h│ 8 – 18h│ cours  │        │        │
│ Sport  │        │ Sport  │        │        │ Sortie │        │
│        │ 17:30  │        │        │        │ 14:00  │        │
│        │ Dentiste        │        │        │        │        │
│ ────── │ ────── │ ────── │ ────── │ ────── │ ────── │ ────── │
│ !! DS  │ ! Rendre        │ !! DM  │        │        │ ! Ranger│
│   maths│   le DM│        │        │ + 2    │        │        │
└────────┴────────┴────────┴────────┴────────┴────────┴────────┘
┌ À faire aujourd'hui ────────┐ ┌ Les prochains jours ─────────┐
```
- **Pas de grille d'heures ici** : sept colonnes lisibles d'un coup d'œil. Toute la largeur, hauteur minimale 380 px.
- En haut de chaque colonne : le jour (« jeu. 14 »), aujourd'hui en pastille pleine et colonne teintée `primary-soft/40` ; les jours passés atténués.
- Puis le **bloc du lycée** (une couleur neutre, pas de matière), le sport (icône `Dumbbell`), puis ce qui a une heure, dans l'ordre.
- **Collé en bas** de la colonne, sous un filet : très important, puis important, trois lignes au plus, puis « + 2 ». Signe `!!` ou `!` en gras devant le titre, couleur `danger` ou `warning`, fond doux.
- Chaque élément : une ligne, deux au plus, texte de 13 px, hauteur 28 px au moins (zone 32 px à la souris, 44 px au doigt). Une tâche ou un devoir a son rond à cocher.
- Appui sur le bloc du lycée : petit panneau avec les cours du jour, « Voir l'agenda des cours », et « Pas cours ce jour-là ». Appui sur une zone vide : ajouter à ce jour. Appui sur le nom du jour : vue Jour.
- **Glisser** une tâche ou un événement sans heure vers un autre jour change sa date (annulable) ; au clavier et au doigt, « Déplacer vers… » dans le menu. Ne propose pas le glisser pour une échéance.
- Arrivée : les colonnes entrent en cascade de gauche à droite, 0,04 s chacune.
- **De 768 à 1023 px** : colonnes plus serrées, titres sur deux lignes. **Téléphone** : une bande des sept jours (lettre, numéro, un point `danger` ou `warning` s'il y a de l'important), aujourd'hui choisi, balayage pour changer de semaine ; dessous **les sept jours l'un sous l'autre** (reprends `WeekList`), aujourd'hui en premier dans la vue, chacun avec lycée, sport, heures, important. Un appui sur la bande fait défiler jusqu'au jour. Les deux listes suivent dessous.

## 3.3 Vue mois
- Une case par jour, lundi en tête, six rangées au plus, hauteur minimale 96 px. Dans chaque case : le numéro et **ce qui a la plus haute priorité**, deux lignes au plus, puis « + 3 ». Sans rien d'important : un petit point neutre s'il y a des éléments normaux.
- « Tâches ou habitudes » : si le jour est passé et sans élément, la case montre en bas le niveau d'habitudes du jour, un trait de 3 px dont la longueur suit le score. Pas dans le futur.
- Vacances : fond doux et nom sur le premier jour de chaque rangée. Jour sans cours : petit mot « Pas cours ».
- Appui sur une case : vue Jour. Au survol ou au focus : la liste complète du jour en petit panneau.
- Téléphone : `MonthCompact` existant, points colorés par priorité (rouge, ambre, neutre, trois au plus, plus un signe dans le nom accessible), et la liste du jour choisi dessous.

## 3.4 Vue jour
- Le calendrier **plus étroit** (2fr) avec la grille d'heures existante (`WeekGrid` sur une date), et **à sa droite** (1fr) les deux listes l'une sous l'autre. Sous 1024 px, elles repassent dessous.
- Ligne de l'heure actuelle (trait `accent` de 2 px et point), défilement automatique vers l'heure actuelle ou le premier élément.
- Le bilan du soir reste sous la grille, avec son ancre `#bilan-du-soir`.

## 3.5 « À faire aujourd'hui » et « Les prochains jours »
- Deux cartes de même hauteur, à gauche et à droite, partagées par les trois vues (un seul composant chacune).
- **À faire** : ligne = rond à cocher, signe de priorité, titre, matière (`SubjectChip`) ou catégorie, heure. Cocher : trait qui barre le titre en 0,2 s, la ligne reste 1,5 s puis part dans « Fait (3) », replié. Champ « Ajouter à aujourd'hui… » en bas : `Entrée` ajoute et garde le focus.
- « Reste à faire » : tâches d'avant, avec « Aujourd'hui » et « Laisser tomber » en un appui chacun (la seconde supprime, annulable). Pas de rouge sur le titre : seulement la date.
- **Les prochains jours** : groupes « Demain », « samedi 16 », avec `J-3` pour les échéances (couleurs de compte à rebours existantes).
- Vides : « Rien pour aujourd'hui. » et « Rien de prévu dans les deux semaines. »
- **Changer la priorité** : un appui sur le signe ouvre trois boutons (`!!`, `!`, —) sur place ; une priorité proposée est en contour, une priorité choisie est pleine ; « Laisser l'app décider » retire le choix.

---

# 4. L'AGENDA DES COURS (`/cours/agenda`)
- Garde l'écran d'avant M31 : grille d'heures, chaque cours avec sa couleur, les devoirs et les échéances. C'est `scope="cours"` de M29. Vues jour, semaine, mois ; ouvre sur la semaine (téléphone : liste par jour).
- Sous chaque cours, ses devoirs : une pastille « 2 devoirs » qui ouvre la liste.
- Pas de rendez-vous, pas de sport, pas de tâches de vie. Pas de rappel.
- **Mêmes données** : un devoir coché ici est coché dans l'agenda de vie, et inversement (test).
- Le réglage de l’emploi du temps (`BusySlotsSection`, `ManualBlocksSection`) vit **ici**, plus dans l'agenda de vie.

# 5. « PAS COURS CE JOUR-LÀ »
- Où : panneau du bloc du lycée, menu du jour dans les deux agendas, et le bouton « + ».
- Effet immédiat : le bloc du lycée se vide en fondu, « Pas cours » s'affiche, message « Pas de cours lundi 18. » avec « Annuler ». Le même endroit propose ensuite « Remettre les cours ».
- Si des **échéances ou devoirs** tombent ce jour-là, ils restent, et l'app demande une fois : « 2 devoirs étaient pour ce jour. Les déplacer au prochain cours ? » (Oui, Non). Une échéance n'est jamais déplacée toute seule.
- Plusieurs jours : « Jusqu'au… » facultatif, dix jours au plus (au-delà : « Pour des vacances, passe par le calendrier scolaire. »).
- L'emploi du temps ne change jamais. Marquer un jour passé est possible (les habitudes de ce jour se recalculent).

# 6. LE BOUTON « + »
- **Partout** sauf dans la zone cours, les lectures plein écran et les sessions de cartes. Ordinateur : bouton rond de 52 px en bas à droite, à 24 px des bords. Téléphone : 52 px, au-dessus de la barre du bas (16 px d'écart, zone sûre comprise), il se cache quand le clavier est ouvert et quand on défile vers le bas, revient vers le haut. Il ne couvre jamais un bouton : prévois la place en bas des pages. Il s'efface quand un chronomètre affiche sa barre au même endroit (il passe au-dessus). Raccourci clavier `N`.
- **Deux appuis pour ajouter** : premier appui, une petite feuille s'ouvre, champ déjà actif, avec quatre choix : **À faire**, **Rendez-vous**, **Devoir**, **Pas cours**. « À faire » est choisi d'avance, pour aujourd'hui (demain après 20 h). Taper le titre, deuxième appui : ajouté.
- Sous le champ, des pastilles : Aujourd'hui, Demain, Samedi, une date ; et la priorité proposée, modifiable.
- **Compréhension du texte**, locale et testée, dans l'esprit de `parseHomeworkLines` : « dentiste mardi 17h30 » → rendez-vous, mardi, 17:30 ; « ranger ma chambre samedi » → tâche, samedi ; « appeler mamie !! » → très important ; « maths ex 12 pour jeudi » → devoir, matière, jeudi. Ce qui est compris s'affiche en pastilles **avant** l'ajout ; ce qui ne l'est pas reste dans le titre. Rien ne se devine en silence.
- La dictée du clavier iPhone doit marcher : virgules, majuscules et points en trop ignorés.
- Après l'ajout : la feuille reste ouverte 1 s avec « Ajouté pour demain », puis se ferme. « Encore un » la garde ouverte.
- `EventForm` complet derrière « Plus d'options ».

# 7. PRÉPARER LE LENDEMAIN
- Carte **« Demain »**, le soir à partir de 18 h, veille d'un jour de cours : dans la vue Jour de l'agenda et dans l'onglet Habitudes, et une entrée « Préparer demain » dans la barre du jour d'Aujourd'hui (elle ne déplace aucun widget).
- Contenu : l'heure du premier cours, la liste du sac à cocher, les devoirs pas faits, ce qui a une heure demain. Puis un bouton **« Sac prêt »** qui coche tout d'un coup (`habitDays.bag`).
- Les coches du sac une par une restent sur l'appareil (clé `dashboard-cours:bag`, vidée après le jour concerné) ; seul « sac prêt » se synchronise.
- **« Sac prêt » n'est pas une habitude** et n'entre pas dans le score (Romain ne l'a pas demandé).
- Régler le sac : page de la matière (« Dans le sac »), et Paramètres → Agenda (« Tous les jours », « Jours de sport »). Vide au départ : la carte montre les matières du jour et « Ajouter ce qu'il te faut ». Aucune liste inventée.

---

# 8. COULEURS ET ACCESSIBILITÉ
- Nouveau token `event-tache` (+ `-soft`) dans les 24 palettes ; vérifie qu'il se distingue de `devoir` et `perso`. Priorités : `danger` et `warning` existants.
- Un DS très important et un bouton « Supprimer » ne doivent pas se ressembler dans la palette Rouge : signe et mot en plus.
- La grille semaine est un vrai tableau pour un lecteur d'écran : flèches pour passer d'un jour à l'autre, `Entrée` pour ouvrir. Une annonce « Dentiste, mardi 17 h 30, ajouté ».
- Titres longs : deux lignes puis « … », texte complet dans le panneau.
- Semaine à cheval sur deux mois ou deux années, 1er janvier, 29 février : période écrite en entier (« 28 décembre – 3 janvier »).

# HORS PÉRIMÈTRE
Calendrier Apple (M33 ; mais garde des identifiants stables, il en dépend). Notifications (M33). Calendrier d'entraînement et charge (M32). Projets et objectifs. Planificateur de révisions : inchangé.

# DÉMARCHE (un commit par étape)
1. Schéma 17, migration, import, export, .ics, fusion, connecteur ; tests.
2. `priority.ts`, `todo.ts`, `lifeWeek.ts`, `bag.ts`, compréhension du texte ; tests.
3. Vue semaine et bouton à trois positions, ordinateur puis téléphone.
4. Vues mois et jour, les deux listes.
5. Agenda des cours et « Pas cours ce jour-là ».
6. Bouton « + ».
7. Préparer demain.
8. Relecture, documentation, version 4.2.0.

**Point d'essai** : après l'étape 4, trois captures à Romain (semaine, mois, jour), puis continue.

# CRITÈRES D'ACCEPTATION
1. L'Agenda s'ouvre sur la semaine partout ; un seul calendrier à l'écran ; un petit bouton change la vue.
2. En semaine et en mois, les deux listes sont dessous, à gauche et à droite ; en jour, à droite du calendrier.
3. Le lycée est un seul bloc dans la vie, chaque cours est visible dans l'agenda des cours, et les deux lisent les mêmes données (test dans les deux sens).
4. Ajouter une tâche pour aujourd'hui : deux appuis et un titre, depuis n'importe quel écran de vie.
5. « Pas cours » vide les cours des deux agendas, garde le sport, les devoirs et l'emploi du temps, et s'annule sans trace.
6. Une priorité choisie n'est jamais changée par l'app ; chaque priorité a une couleur et un signe.
7. Une tâche répétée cochée un jour ne l'est pas les autres.
8. Un devoir coché n'importe où l'est partout (Aujourd'hui, Focus cours, les deux agendas, bilan du soir, connecteur).
9. Sauvegardes 15 et 16 importées sans perte ; sauvegarde figée verte.
10. 390 px : aucun défilement horizontal, bouton « + » jamais sur un contrôle.
11. Semaine de 80 éléments : affichée en moins de 100 ms sur le PC.
12. L'habitude « Devoirs » et « Cours du jour » de M30 donnent toujours le bon résultat, jours sans cours compris.

# CONTRÔLES
- **Tests** : tableau des priorités ; listes ; bloc du lycée (trous, exceptions, parité, vacances, sans cours) ; sac (doublons, accents) ; au moins 40 phrases du bouton « + », dont dix qui ne doivent **pas** être comprises de travers ; fusion ; connecteur ; .ics (aller-retour, `PRIORITY`) ; parcours clavier.
- **Captures** : 390 × 844, 820 × 1180, 1280 × 800, 1920 × 1080 ; trois vues ; semaine vide, normale, chargée ; vacances ; jour sans cours ; feuille « + » ; carte Demain ; cinq palettes, dont Rouge.
- **À la main** : glisser une tâche, balayer sur téléphone, clavier iPhone ouvert avec la feuille « + », hors ligne.

# LIVRAISON
Référence §14 en entier (schéma changé : clé Supabase vérifiée avant, connecteur redéployé juste après). La consigne du Projet change : Romain la recolle. À essayer sur iPhone : la semaine, « + » à la dictée, « Pas cours ».

# DOCUMENTATION
Conception §3.2, §5.1, §5.2, §6.2, §6.6, §9.3, §10.2, §12, §13, §16 ; résumé ; `CLAUDE.md` (numéro de schéma) ; guide `docs/prompts-et-consignes/<numéro suivant>-s-organiser.md` ; README ; consigne.

# COMPTE RENDU
Ce qui change dans l'Agenda, comment ajouter, comment déclarer un jour sans cours ; ce qui n'est pas vérifié ; choix faits par toi (règles de priorité, sac hors score) ; lint, tests, build ; demande une sauvegarde ; prochaine étape : `Mission M32 V4.3 : fais la mission 32 du dépôt`.
