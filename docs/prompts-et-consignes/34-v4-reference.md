# 34 — Référence commune de la V4 (« dashboard vie »)

> À lire **en entier** par chaque mission M29 à M33, avant son propre prompt. Ce fichier dit ce qui vaut pour toute la V4 :
> le but, les décisions de Romain, les écrans, les mots, les tailles, les couleurs, les animations, les données et les questions ouvertes.
> Écrit le 2026-12-31 à partir des choix de Romain et du code de la version 3.2.0 (`d612957`).
> Ordre de priorité en cas de contradiction : ce que Romain dit dans la session > le prompt de la mission > ce fichier > `docs/conception.md`.

---

## 1. But

**Un tableau de bord pour toute la vie, qui ne prend presque pas de temps** : environ 1 minute au réveil, 1 minute au retour des cours, 1 minute le soir après l'entraînement.

Quatre règles tranchent tous les cas non prévus :
1. **Un appui plutôt que du texte.** Si un écran demande de taper au clavier pour un geste de tous les jours, il est raté.
2. **La réponse habituelle est déjà remplie.** Romain confirme, il ne saisit pas.
3. **Jamais de reproche.** Un jour oublié se remplit après coup ; il n'y a ni série cassée, ni message culpabilisant, ni rouge (sauf le calendrier d'entraînement et les vraies urgences).
4. **Vivant, pas administratif.** Des illustrations et de petits mouvements, pas seulement des cases à cocher.

## 2. Les cinq missions

| Mission | Version | Contenu | Données |
|---|---|---|---|
| **M29** | V4.0 | Le nouveau cadre : menu flottant, tous les onglets, Aujourd'hui dans la disposition de la photo, animation d'ouverture, Focus cours | aucun changement (`SCHEMA_VERSION` 15) |
| **M30** | V4.1 | Ma journée : habitudes, sommeil en deux boutons, écran, sport, ressenti, liste du jour, Rythme | `SCHEMA_VERSION` 16 |
| **M31** | V4.2 | S'organiser : agenda sur la semaine, « À faire », priorités, « + », sac, agenda des cours et de la vie, « Pas cours ce jour-là » | `SCHEMA_VERSION` 17 |
| **M32** | V4.3 | Mon suivi : santé, calendrier d'entraînement, charge, argent | `SCHEMA_VERSION` 18 |
| **M33** | V4.4 | Vivant et connecté : arbre, saisons, Calendrier Apple, notifications, raccourci iPhone, Claude, recherche | `SCHEMA_VERSION` 19 si besoin, tables Supabase |

Chaque mission s'appuie sur la précédente. **Une mission ne commence que si la précédente est dans `main`.** Si le numéro de schéma réel n'est pas celui du tableau, prends le suivant du vrai et corrige ce tableau.

**Plus tard, hors V4.0 à V4.4** (onglets « Bientôt », ne rien construire) : contenu d'Objectifs, Journal, Maison et Soin de soi ; système de XP ; objectifs d'économies ; Voyage.

**Écarté, ne pas proposer à nouveau** : Parcoursup, comptes à rebours, bilan du dimanche, suivi de l'eau, Bibliothèque, Photos, « Health OS », connexion à Rappels et à Notes d'Apple.

## 3. Le menu

Un panneau **flottant, arrondi, sur toute la hauteur**, avec une marge autour (il ne touche pas les bords de la fenêtre).

**Ouvert** : icônes et noms.

| Place | Entrée | Adresse | Icône (lucide) | Construit par |
|---|---|---|---|---|
| haut | Aujourd'hui | `/` | `Home` | M29 (cadre), M30 (contenu) |
| haut | Agenda | `/agenda` | `CalendarDays` | existant, refait par M31 |
| groupe **Cours** | Tableau de bord | `/cours` | `LayoutDashboard` | M29 |
| | Agenda des cours | `/cours/agenda` | `CalendarClock` | M29 (filtre), M31 |
| | Planning | `/planning` | celle d'aujourd'hui | existant |
| | Échéances | `/echeances` | celle d'aujourd'hui | existant |
| | Matières | `/matieres` | celle d'aujourd'hui | existant |
| groupe **Corps et santé** | Sport | `/sport` | `Dumbbell` | M30 (saisie), M32 |
| | Santé | `/sante` | `HeartPulse` | M32 |
| | Soin de soi | `/soin-de-soi` | `Flower2` | plus tard |
| groupe **Ma vie** | Habitudes | `/habitudes` | `Sprout` | M30 |
| | Objectifs | `/objectifs` | `Target` | plus tard |
| | Journal | `/journal` | `NotebookPen` | plus tard |
| | Argent | `/argent` | `Wallet` | M32 |
| | Maison | `/maison` | `House` | plus tard |
| tout en bas | Paramètres | `/parametres` | `Settings` | existant |

