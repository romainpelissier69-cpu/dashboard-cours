Mission M30 V4.1

# 36 — Prompt de la mission P2-M30 (V4.1, ma journée)

> Prompt **prêt à lancer** une fois M29 dans `main`. Nouvelle session Claude Code, puis : `Mission M30 V4.1 : fais la mission 30 du dépôt`.
> Deuxième des cinq missions de la V4. Elle remplit Aujourd'hui avec de **vraies données de chaque jour**, saisies en quelques appuis.

Premier geste : applique ce titre à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M30 V4.1 » et continue sans attendre.

Vérifie ensuite les préalables :
- M29 est dans `main` : `src/features/today/TodayPage.tsx` existe et `package.json` ≥ 4.0.0. Sinon, dis-le en une phrase et arrête-toi.
- `SCHEMA_VERSION` vaut 15 et `AppData` n'a pas de collection `habits`. Si elle existe, la mission est faite : dis-le et arrête-toi.

---

# RÉGLAGE DE LA SESSION
- **Modèle** : Opus 5.6. **Effort** : élevé (nouvelles données, fusion entre appareils, règles de comptage).
- **Où** : PC ou cloud. En cloud, `npm ci` d'abord.
- **Taille** : grosse mission, au moins 1 h 30. Logique pure et tests d'abord, écrans ensuite.
- **Autonomie** : plan en une ligne puis enchaîne. Une question courte seulement si tu es bloqué.
- **Mise en ligne en deux temps** : 1) PR et aperçu essayé par Romain ; 2) merge **et** connecteur redéployé dans la foulée. Jamais l'un sans l'autre.
- Romain n'est pas développeur et dicte à la voix : mots simples.

# À LIRE, dans cet ordre
1. `CLAUDE.md`, `docs/conception-resume.md`.
2. **[`34-v4-reference.md`](34-v4-reference.md) en entier**, surtout §6, §7, §11 et §13 (liste de contrôle d'une collection).
3. `docs/conception.md` : §5 (en entier), §5.6, §7.3, §7.9, §8.3.
4. Code : `src/lib/schemas.ts`, `src/lib/dates.ts`, tout `src/store`, `src/features/today/*`, `src/features/tracking/*`, `src/features/agenda/EveningReview.tsx`, `homework.ts`, `eventActions.ts`, `src/features/schedule/schedule.ts` (`slotOccurrences`, `holidayOn`), `src/features/importer/importFormat.ts`, `src/features/account/merge.ts`, `conflictView.ts`, `autoSync.ts`, `src/features/connector/connectorData.ts` et ses tests, `src/ui/Pop.tsx`, `toast.ts`, `DialogFrame.tsx`.

# OBJECTIF
Romain ouvre l'app au réveil : « Je suis réveillé », trois habitudes, c'est fini. En rentrant : le goûter. Le soir : ce qui reste se coche en moins d'une minute, puis « Je vais dormir ». La bannière compte, la grille du rythme se remplit, et un jour oublié se rattrape sans effort.

---

# 1. LES DONNÉES (`SCHEMA_VERSION` 16)

Quatre collections, toutes vides au départ, et des champs optionnels.

### 1.1 `habits` — la liste (`habitSchema`)
| Champ | Type | Règle |
|---|---|---|
| `id` | id | ids fixes de la référence §6 pour les dix de départ |
| `name` | texte 1 à 60 | |
| `icon` | énumération | voir 5.3 |
| `moment` | `reveil` \| `journee` \| `retour` \| `soir` \| `objectif` | |
| `order` | entier ≥ 0 | dans son moment |
| `bonus` | `true`, optionnel | compte quand c'est fait, jamais raté |
| `auto` | `ecran` \| `sport` \| `coucher` \| `cours`, optionnel | se coche seule |
| `target` | optionnel | minutes si `auto: ecran` (180) ; `HH:mm` si `auto: coucher` (`23:30`) ; refusé ailleurs |
| `weekdays` | liste de 1 à 7, optionnelle | absente = tous les jours |
| `from` | date | premier jour compté |
| `until` | date, optionnel | dernier jour compté (habitude arrêtée) |

**Changer un objectif ne réécrit pas le passé** : passer de 3 h à 2 h 30 met `until` = hier sur l'ancienne version et crée une nouvelle habitude (`habitude-ecran-2027-02-01`) à partir d'aujourd'hui. Si l'ancienne commence aujourd'hui, modifie-la sur place.

### 1.2 `habitDays` — les coches à la main (`habitDaySchema`)
`{ id: 'habitudes-<date>', date, done: id[] , skipped?: id[] }`.
- `done` ne contient **que** les coches faites à la main. Les habitudes automatiques ne s'y écrivent jamais : elles se **calculent** à partir des autres données (même règle que le statut d'une fiche en V3.2).
- `skipped` : « pas aujourd'hui » (malade, en voyage) : l'habitude sort du total de ce jour. Une habitude n'est jamais dans les deux listes.
- Un jour sans aucune coche n'a pas d'entrée : la dernière coche retirée supprime l'élément.

### 1.3 `trainingLogs` — les entraînements (`trainingLogSchema`)
`{ id, date, kind: 'gym' | 'salle' | 'autre', label?: texte ≤ 40, durationMin?: 1 à 600, intensity?: 1 | 2 | 3 | 4 | 5 }`. Plusieurs par jour possibles. Id : `sport-<date>-<kind>` pour le premier du type ce jour-là, puis suffixe `-2`. `label` n'existe que pour `autre`.
Durée et intensité sont facultatives mais **proposées dès M30**, pour que la charge de M32 ait un passé.

### 1.4 `moodLogs` — le ressenti (`moodLogSchema`)
`{ id: 'ressenti-<date>', date, body?: 1 à 5, mind?: 1 à 5 }`, au moins une des deux notes.

### 1.5 Champs ajoutés
- `sleepLogs.estimated?: true`, `screenTimeLogs.estimated?: true`.
- `settings.firstName?` (1 à 30) : reprend au premier lancement la clé d'appareil `dashboard-cours:prenom` de M29, puis cette clé n'est plus lue.
- `settings.nightStartedAt?` : chaîne locale `YYYY-MM-DDTHH:mm`, posée par « Je vais dormir », retirée par « Je suis réveillé ». Dans les réglages pour que le téléphone et le PC voient la même nuit.

### 1.6 Migration
`if (fromVersion < 16)` : ajoute les quatre collections vides, rien d'autre. Aucune habitude créée sans un geste de Romain. Tests : depuis la 15, depuis la 1 (sauvegarde figée), aller-retour d'export, document déjà en 16 inchangé.

### 1.7 Fusion entre appareils (`merge.ts`)
| Donnée | Règle |
|---|---|
| `habitDays.done`, `.skipped` | `SET_FIELDS` : deux appareils cochent chacun une habitude → les deux restent ; une coche retirée d'un côté reste retirée |
| les deux listes à la fois | `repairReferences` : `done` gagne sur `skipped` ; ids d'habitudes inconnues retirés |
| `habits` | champ par champ ; même `from` des deux côtés sinon le plus ancien, sans question |
| une entrée par jour (`habitDays`, `moodLogs`) | dédoublonnage par date, comme les nuits ; pour `habitDays`, **union** des listes |
| `sleepLogs`, `screenTimeLogs` | une vraie valeur gagne toujours sur une valeur estimée, sans question ; deux vraies valeurs différentes → conflit normal |
| `settings.nightStartedAt` | la plus récente gagne ; ignorée si une nuit réelle existe déjà pour ce réveil |
| `trainingLogs` | normal |

Un conflit affiché à Romain pour une simple coche serait un échec : écris le test « deux appareils hors ligne une journée entière, aucun conflit ».