Icônes des groupes : Cours `GraduationCap`, Corps et santé `Activity`, Ma vie `Sparkles`. Si une icône n'existe pas dans la version installée de lucide-react, prends la plus proche et note-le ; pas de nouvelle dépendance.

**Fermé** : icônes seules, sans aucun texte, exactement dans cet ordre : flèche pour rouvrir (`ChevronsRight`), Aujourd'hui, Agenda, Cours, **un grand vide**, puis Paramètres seul tout en bas. C'est la capture envoyée par Romain : ne rien ajouter dans le vide. Les groupes Corps et santé et Ma vie ne se voient qu'une fois le menu ouvert.

**Téléphone** : la barre du bas reste (proposé), avec cinq entrées : **Aujourd'hui, Agenda, Cours, Habitudes, Plus**. « Plus » montre tout le menu, avec ses groupes.

## 4. Aujourd'hui

La disposition vient d'une photo choisie par Romain (un tableau de bord « Overview »). **Mêmes widgets, mêmes places, mêmes tailles, même ordre. Ne rien déplacer, ne rien ajouter, même si ça paraît mieux.** Un premier dessin qui changeait l'ordre et ajoutait un bloc Cours a été refusé.

```
┌──────────────────────────────────────────────────────────────┐
│ BANNIÈRE  jeudi 14 janvier                                   │
│           Bonsoir, Romain.                                   │
│           2 faites sur 5 aujourd'hui   ▓▓▓▓░░░░░░ 40 %       │
├──────────────────────────────────────────────────────────────┤
│ ❀ À remplir aujourd'hui  · Sommeil · Écran      [Focus cours →]│
├───────────────────────────────────┬────────────┬─────────────┤
│ HABITUDES   2 sur 9            +  │ ÉCRAN 2 h 40│  SOMMEIL    │
│ [lit ✓][petit-déj ✓][dents][...]  ├────────────┤   7 h 50     │
│ [...]  [...]  [...]  [...]  [...] │ SPORT Fait ✓│  moyenne…   │
├───────────────────┬───────────────┴────┬───────┴─────────────┤
│ MON ARBRE         │ MON RYTHME         │ LES PIÈCES DE TA VIE│
│ (illustration)    │ ▪▪▪▪▪▪▪▪▪▪▪▪       │ [Soin] [Corps]      │
│                   │ actifs·complets·tot│ [Maison]            │
└───────────────────┴────────────────────┴─────────────────────┘
```

- **Ligne 1** : bannière pleine largeur, couleur de la palette, **pas de photo**.
- **Ligne 2** : barre fine. À gauche la liste du jour à remplir ; à droite le bouton « Focus cours ».
- **Ligne 3** : `3fr / 1fr / 1fr`. Au milieu, Écran et Sport sont **deux petites cartes l'une sur l'autre**, qui font ensemble la hauteur de la carte Sommeil. Chacune montre **une seule valeur** ; le détail et la saisie sont à un appui.
- **Ligne 4** : trois cartes égales. L'arbre est une place réservée (le système de XP viendra plus tard).
- **Aucun bloc Cours** ici. Révisions, devoirs, échéances, flashcards et « Je bosse » s'ouvrent par « Focus cours ».

**Sous 1280 px** la ligne 3 peut passer à `2fr / 1fr / 1fr` ; **sous 1024 px**, Habitudes prend toute la largeur, puis [Écran et Sport empilés | Sommeil] côte à côte, puis les trois cartes du bas sur deux colonnes ou une ; **sous 640 px**, une colonne, dans le même ordre, sauf Écran/Sport et Sommeil qui restent côte à côte sur deux colonnes.