### 1.8 Import, export, connecteur
- Import, export, références, libellés français (« Habitude », « Journée d'habitudes », « Entraînement », « Ressenti »), exemple `docs/examples/12-ma-journee.json` avec des valeurs inventées, README des exemples.
- `habits` et `habitDays` : **lisibles** par Claude (`list_items`), écriture refusée avec « Ça se coche dans l'app pour l'instant. » (M33 ouvrira l'écriture).
- `trainingLogs` et `moodLogs` : dans `TRACKING_KEYS`, donc fermés en lecture et en écriture. Vérifie aussi `chatContext`, `get_activity_report`, `get_evening_review`, la recherche et le contexte « Demander conseil » : un test cherche les valeurs privées dans toutes leurs sorties.
- `settings.firstName` et `nightStartedAt` ne sortent d'aucun outil de Claude.

---

# 2. LA LOGIQUE PURE (`src/features/habits/`)

## 2.1 Le jour de vie
`lifeDay(now)` : avant **4 h du matin**, on est encore la veille. Se brosser les dents à 0 h 30 compte pour la soirée qui finit. Tout Aujourd'hui (coches, liste, compteur) utilise ce jour ; la date de la bannière aussi. Les cours, devoirs et échéances gardent `todayLocal()`.

## 2.2 Quand une habitude est faite
| `auto` | Faite le jour J si… | Ne compte pas (hors total) si… |
|---|---|---|
| — | son id est dans `done` | `skipped`, jour absent de `weekdays`, hors `from`/`until` |
| `ecran` | temps réel de J **strictement inférieur** à l'objectif | valeur estimée, ou rien de saisi et J est passé depuis plus de 2 jours |
| `coucher` | nuit commencée le soir de J à ou avant l'objectif (entre 18 h et l'objectif ; après minuit = non) ; regarde `nightStartedAt` puis `sleepLogs` du lendemain | nuit estimée ou absente |
| `sport` | un `trainingLogs` existe ce jour-là | toujours, si elle n'est pas faite (bonus) |
| `cours` | bilan du soir écrit pour J (`journal`) **ou** une fiche ou un chapitre daté de J (`courseDate`, `startDate`) | aucun cours ce jour-là (`slotOccurrences`, vacances comprises) |

- `habitude-devoirs` : à la main. Hors total si aucun devoir n'est dû pour le prochain jour de cours (`nextSchoolDay`, à déplacer de `connectorData.ts` vers `src/features/schedule/` sans changer son comportement ; le connecteur l'importe de là). Si Romain la coche quand même, elle compte en plus, comme un bonus.
- On peut aussi cocher `cours` à la main (« rien à noter aujourd'hui ») : `done` vaut alors pour elle. Les trois autres automatiques ne se cochent pas à la main : les toucher ouvre leur saisie.

## 2.3 Le score du jour
`dayScore(date, data)` → `{ done, total, bonusDone, state: 'vide' | 'en-cours' | 'complet', items }`.
- `total` = habitudes du jour, sans les bonus ni celles hors total. Un jour normal avec la liste de départ : **9**.
- `done` = faites, bonus compris. « 10 sur 9 » est possible et s'affiche tel quel ; la barre s'arrête à 100 %.
- Complet : toutes les habitudes du total sont faites. Un bonus ne remplace pas une habitude manquante.
- Pour **aujourd'hui**, une habitude dont le moment n'est pas venu n'est ni faite ni ratée : elle est « à venir » (Au retour à partir de 15 h, Le soir à partir de 17 h). Le total reste le même toute la journée (pas de compteur qui grandit).

## 2.4 Le rythme
`rhythm(data, today, weeks)` : pour chaque jour, `level` 0 à 4 selon `done / total` : 0, puis ≤ 25 %, ≤ 50 %, < 100 %, complet = 4. Trois totaux : **jours actifs** (au moins une coche), **jours complets**, **habitudes faites**. Pas de « série en cours » qui se casse.
Performance : une année de données, moins de 20 ms (index par date, pas de recherche dans une boucle). Mesure-le dans un test.

## 2.5 Les estimations
`estimateScreen(logs, date)` et `estimateNight(logs, date)` : règle exacte de la référence §7 (7 jours, puis 30, au moins 3 vrais relevés). La fenêtre va **avant** la date à remplir. Écran arrondi à 5 min. Nuit : moyenne circulaire du coucher et du lever (réutilise l'axe `NIGHT_AXIS`, qui gère minuit), arrondie à 5 min.
Dans `tracking.ts`, `sleepStats`, `screenStats` et `crossings` **ignorent les estimations** pour les moyennes et les écarts, mais les gardent dans la série avec `estimated: true`.

## 2.6 La liste du jour
Étends `todayList(data, now)` de M29. Ordre et heures :

| Élément | Proposé | Disparaît quand |
|---|---|---|
| Je suis réveillé | `nightStartedAt` posé, ou nuit de ce matin absente, entre 4 h et 14 h | nuit saisie |
| Habitudes du matin | 4 h à 12 h, s'il en reste | toutes faites |
| Goûter | 15 h à 19 h | fait |
| Cours du jour | dès la fin du dernier cours | rempli |
| Devoirs | dès 15 h, s'il y en a | coché |
| Sport | dès 17 h, si une séance de sport est à l'emploi du temps | saisi |
| Écran | dès 20 h ; le lendemain matin, « Écran d'hier » s'il manque | saisi |
| Ressenti | dès 19 h | les deux notes |
| Je vais dormir | dès 21 h | appuyé |
| Hier à compléter | matin, si hier a une quantité vide | rempli, « je ne sais plus », ou refusé |

- Quatre pastilles au plus, la plus urgente d'abord, puis « + 2 ». Jamais de rouge, jamais « en retard ».
- **Un oubli ne remonte pas plus de 2 jours** dans la liste. Au-delà, on le corrige dans l'historique.

---

# 3. LE SOMMEIL EN DEUX APPUIS

- **« Je vais dormir »** (dans la barre du jour le soir, et dans la carte Sommeil) : un appui, sans confirmation. L'écran passe doucement en mode nuit pendant 1,2 s (voile sombre, une lune qui monte, « Bonne nuit. »), puis la carte Sommeil dit « Couché à 23 h 10 » avec « Annuler » et « Modifier l'heure ». Rien ne bloque l'écran, un appui passe l'animation.
- **« Je suis réveillé »** : enregistre la nuit (`bedtime` de `nightStartedAt`, `wakeTime` = maintenant, date = aujourd'hui), affiche « 7 h 50 de sommeil », puis propose **une seule question facultative**, cinq appuis possibles : la qualité (`SLEEP_QUALITY_LABELS`). Elle s'efface seule au bout de 8 s si on n'y touche pas.
- L'heure du réveil se corrige d'un appui : `− 15 min`, `− 5`, `+ 5`. Souvent on ouvre l'app un peu après s'être réveillé : propose l'heure de l'ouverture, et si l'ouverture est après 10 h un jour de cours, affiche d'emblée ces boutons.
- **Cas à traiter, avec test** : appui après minuit ; deux appuis de suite (le second remplace, avec annulation) ; « Je vais dormir » puis retour sur l'app 20 min après (rien ne se passe, la nuit reste ouverte) ; oubli du coucher (au réveil : « À quelle heure tu t'es couché ? », trois propositions tirées des habitudes, champ heure, « Je ne sais plus ») ; oubli du réveil (nuit ouverte depuis plus de 16 h : elle ne s'enregistre pas toute seule, l'app demande l'heure du lever) ; sieste l'après-midi (le bouton du soir n'existe pas avant 19 h) ; changement d'heure ; nuit déjà saisie à la main (elle se corrige, jamais deux) ; bouton appuyé sur le téléphone, réveil sur le PC.
- `SleepDialog` reste pour corriger, gagne « Je ne sais plus », et « estimé » quand la valeur l'est ; enregistrer à la main efface `estimated`.

# 4. ÉCRAN, SPORT, RESSENTI

## 4.1 Écran
Remplace le clavier par des appuis dans `ScreenDialog` : deux gros nombres (heures, minutes) avec `−` et `+` (pas d'1 h et de 5 min, appui long = répétition), et six raccourcis calculés : la moyenne arrondie, puis ± 30 min et ± 1 h, sans doublon ni négatif ; sans passé : 1 h, 1 h 30, 2 h, 2 h 30, 3 h, 4 h. Les champs restent accessibles au clavier. « Je ne sais plus » à gauche. Dessous, en `text-caption` : « Objectif : moins de 3 h ». L'appli la plus utilisée reste, repliée sous « Plus de détails ».

## 4.2 Sport
Feuille « Entraînement » : trois grands boutons **Gym**, **Salle**, **Autre**. **Un appui enregistre** ; le type prévu à l'emploi du temps ce jour-là est mis en avant. Ensuite, dans la même feuille, deux lignes facultatives : durée (30 min, 45 min, 1 h, 1 h 30, 2 h, 2 h 30, autre) et intensité (cinq pastilles : très facile, facile, moyen, dur, très dur). Valeurs proposées : celles du dernier entraînement du même type, montrées en gris, **enregistrées seulement si Romain appuie**. Corriger, ajouter un deuxième entraînement, supprimer (avec Annuler).

## 4.3 Ressenti
Feuille « Comment tu te sens ? » : deux rangées, **Physique** et **Mental**, cinq visages dessinés pour l'app (SVG, trait simple, sans couleur de jugement ; mots : très bas, bas, moyen, bien, très bien). Un appui par rangée, la feuille se ferme 0,6 s après la deuxième note. Modifiable toute la soirée. Aucun commentaire de l'app sur la réponse.

---

# 5. LES ÉCRANS

## 5.1 Aujourd'hui (remplir les emplacements de M29, sans les bouger)
- **Bannière** : « 2 faites sur 9 aujourd'hui » et la barre. Au passage à complet, la barre brille une fois (0,8 s, `opacity`) et la ligne devient « Journée complète. ». Une coche fait avancer le nombre avec `AnimatedNumber`.
- **Habitudes** : les dix cartes, dans l'ordre des moments. Chaque carte (84 px) : à gauche en haut un rond de 24 px (vide, ou plein avec la coche), en bas le nom sur deux lignes au plus, à droite une petite plante de 40 px : **pousse** quand c'est à faire, **fleur ouverte** quand c'est fait. Toute la carte est le bouton (`aria-pressed`).
  - États : à faire ; fait (`bg-primary-soft`, filet `primary/25`) ; à venir (atténuée, mais cochable) ; automatique (petit éclair `Zap` de 12 px et « seule » dans le nom accessible) ; bonus (mot « Bonus » en `text-caption`) ; pas aujourd'hui (texte barré, atténué).
  - Cocher : le rond se remplit et la coche se trace en 0,2 s, la fleur s'ouvre en 0,45 s (`scale` et `rotate` des pétales, depuis le centre). Décocher : retour simple en 0,15 s. Pas de confettis.
  - Appui long ou menu « … » (visible au survol et au focus) : Pas aujourd'hui, Modifier, Voir l'historique.
  - Plus de dix habitudes : la carte garde sa hauteur et montre d'abord celles à faire, puis « Tout voir (12) ».
  - En-tête : « Habitudes », « 2 sur 9 », bouton `+` vers la création.
  - **Première fois** : la carte montre les dix habitudes grisées, un texte « Tes dix habitudes, telles que tu les as choisies. » et un bouton **« Commencer »** qui les crée toutes d'un coup (annulable), `from` = aujourd'hui.
- **Écran** : la valeur, « estimé » si besoin, et une fine barre de 4 px par rapport à l'objectif (`success` dessous, neutre au-delà : pas de rouge).
- **Sport** : « Fait » avec une coche et le type (« Gym · 2 h ») ; sinon « À faire » si une séance est prévue, « Repos » sinon.
- **Sommeil** : durée, moyenne des 7 jours, l'arc de lune ; le soir le bouton « Je vais dormir », le matin « Je suis réveillé ». La moyenne ignore les estimations.
- **Rythme** : la grille réelle, les trois totaux, un sélecteur 12 ou 24 semaines (24 seulement si la largeur suffit). Survol ou focus d'une case : « lundi 11 janvier, 7 sur 9 ». Un appui ouvre ce jour (5.2). Dessin en cascade par colonne, 0,6 s en tout.
- **Barre du jour** : la vraie liste ; un élément qui se termine se coche, reste 0,8 s, puis glisse dehors.

## 5.2 L'onglet Habitudes (`/habitudes`)
1. En-tête : le jour affiché, flèches jour précédent et suivant (jamais au-delà d'aujourd'hui), « Aujourd'hui ».
2. Les habitudes par moment, avec un titre par moment (« Au réveil », « En journée », « Au retour », « Le soir », « Objectifs du jour »). Un moment vide ne s'affiche pas. Bouton « Tout cocher » par moment (annulable), pour le matin surtout.
3. **Rattraper** : sur un jour passé, tout reste modifiable ; quantités vides avec « Je ne sais plus ».
4. **Historique** : la grille du rythme en grand, et par habitude une ligne des 30 derniers jours (points pleins, vides, tirets quand elle ne comptait pas) et « 22 sur 28 ».
5. **Gérer** : ajouter (nom, moment, icône ; jours et bonus sous « Plus d'options »), modifier, changer l'ordre avec des boutons monter et descendre (et glisser si c'est fiable), arrêter (garde l'historique, `until`), reprendre. Supprimer pour de bon : seulement une habitude arrêtée, avec confirmation qui dit combien de jours sont perdus.
6. Objectifs : 3 h et 23 h 30 se changent là, avec la phrase « Les jours passés gardent l'ancien objectif. »

## 5.3 Icônes et plantes
Icônes au choix (lucide, 16) : `BedDouble`, `Apple`, `Sparkles`, `Cookie`, `NotebookPen`, `BookCheck`, `Dumbbell`, `Smartphone`, `Moon`, `Droplets`, `Footprints`, `Book`, `Music`, `Brush`, `Backpack`, `Heart`. Une icône inconnue (sauvegarde plus récente) → `Sparkles`, sans erreur.
Plantes : trois formes de fleurs dessinées pour l'app, attribuées selon l'id (stables), en couleurs de la palette (`primary`, `accent`, `success`). Aucun dessin repris de la photo.

## 5.4 L'onglet Sport (`/sport`), version simple
Remplace « Bientôt » : bouton « Ajouter un entraînement », la liste des 30 derniers jours (date, type, durée, intensité), correction et suppression. En bas : « Le calendrier et la charge arrivent ensuite. » (M32).

## 5.5 Accès au sommeil et à l'écran
Les cartes Écran et Sommeil marchent **même si « Cycle et suivi » est désactivé** : ce réglage ne cache plus que l'onglet `/suivi`. Adapte son texte dans Paramètres (« Affiche l'onglet Cycle et suivi : notes, courbes et croisements »).

---

# 6. DÉTAILS QUI COMPTENT
- **Vitesse** : cocher répond en moins de 100 ms ; l'envoi en ligne garde son délai de 3 s, donc dix coches partent ensemble.
- **Annuler** : chaque coche est annulable par un second appui, sans message. Un message avec « Annuler » seulement pour les gestes de groupe, les suppressions et « Je suis réveillé ».
- Le jour change à 4 h **pendant que l'app est ouverte** : la page se met à jour seule.
- Deux onglets ouverts : la coche de l'un se voit dans l'autre (déjà géré par `storage`, vérifie).
- Lecteur d'écran : « Faire mon lit, habitude, cochée », et une annonce discrète « 3 sur 9 » (`aria-live="polite"`) après une coche.
- Les noms longs (« Un petit goûter sain ») tiennent en deux lignes à 390 px.
- Une habitude renommée garde son passé ; deux habitudes peuvent avoir le même nom (dents du matin, dents du soir) : le moment les distingue dans les noms accessibles.
- Focus cours reste vide de tout cela (test de M29 toujours vert).

# HORS PÉRIMÈTRE
Priorités, « À faire », sac (M31). Calendrier et charge d'entraînement, courbes du ressenti, déplacement de « Cycle et suivi » (M32). Notifications, écriture par Claude, dictée (M33). XP et niveaux.

# DÉMARCHE (un commit par étape)
1. Schémas, migration 16, opérations, import et export, fusion, conflits, connecteur (refus et lecture), exemples ; tests.
2. `habits.ts` : jour de vie, règles, score, rythme, estimations, liste du jour ; tests.
3. Onglet Habitudes et création des dix habitudes.
4. Cartes d'Aujourd'hui : habitudes, bannière, rythme.
5. Sommeil en deux appuis, écran, sport, ressenti ; onglet Sport simple.
6. Rattrapage et « Je ne sais plus ».
7. Relecture, documentation, version 4.1.0.

**Point d'essai** : après l'étape 5, montre à Romain une journée complète en captures (matin, retour, soir).

# CRITÈRES D'ACCEPTATION
1. Les dix habitudes de la référence §6, avec les bons moments, se créent en un appui.
2. Le score est sur neuf ; l'entraînement ajoute et ne retire jamais ; « 10 sur 9 » s'affiche sans casser la barre.
3. Écran, entraînement, coucher et cours du jour se cochent seuls selon le tableau 2.2, chaque ligne testée, bornes comprises (180 min, 23 h 30, 0 h 05).
4. Une valeur estimée porte « estimé » partout, ne coche rien et n'entre dans aucune moyenne (test sur `sleepStats`, `screenStats`, `crossings`, l'estimation suivante).
5. Le matin complet (réveil, trois habitudes) : **5 appuis au plus**. Le soir complet : **12 appuis au plus**, sans clavier. Compte-les et écris-les dans le compte rendu.
6. « Je vais dormir » puis « Je suis réveillé » donne une nuit juste, tous les cas du §3 testés.
7. Deux appareils hors ligne une journée : aucune perte, aucun conflit pour des coches.
8. Changer un objectif ne change aucun jour passé.
9. Sauvegarde 15 importée : rien ne change ; sauvegarde figée verte.
10. Aucune donnée privée (sommeil, écran, sport, ressenti) dans une sortie de Claude, du contexte copié ou de la recherche (test).
11. La disposition d'Aujourd'hui n'a pas bougé depuis M29 (captures superposées).
12. Aucun reproche, aucun rouge sur Aujourd'hui.

# CONTRÔLES
- **Tests** : tout le §2 ; migration ; fusion (table 1.7) ; import ; connecteur sur PGlite ; composants (cocher, décocher, long appui, clavier) ; simulation de 60 jours avec oublis.
- **Captures** : 390 × 844 et 1280 × 800 ; matin 7 h, retour 17 h, soir 22 h ; première fois, à moitié, complet, 10 sur 9 ; onglet Habitudes ; feuilles Écran, Entraînement, Ressenti ; cinq palettes de M29 ; mouvement réduit.
- **À la main** : passage de 4 h et de minuit (horloge simulée), changement d'heure de mars, 14 habitudes, zéro habitude, hors ligne.

# LIVRAISON
Référence §14 en entier : **le schéma change, donc la clé Supabase se vérifie avant le merge et le connecteur se redéploie juste après** (dev, production, contrôle 401, `get_context` répond avec le schéma 16). Puis tous les appareils rechargés. À essayer sur l'iPhone : une vraie soirée et un vrai matin.

# DOCUMENTATION
Conception §3.2, §5.1 à §5.4, §6.6 (règles des habitudes), §12, §13, §16 ; résumé ; `CLAUDE.md` (numéro de schéma, règle « une habitude automatique se calcule, ne s'écrit jamais ») ; guide court pour Romain `docs/prompts-et-consignes/<numéro suivant>-ma-journee.md` ; README ; consigne du Projet si la lecture des habitudes y est utile.

# COMPTE RENDU
Ce que Romain fait le matin, au retour, le soir (nombre d'appuis) ; ce qui n'est pas vérifié ; choix par défaut appliqués (V4-3, V4-4, V4-7, jours sans devoirs, jour qui finit à 4 h) ; lint, tests, build ; demande une sauvegarde ; prochaine étape : `Mission M31 V4.2 : fais la mission 31 du dépôt`.