**Animation d'ouverture** : la salutation en plein écran, puis elle rétrécit et devient la bannière. **3 s en tout** : 1,75 s tenue, 1,25 s de rétrécissement. Un appui la passe. Seulement à l'ouverture de l'app.

### 4 bis. Écarts retenus en M29 (V4.0)

- **Menu** : les entrées du premier niveau ont un pas de 48 px ouvert comme fermé (dessin de 40 px), pour qu'aucune icône commune ne bouge. De 768 à 1023 px, le menu posé par-dessus le contenu part toujours fermé et cet état n'est pas enregistré. Un groupe déplié par la page ouverte le reste jusqu'au rechargement ou jusqu'à ce qu'on le replie.
- **Icônes** : Agenda des cours et Échéances ont la même (`CalendarClock`) ; `Home` et `House` sont le même dessin (Aujourd'hui et Maison).
- **« À remplir »** : sous 1024 px, toute la ligne ouvre la première chose qui reste, sans pastilles.
- **Sommeil et Écran** montrent « Bientôt » tant que « Cycle et suivi » est coupé (M30 lève cette condition).
- **Mon rythme** : cases d'environ 10 px entre 1024 et 1280 px menu ouvert (12 prévus). **Pièces de ta vie** : une colonne quand la carte est étroite.
- **Téléphone** : la rangée de pastilles des cours montre aussi « Cycle et suivi » quand il est activé. Un prénom très long se coupe avec « … » après deux lignes.

## 5. Focus cours

La partie cours, telle qu'elle était en V3.2 : l'ancien Aujourd'hui y vit sans changement. **Aucune notification, aucun rappel de vie, aucune particule** dans toute cette zone. Sont dans la zone cours : `/cours`, `/cours/agenda`, `/planning`, `/echeances`, `/matieres` et leurs sous-pages, `/fiches/*`, `/chapitres/*`, `/copies/*`, `/cartes`. Une fonction pure `isCourseArea(pathname)` le dit, testée, dans `src/app/navigation.ts`, et tout le monde l'utilise.

Les messages liés aux cours eux-mêmes (devoirs en retard affichés dans la carte Devoirs, minuteur) restent : ce sont des contenus, pas des rappels.

## 6. Les habitudes

| Moment | Habitude | Id | Se coche |
|---|---|---|---|
| Au réveil | Faire mon lit | `habitude-lit` | à la main |
| Au réveil | Petit-déjeuner sain | `habitude-petit-dejeuner` | à la main |
| Au réveil | Me brosser les dents | `habitude-dents-matin` | à la main |
| Au retour | Un petit goûter sain | `habitude-gouter` | à la main |
| Le soir | Remplir les cours du jour | `habitude-cours-du-jour` | **seule**, quand c'est rempli |
| Le soir | Devoirs | `habitude-devoirs` | à la main |
| Le soir | Entraînement | `habitude-entrainement` | **seule**, depuis la carte Sport ; **bonus** |
| Le soir | Me brosser les dents | `habitude-dents-soir` | à la main |
| Objectif du jour | Moins de 3 h d'écran | `habitude-ecran` | **seule**, depuis le temps saisi |
| Objectif du jour | Au lit avant 23 h 30 | `habitude-coucher` | **seule**, depuis « Je vais dormir » |

En journée (lycée) : aucune.
- **Bonus** : l'entraînement s'ajoute au score quand il est fait et n'est **jamais compté comme raté**. Le score du jour est donc **sur neuf**, et peut afficher « 10 sur 9 ».
- Un temps d'écran **estimé** ne coche rien (proposé).
- Un jour **sans devoirs** ne compte pas « Devoirs » comme raté (proposé). Même logique pour « Cours du jour » un jour sans cours.
- Ne pas ajouter d'habitudes de ton propre chef (sac, téléphone loin… ont été proposées et non retenues). Romain peut en ajouter lui-même.

## 7. Saisir, oublier, estimer

- **Jour oublié** : l'app propose de le remplir, sans insister.
- **« Je ne sais plus »** : seulement pour les **quantités** (temps d'écran, sommeil). Met la moyenne des 7 derniers jours ; s'il y a moins de 3 vrais relevés, la moyenne des 30 derniers jours ; s'il y en a encore moins de 3, le bouton n'est pas proposé.
- Une valeur estimée est marquée **« estimé »** partout où elle s'affiche et **ne compte jamais** dans une moyenne, ni dans l'estimation suivante, ni dans un croisement.
- Habitudes et argent restent vides quand on ne sait pas : jamais d'estimation.
- **Ressenti** : physique et mental, une fois, le soir, de 1 à 5 (échelle proposée), un appui chacun.

## 8. Agenda, priorités, tâches

- **Un seul écran qui s'ouvre sur la semaine**, avec un petit bouton pour passer en jour ou en mois. Pas trois vues empilées.
- Semaine et mois : grand calendrier pleine largeur ; dessous, à gauche « À faire aujourd'hui », à droite « Les prochains jours ». Jour : calendrier plus étroit, les deux listes passent à sa droite.
- **Agenda de la vie** : un seul bloc « Cours 8 h – 18 h », rendez-vous, entraînement, sorties, tâches. **Agenda des cours** : chaque cours et les devoirs. **Mêmes données**.
- **« Pas cours ce jour-là »** vide la journée de ses cours dans les deux agendas, s'annule, et ne touche ni l'emploi du temps ni les devoirs.

| Priorité | Valeur | Signe | Couleur |
|---|---|---|---|
| Très important | 3 | `!!` | `danger` |
| Important | 2 | `!` | `warning` |
| Normal | 1 | aucun | neutre |

La priorité est **proposée par l'app et corrigée d'un appui**. Toujours une couleur **et** un signe.

## 9. Sport, santé, argent

- **Calendrier d'entraînement**, une case par jour : **vert ✓** entraînement fait ; **vert-bleu ✓✓** toute la gym prévue est faite ; **rouge ✕** prévu et pas fait ; **blanc** pas un jour d'entraînement. Chaque couleur a son signe. Le rouge « raté » n'existe **que là**.
- « Gym » veut dire gymnastique ; « Salle » veut dire salle de sport. Ce sont deux types différents.
- Les jours d'entraînement de Romain sont **des réglages de l'app**, saisis par Romain. **Ne jamais les écrire dans le dépôt** (ils sont dans le plan privé, hors dépôt).
- **Charge** : une barre par semaine, durée × intensité.
- **Argent** : saisie une fois par semaine le week-end (ou une fois par mois) ; courbe de l'argent disponible ; limite de dépenses **par mois**.
- L'app n'enregistre que ce que Romain saisit. **Aucune connexion bancaire, aucun conseil financier ni médical**, aucune « norme » (pas d'IMC, pas de poids idéal, pas de couleur de jugement sur le poids).

## 10. Le mouvement et l'ambiance

- `motionTokens` et composants de `src/ui` d'abord (`Stagger`, `AnimatedNumber`, `AnimatedBars`, `AnimatedRing`, `Pop`). Seulement `transform`, `opacity`, `clip-path`, `stroke-dashoffset`. Jamais `width`, `height`, `top` ou `box-shadow` animés.
- **Mouvement réduit** : état final directement, aucune boucle, aucune particule.
- Une animation d'entrée joue **à l'arrivée sur la page**, pas à chaque changement de données. Un geste (cocher) a sa petite réponse, 0,15 à 0,35 s.
- **Illustrations originales** dessinées en SVG pour l'app, peintes avec les couleurs de la palette (modèle : `src/ui/illustrations.tsx`). Ne copier aucun dessin de la photo. Pas d'image téléchargée.
- Au survol, seules les couleurs changent (règle V3.1.1). Aucun soulèvement, aucune lueur.

## 11. Dimensions et style communs

| Élément | Valeur |
|---|---|
| Espace entre cartes | 16 px (téléphone 12 px) |
| Marge intérieure d'une carte | 20 px (téléphone 16 px) |
| Rayon des cartes | `rounded-card` (1,25 rem) ; bannière 1,75 rem ; menu 1,5 rem |
| Cible tactile | 44 px au moins, même si le dessin est plus petit (zone agrandie) |
| Champs sur téléphone | texte de 16 px au moins (sinon Safari zoome) |
| Titre de carte | `text-heading text-brand`, icône 18 à 20 px `text-primary` |
| Grande valeur d'une carte | `text-title`, chiffres tabulaires (`tabular-nums`) |
| Légende | `text-caption text-muted` |
| Texte tronqué | sur une ligne avec « … » et le texte entier dans `title` et le nom accessible |

- **Aucune couleur en dur** : tokens uniquement. Un nouveau token se définit dans **les 24 palettes** et se teste dans `tokens.test.ts` (contraste 4,5:1 pour le texte, 3:1 pour un signe ou un trait).
- **Aucun sens porté par la seule couleur** : toujours un mot, un signe ou une forme en plus.
- Aucun défilement horizontal de la page à 390 px, ni à 320 px.
- Pas de saut de mise en page : une carte garde sa hauteur minimale quand elle passe de vide à remplie.

## 12. Les mots

- Tutoiement, phrases courtes, français simple. Pas de jargon, pas de point d'exclamation en série, pas d'émoji dans l'interface (des icônes).
- Apostrophe courbe `’` dans les textes affichés, comme le reste du code ; espace insécable avant `:` `;` `?` `!` et dans « 7 h 50 », « 40 % ».
- Durées : « 2 h 40 », « 45 min ». Heures : `23:30` dans un champ, « 23 h 30 » dans une phrase. Dates : « jeudi 14 janvier ». Argent : « 12,50 € ».
- Une action faite se dit avec `showToast(texte, « Annuler »)`. Une erreur dit ce qui s'est passé et quoi faire.
- État vide : une phrase qui dit à quoi sert l'écran et **un** bouton.

## 13. Les données (règles absolues)

- Ne **jamais** changer `STORAGE_KEY` (`dashboard-cours:v1`) ni l'adresse de production.
- Changement de forme = nouvelle `SCHEMA_VERSION`, étape `if (fromVersion < N)` dans `migrate`, test. Ne jamais supprimer une ancienne étape. Champ ajouté optionnel ou avec valeur par défaut ; collection ajoutée vide.
- `src/test/fixtures/v1-backup.json` est figé ; `frozenBackup.test.ts` doit rester vert. S'il casse, on corrige le code, jamais la sauvegarde.
- **Liste de contrôle d'une nouvelle collection** (tous les endroits, sans exception) :
  1. `src/lib/schemas.ts` : schéma `z.strictObject`, type exporté.
  2. `src/store/data.ts` : `AppData`, `COLLECTION_KEYS`, `createEmptyData`, et `TRACKING_KEYS` si elle est privée.
  3. `src/store/migrations.ts` : étape et copie avant migration (`backupBeforeMigration` existe déjà).
  4. `src/store/useAppStore.ts` : `pickData` (liste explicite), actions.
  5. `src/store/operations.ts` : opérations pures, cascades de suppression.
  6. `src/features/importer/importFormat.ts` : `importPayloadSchema`, contrôle « un seul par jour », `applyImport`, `checkReferences`, `COLLECTION_LABELS`, `buildExport`.
  7. `src/features/account/merge.ts` : `SET_FIELDS`, `LATEST_FIELDS`, `PAIRED_FIELDS`, `LOCAL_ONLY_FIELDS`, `repairReferences`.
  8. `src/features/account/conflictView.ts` : libellé de la collection, de chaque champ, `SUMMARY_FIELDS`.
  9. `src/features/connector/connectorData.ts` : `ITEM_WORDS`, `READABLE_COLLECTIONS`, refus dans `planWrite`.
  10. `docs/examples` (exemple suivant) et son README, `src/test/fixtures`, tests de compte et de connecteur qui énumèrent les collections.
- Entrée unique par jour : identifiant déterministe (`habitudes-2027-01-14`), pour que deux appareils créent **le même** élément.
- Dates locales `YYYY-MM-DD`, heures `HH:mm`, jamais de `Date` en UTC dans les données.
- Un geste de tous les jours s'annule (`update`, historique) ; un calcul automatique ne doit pas remplir l'historique (`amend`).
- Stockage de l'iPhone limité (environ 2,5 millions de caractères pour tout le document) : pas de texte répété, pas d'images dans les données.

**Confidentialité** : fermés à Claude (lecture et écriture refusées, par `TRACKING_KEYS`) : notes, sommeil, temps d'écran, **ressenti, entraînements, santé, médicaments, argent**. Ces données sortent aussi du contexte copié (`chatContext`), du rapport d'activité et de la recherche générale. Ouverts en lecture : habitudes et tâches.

**Dépôt public ou partagé** : aucun secret, aucune clé, aucune donnée personnelle (jours d'entraînement, poids, montants, prénoms d'autres personnes) dans le code, les tests, les exemples, les captures ou la documentation. Les exemples utilisent des valeurs inventées.

## 14. Livraison (commune aux cinq missions)

1. Branche, un commit par étape, tests verts à chaque commit. Messages en anglais, à l'impératif, fin de message : la ligne `Co-Authored-By` donnée par la session.
2. `npm run lint`, `npm run test`, `npm run build`. Sur le PC, si les sessions voisines perturbent : `npx eslint . --ignore-pattern ".claude/**"` et `npx vitest run --exclude ".claude/**"`. Node : `$env:Path = "C:\Program Files\nodejs;" + $env:Path`.
3. Captures et relecture (section CONTRÔLES du prompt).
4. **Ne pousse que si Romain le demande** sur le PC ; en session cloud, la branche et la PR sont permises. **Ne merge jamais de toi-même** une mission V4.
5. Romain essaie l'aperçu Vercel. Son stockage est **vide** : Romain y restaure une sauvegarde s'il veut ses données.
6. Si le schéma change, **avant de proposer le merge**, vérifie avec Romain qu'une clé Supabase valable est prête pour redéployer le connecteur (l'ancienne expire début janvier 2027). Romain crée la clé et la met dans sa variable d'environnement `SUPABASE_ACCESS_TOKEN` : **jamais dans le chat ni dans le dépôt**. Sans clé, ne merge pas : le connecteur refuserait d'écrire.
7. Romain exporte une sauvegarde depuis la production (Paramètres → Exporter).
8. Merge, puis **tout de suite** `node scripts/deploy-connector.mjs <ref>` sur dev puis production ; contrôle : sans jeton, la fonction répond 401.
9. Romain recharge l'app sur **tous** ses appareils avant d'y saisir quelque chose.
10. Si la consigne du Projet Claude a changé, Romain la recolle.

Jamais de donnée de test sur la production. Jamais d'écriture avec le connecteur « Dashboard - Cours » pour essayer : ce sont les vraies données.

## 15. Questions ouvertes et choix par défaut

Applique le choix par défaut **sans attendre**, et rappelle-le dans le compte rendu pour que Romain puisse dire non.

| # | Question | Par défaut | Mission |
|---|---|---|---|
| V4-1 | Un jour de salle « souvent » mais sauté : blanc ou rouge ? | **blanc** (séance facultative) | M32 |
| V4-2 | Calendrier d'entraînement dans Santé ou dans Sport ? | **Sport** ; Santé montre la charge en petit | M32 |
| V4-3 | Santé, sport, ressenti et argent fermés à Claude ? | **oui** | M30, M32 |
| V4-4 | Échelle du ressenti | **1 à 5** | M30 |
| V4-5 | Barre du bas du téléphone | **reste** : Aujourd'hui, Agenda, Cours, Habitudes, Plus | M29 |
| V4-6 | Où vont « Cycle et suivi », les notes, le sommeil ? | notes dans **Cours** ; sommeil et écran dans **Santé** ; déplacement en M32, `/suivi` reste d'ici là | M29, M32 |
| V4-7 | Temps d'écran estimé et habitude « Écran » | ne coche rien | M30 |
| V4-8 | Cacher ou déplacer des widgets ? | **non** (Romain veut la disposition fixe) | — |
| V4-9 | « Toute la gym faite » : un jour ou une semaine ? | **le jour** où la séance de gym prévue est faite | M32 |
| V4-10 | « Voyage » dans les pièces de ta vie ? | **non** pour l'instant, trois pièces | M29 |
| V4-11 | Claude lit-il les événements venus du Calendrier Apple ? | **non** (ils peuvent parler de santé ou d'autres personnes) | M33 |
