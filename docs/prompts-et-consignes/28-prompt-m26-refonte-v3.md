# 28 — Prompt de la mission P2-M26 (V3.0, refonte graphique avancée)

> Archive : le prompt tel que Claude Code l'a reçu le 2026-12-02 (session `Mission M26 V3.0`). Les images des maquettes citées n'étaient pas jointes au message reçu par la session : Claude a travaillé à partir de leurs descriptions écrites ci-dessous.

---

Mission M26 V3.0

Premier geste : applique ce titre à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M26 V3.0 » et continue sans attendre.

# RÉGLAGE DE LA SESSION
- Modèle : Sonnet 5.5. Effort : élevé (§12.1 : design et contrastes dans chaque palette). Si le rendu déçoit Romain, il relancera en Opus 5.5 effort moyen.
- Où : PC si possible (Romain regarde le résultat dans le navigateur), sinon cloud avec Playwright dans Chromium. Dans les deux cas, fais toi-même des captures de vérification (390 × 844 « iPhone 13 » et 1280 × 800, voir « CONTRÔLES »).
- **Autonomie** : le cadrage est fait (décisions ci-dessous). Plan en une ligne, puis enchaîne sans attendre d'« ok ». Une seule question courte, avec ta recommandation, seulement si tu es vraiment bloqué.
- **Pas de merge** : contrairement à M24 et M25, tu ne merges pas. Romain juge l'aperçu Vercel, puis demande des retouches dans des sessions suivantes (V3.0.1, V3.0.2…).
- Romain n'est pas développeur et dicte à la voix : explique simplement, sans jargon.
- **Il reste peu de limite d'abonnement à Romain cette semaine, mais l'après-midi est large** : ne te bride pas, fais la version complète. Évite seulement les boucles inutiles (relire dix fois les mêmes fichiers, captures en double).

# VERSIONS (décision de Romain, 2026-12-02)
- **V3.0** = la refonte graphique avancée. Cette mission livre la **3.0.0** (package.json, `appVersion`, §12, §13, conception-resume).
- Chaque retouche graphique ensuite = **3.0.1, 3.0.2…** (sessions « Mission M26 V3.0.1 », etc.).
- **V3.1** sera pour plus tard et ne contiendra que des fonctions techniques, pas du graphique.
- La V2.7 (P2-M10 « Cycle et suivi ») est menée **en parallèle** dans une autre session, sur une autre branche. Voir « PARALLÈLE AVEC M10 ».

# CONTEXTE
- `main` contient la V2.6 (version 2.6.1, P2-M25 mergée, PR n° 21). Le thème actuel : deux palettes (`lightColors`, `darkColors`) dans `src/ui/tokens.ts`, variables CSS `--c-<nom>` générées par `tailwind.config.ts`, choix manuel clair / sombre (`ThemeToggle`, `SettingsPage`), clé `dashboard-cours:theme` (`'light' | 'dark'`, hors du store et des exports), script anti-flash généré depuis `src/lib/themeConfig.ts` par `vite.config.ts`, `subjectDisplay(hex, theme)` dans `src/lib/color.ts`. Identité actuelle : dégradé bleu → violet → rouge.
- **Romain a fait des maquettes avec ChatGPT** (images jointes à ce message, voir « MAQUETTES »). Ce sont des **références visuelles**, pas des spécifications d'écran.
- Les données de Romain ne bougent pas : **rien à ressaisir** (§5.5). Cette mission ne touche ni au store, ni aux schémas, ni à `persist`.

# À LIRE (dans cet ordre)
1. CLAUDE.md, puis docs/conception-resume.md.
2. docs/conception.md : §5.5, §9 (tout : §9.1 tokens, §9.2 composants, §9.3 couleurs fonctionnelles, §9.4 mouvement, §9.5 accessibilité, §9.6 coque), §10.3, §12 (P2-M26), §12.1, §13.
3. Code : `src/ui/tokens.ts`, `src/ui/tokens.test.ts`, `tailwind.config.ts`, `src/index.css`, `src/lib/theme.ts`, `src/lib/themeConfig.ts`, leurs tests, `src/lib/color.ts` et `color.test.ts`, `vite.config.ts` (partie `themeBoot` et manifeste), `src/ui/ThemeToggle.tsx` et le store de thème (`useTheme`), `src/app/Layout.tsx`, `src/features/settings/SettingsPage.tsx`, `src/ui/PageHeader.tsx`, `src/ui/FullScreenReader.tsx`, `src/ui/Card.tsx`, `src/ui/Button.tsx`, `src/ui/ProgressBar.tsx`, `AnimatedRing.tsx`, `AnimatedBars.tsx`.
4. Pour « couleur de matière partout », les écrans qui affichent des matières ou des échéances : `src/features/deadlines/DeadlineCard.tsx`, `src/features/revisions/RevisionRow.tsx`, `src/features/planner/PlanningPage.tsx`, `src/features/schedule/WeekGrid.tsx`, `src/features/subjects/SubjectsPage.tsx` et `SubjectPage.tsx`, `src/features/study/StudyWeekCard.tsx` et `TimerCard.tsx`, `src/features/fiches/StatusChart.tsx`, `src/features/agenda/*` (`DayRows`, `EntryChip`, `HomeworkCard`, `layerStyles`), `src/app/pages/HomePage.tsx`. Fais un `grep` de `subjectDisplay` et de `subject.color` pour ne rien oublier.

# MAQUETTES (images jointes, par ordre d'envoi)
1. **Planche de palettes A** (ChatGPT), 6 thèmes : « Bleu nuit + cyan », « Crème + vert sauge », « Violet → rose → orange », « Bleu glacier → blanc », « Noir + accent néon », « Vert émeraude → bleu profond ». Mini-tableau : onglets à gauche, carte « Prochain DS », chronomètre, barres « Temps révisé », cartes de matières avec jauge.
2. **Planche de palettes B** (ChatGPT, même demande), 6 thèmes : « Bleu nuit », « Crème & sauge », « Aurore », « Bleu glacier », « Neon », « Emeraude ». Plus riche : deux cartes DS avec petite illustration, liste de fiches, icônes de matière (calculatrice, atome, livre, feuille), jauge de matière.
3. **Style « verre »** (liquid glass façon iOS) : deux tableaux côte à côte, fond bleu glacier clair à gauche, fond nuit violet-bleu à droite, panneaux en verre dépoli, reflets, bordures claires fines, onglet actif plein, pastille « J-3 » rouge, anneau de chronomètre en dégradé, barres en dégradé, matières avec barre de couleur propre.
4. **Planche de composants en 3 colonnes** : « Premium sombre », « Papier clair » (crème, texture papier, bleu encre), « Aurore » (verre sur dégradé). Montre : bouton « Retour » (3 états), onglets latéraux, pastilles de statut, sélecteur 0 à 4, carte matière, carte « DS de Maths », chronomètre avec lecture / pause / stop.
5. **Planche de composants en verre** (bouton Retour en 3 états, onglets, boutons, pastilles, sélecteur de niveau, cartes, chronomètre, interrupteur, recherche, barre de progression).

Si l'ordre des images est mélangé, reconnais-les à leurs titres ci-dessus.

**Ce que Romain a dit des maquettes** (précisé une seconde fois, le 2026-12-02)
- Il **aime vraiment les 6 thèmes** des images 1 et 2 (« magnifique »). Il n'en écarte aucun : tous sont à faire.
- Il aime **le vert sur beige** (« Crème + vert sauge » / « Crème & sauge », case du haut au milieu des images 1 et 2) **et le bleu sur beige** (colonne « Papier clair » de l'image 4, au **format vertical de téléphone**). Ce sont **deux palettes séparées** : `creme-sauge` et `papier-clair`. Le mélange des deux (`papier-sauge`) n'est qu'un bonus.
- Il aime aussi beaucoup le thème **néon** : **ne l'oublie pas**. Il aime **les deux néons** des images 1 (« Noir + accent néon », accent **violet**) et 2 (« Neon », accent **magenta** avec touches **cyan**) et dit qu'ils « lui conviennent » : inspire-toi **des deux**, sans t'en éloigner. Palette `neon`, à rendre en style `standard` **et** en style `verre` (le verre dépoli de l'image 3).
- Romain dicte à la voix : dans ses messages, « vert » peut vouloir dire « verre » (le style de l'image 3).
- L'**image 3 (verre)** est pour lui **l'une des meilleures** et « exactement ce qu'il voulait » : c'est la **référence du style Verre**.
- L'**image 5** le laisse **réservé** : **ne la reproduis pas**. Tu peux t'inspirer de composants isolés (ex. le bouton Retour, les états du bouton principal) seulement si tu en as besoin, pas de la planche.
- Il veut aussi **plusieurs couleurs de verre** (glace givrée bleue, glace teintée rose-violet façon aurore, verre fumé sombre).
- Le rendu en **colonne verticale** de l'image 4 (pile de cartes, onglets, chronomètre en bas) lui plaît : pense **téléphone d'abord** pour `papier-clair` et pour le style Papier.

**Ce qu'il ne faut PAS recopier des maquettes** (inventé par ChatGPT) : les noms « RéviLyce » et « Mon Cours », le logo, la « série de 12 jours », la cloche de notifications, la barre de recherche globale, l'avatar, le bouton « Déconnexion » au pied de la navigation (garde ce qui existe), les pourcentages et niveaux inventés, les libellés de navigation (« Statistiques », « Examens »…). **Garde la navigation, les routes et les libellés actuels.** Aucune nouvelle fonctionnalité : c'est une refonte visuelle.

# OBJECTIF (ligne P2-M26 de §12, précisée par Romain)
Romain choisit à la main, dans Paramètres, **une palette** (couleurs) et **un style** (traitement des surfaces). Chaque matière est reconnaissable d'un coup d'œil partout. Le réglage reste hors du store.

## 1. Deux réglages : palette et style
**Palette** (clé existante `dashboard-cours:theme`, qui contient l'identifiant de la palette) :

| id | Nom affiché | Schéma | Direction |
|---|---|---|---|
| `dark` | Indigo | sombre | **actuelle, inchangée au pixel près**, reste le défaut |
| `light` | Indigo clair | clair | **actuelle, inchangée** |
| `bleu-nuit` | Bleu nuit | sombre | bleu nuit profond, accent cyan (images 1 et 2) |
| `creme-sauge` | Crème & sauge | clair | crème chaud, sauge, vert foncé pour les titres (images 1 et 2) |
| `aurore` | Aurore | sombre | violet profond → rose → orange (la version pastel de l'image 2 est un bonus facultatif) |
| `bleu-glacier` | Bleu glacier | clair | bleu ciel → blanc (images 1, 2 et fond gauche de l'image 3) |
| `neon` | Néon | sombre | noir profond ; accent principal **violet-magenta** (violet de l'image 1, magenta de l'image 2 : anneau, boutons, barres), second accent **cyan** (barres, icônes, comme l'image 2), pastille « DS » et boutons en magenta |
| `emeraude` | Émeraude | sombre | vert émeraude → bleu profond, accent turquoise |
| `papier-clair` | Papier clair | clair | **fidèle à la colonne « Papier clair » de l'image 4** : papier crème, **bleu encre** en couleur d'action (boutons, onglet actif, barres), filets bleu encre, **rouge de correction** pour l'urgence |

**Bonus facultatif**, seulement si tout le reste est fini et propre : `neon-violet` (« Néon violet », sombre), la version **purement violette** du néon de l'image 1, sans magenta ni cyan, à côté de `neon` ; et `papier-sauge` (« Papier & sauge », clair), mélange de `papier-clair` et `creme-sauge` (papier crème, bleu encre pour les actions, sauge en second accent). S'il est fait, il suit les mêmes règles et tests que les autres.

**Priorité des palettes** : `neon`, `creme-sauge`, `papier-clair` et `bleu-glacier` sont celles que Romain aime le plus ; soigne-les en premier.

- Une palette = tokens complets (toutes les clés de `ColorName`), `brandStops` (dégradé de marque : le texte des boutons est testé sur chaque étape), `effects` (dégradés de page et de bandeau, ombres, reflet), couleur de la barre du navigateur (`chromeColors`) et son **schéma** (`light` ou `dark`).
- **Garde le sens des couleurs fonctionnelles** dans chaque palette : statuts de fiche (à revoir / moyen / maîtrisé), urgence J-x, succès, avertissement. Dans `emeraude` et `creme-sauge`, le « succès » vert doit rester distinct de la couleur d'action (étiquettes de texte, formes ou luminosité) : ne code jamais un sens par la seule couleur.
- Le bandeau d'accueil « toujours sombre » (`.theme-dark-island`, `hero`) doit rester cohérent et lisible dans chaque palette (une version sombre de la palette dans les palettes claires).
- Une valeur inconnue ou un stockage indisponible → palette par défaut, sans erreur. Les valeurs `'light'` et `'dark'` déjà stockées chez Romain restent valides et donnent exactement le même rendu qu'avant.

**Style** (nouvelle clé `dashboard-cours:style`, hors du store et des exports, comme le thème ; valeur par défaut `standard`) :
- `standard` : le rendu actuel de la V2 (cartes opaques, reflet léger), pour chaque palette.
- `verre` : voir §3.
- `papier` : voir §4. Proposé **seulement** sur les palettes claires. Une combinaison invalide stockée (ex. `papier` sur une palette sombre) retombe sur `standard` à la lecture (fonction pure, testée), sans erreur.
- Le script anti-flash d'`index.html` pose `data-theme` (id de palette), `data-style`, `color-scheme` et `theme-color` avant le premier affichage. Il reste en ES5 et généré depuis `themeConfig.ts`.

**Mécanique** : `tailwind.config.ts` génère un bloc `[data-theme="<id>"]` par palette (`:root` = Indigo clair, comme aujourd'hui) à partir de `tokens.ts`, qui reste la source unique. `subjectDisplay(hex, palette)` prend l'identifiant de palette et utilise **son** `surface` et **son** schéma. Aucune palette n'est écrite en dur dans un composant. Les couleurs des matières sont des données : jamais modifiées.

## 2. Sélecteur d'apparence
- **Paramètres → Apparence** (remplace le choix « Clair / Sombre ») : grille de **cartes de palette** avec un aperçu (dégradé de marque + surface + texte) et le nom, groupées « Sombres » / « Claires » ; sous la grille, trois choix de style avec une phrase chacun (« Standard », « Verre », « Papier ») ; l'aperçu change **en direct**. Un style indisponible pour la palette choisie est grisé avec une explication courte.
- **Dans la navigation** : le bouton clair / sombre devient un bouton « Apparence » (icône `Palette` de lucide) qui ouvre un petit panneau (`FloatingPanel`) avec les pastilles de palette et les trois styles ; il fonctionne au clavier, au toucher, et sur la barre du bas du téléphone.
- Pendant un changement : fondu court des couleurs (≤ 250 ms, couleurs seulement, supprimé si mouvement réduit).
- Rien dans le store : le choix est par appareil (la synchronisation du thème est une idée pour plus tard : note-la en §14 sans la coder).

## 3. Style « Verre » (référence : image 3)
- Surfaces **translucides** avec `backdrop-filter: blur(...) saturate(...)`, bordure d'un pixel claire et fine, **reflet** en haut, lueur douce, grands rayons. Navigation latérale = un grand panneau de verre ; onglet actif = pilule pleine à la couleur d'action.
- Un **fond de grosses taches de couleur floues** (une seule couche fixe derrière le contenu, quelques dégradés radiaux, statique) défini **par palette** (`glassBackdrop` dans `tokens.ts`), qui donne la couleur du verre : bleu glacier clair (image 3 gauche), nuit violet-bleu (image 3 droite), aurore rose-violet, émeraude, néon, etc. Cela donne **un verre de couleur différent par palette** (glace givrée, verre teinté, verre fumé presque transparent en sombre).
- Teinte du verre : légère teinte de la couleur d'action de la palette sur la surface.
- **Lisibilité d'abord** (le vrai risque) : l'opacité de chaque surface est choisie pour que le texte garde **4,5:1** (3:1 pour les éléments d'interface) **sur le pire fond de la palette** (la tache de couleur la plus proche de la couleur du texte). Écris une fonction pure de composition (`compositeOver`) dans `color.ts`, testée, et teste **chaque palette × verre** avec elle.
- Replis : `@supports not (backdrop-filter: blur(1px))` et `prefers-reduced-transparency: reduce` → surface **opaque** de la palette (même lisibilité). `forced-colors` → contours système.
- **Performance** : un flou par surface visible au plus pour les cartes principales, pas de flou sur les lignes de liste répétées ni sur les éléments qui défilent par dizaines ; animations limitées à `transform` et `opacity` ; fond statique (aucune animation de taches). Mesure à la main sur un téléphone moyen si tu peux, sinon note le risque dans le compte rendu.
- Reprends **les composants de l'image 3** (carte « Prochain DS » avec pastille J-x, anneau de chronomètre en dégradé avec bouton Lancer, barres en dégradé, cartes de matière avec barre de couleur propre), mais **avec les données et les écrans de l'application**.

## 4. Style « Papier » (référence : colonne « Papier clair » de l'image 4, format vertical de téléphone)
- Fond **papier** : crème avec une **texture légère en CSS/SVG en ligne** (bruit `feTurbulence` ou motif, quelques centaines d'octets, aucune image ni ressource distante), cartes en **feuilles** (ombre de papier douce, bord légèrement net), filets fins bleu encre.
- Touches « cahier » : titre ou onglet actif **souligné au surligneur** (jaune translucide), case cochée **tracée au stylo**, rouge de correction pour l'urgence. **Une seule police** (Manrope) : pas de police manuscrite.
- Texte à fort contraste (le papier doit rester le style le plus lisible).

## 5. Composants restylés (dans tous les styles)
Refais l'apparence **sans changer l'interface ni la logique** des composants (`src/ui`) :
- **Bouton « Retour »** (`PageHeader`, `FullScreenReader`) : flèche + « Retour », trois états visibles (normal, survol avec léger soulèvement / lueur, appuyé plus foncé et enfoncé de 0,98) ; zone tactile ≥ 44 px sur téléphone.
- **Onglets latéraux et barre du bas** : icône + libellé, actif plein, inactif discret, par style.
- **Carte « Prochain DS »** / échéances : pastille J-x (règles actuelles de §9.3 : danger ≤ 3 j, avertissement ≤ 7 j), liste de fiches, couleur de la matière.
- **Chronomètre** (`TimerCard`) : anneau en dégradé, boutons lecture / pause / stop ronds. Logique inchangée.
- Pastilles de statut, **sélecteur de niveau 0 à 4** (case choisie bien visible), barres et anneaux de progression, interrupteurs, champs.
- **Icônes de matière** (bonus, à faire seulement si tout le reste est fini et propre) : fonction pure `subjectIcon(name)` dans `src/lib` (lucide, par mots-clés : maths → `Calculator`, physique/chimie → `Atom`, SVT → `Leaf`, histoire/géo → `Landmark`, français/philo → `BookOpen`, anglais/langues → `Languages`, NSI/informatique → `Code`, repli : pastille de la couleur de la matière), testée. Aucune donnée ajoutée.

## 6. Couleur de matière partout
Chaque matière est reconnaissable d'un coup d'œil, via `subjectDisplay` à partir de `Subject.color` (donnée existante, aucune migration) : cartes d'échéances (DS, compositions, évaluations), pastilles J-x, révisions du jour, Planning (DS à venir et fiches), Agenda (devoirs, cours), barres et graphiques de temps révisé, statuts, pages de matière, chronomètre. Critère de réussite : dans la liste des Échéances, on lit la matière **sans lire le texte**. Contraste vérifié dans **chaque** palette (la couleur affichée est ajustée, jamais la donnée).

# PARALLÈLE AVEC M10
Romain mène **P2-M10 « Cycle et suivi »** (notes, moyennes, sommeil) dans une autre session, sur une autre branche. Règles :
- Ne touche **à aucun fichier propre à M10** (nouveaux dossiers, nouvelles pages). Tes fichiers communs : `tokens.ts`, `tailwind.config.ts`, `index.css`, `theme*.ts`, `color.ts`, `src/ui/*`, `Layout.tsx`, `SettingsPage.tsx`.
- Avant d'ouvrir la PR finale : `git fetch`, regarde si `main` a bougé, **rebase ou merge `main`** dans ta branche, résous les conflits **sans jamais écarter le travail de M10** (en cas de doute, garde les deux).
- Si M10 est déjà dans `main` : ses nouveaux écrans doivent utiliser les tokens et fonctionner dans **toutes** les palettes et tous les styles (contrôle à ajouter à ta liste). Si M10 n'est pas encore mergée, écris dans le compte rendu que **ses écrans doivent être relus** dans les palettes après son merge.
- Ne touche pas à la numérotation des guides des autres missions : prends le **prochain numéro libre** de `docs/prompts-et-consignes/` après `git fetch`.

# INTERDITS
- Toucher au store, aux schémas zod, à `persist`, à `migrate`, à `STORAGE_KEY`, à `SCHEMA_VERSION`, au format d'import, à `src/test/fixtures/v1-backup.json`, à `docs/examples`. **Si une idée l'exige, arrête-toi sur ce point et note-le.** `frozenBackup.test.ts` doit rester vert.
- Nouvelle dépendance : aucune (ni bibliothèque de thème, ni de verre, ni d'icônes, ni police supplémentaire). Playwright : seulement s'il est déjà dans ton environnement, en `devDependency` jamais importée par l'app.
- Image matricielle ou ressource distante (textures et fonds en CSS / SVG en ligne). Hors-ligne et mise à jour de la PWA intacts.
- Nouvelle fonctionnalité (série de jours, recherche globale, notifications…), renommage de la navigation, des routes ou des libellés.
- Écrire dans le site de production ou y mettre des données de test. Si tes outils de session montrent le connecteur « Dashboard - Cours », ce sont les **vraies données de Romain** : ne t'en sers pas et n'écris jamais avec. Tes vérifications se font en local avec les fichiers de `docs/examples` ou un jeu fictif **hors dépôt**.
- `git push` sur `main`, merge, déploiement de production.

# DÉMARCHE (un commit par étape ; pousse la branche et ouvre une PR **en brouillon** dès l'étape 3, pour que Romain voie l'aperçu Vercel pendant que tu continues)
1. **Fondations** : modèle de palettes dans `tokens.ts` (palette = tokens + `brandStops` + `effects` + `chromeColors` + schéma + `glassBackdrop`), `theme.ts` / `themeConfig.ts` (palette + style, `resolveLook`, script anti-flash), `tailwind.config.ts` (un bloc par palette), `subjectDisplay(hex, palette)`. Les palettes Indigo et Indigo clair sont reprises **sans changer une valeur** ; tous les tests existants restent verts.
2. **Palettes** : les sept nouvelles (`bleu-nuit`, `creme-sauge`, `aurore`, `bleu-glacier`, `neon`, `emeraude`, `papier-clair`), une par une, avec leurs tests de contraste. Vérifie chaque palette sur Aujourd'hui, Échéances et une fiche avant de passer à la suivante.
3. **Sélecteur** (Paramètres → Apparence + panneau de la navigation) ; pousse et ouvre la PR brouillon.
4. **Style Verre** sur tous les composants de `src/ui`, avec ses replis et ses tests de lisibilité.
5. **Style Papier**.
6. **Composants des maquettes** (§5) et **couleur de matière partout** (§6), puis icônes de matière si le temps le permet.
7. **Finition** : relecture de **tous** les écrans (Aujourd'hui, Agenda jour / semaine / mois, Planning, Échéances, Matières et pages de matière, fiches et lecture plein écran, Importer, Paramètres, connexion, chronomètre) ; documentation ; version **3.0.0**.

# CONTRÔLES (avant de dire « terminé »)
- `npm run lint`, `npm run test`, `npm run build` verts (une ligne de résultat). Taille du JS initial et du CSS **avant / après** (JS initial +10 % au plus).
- Tests : contrastes **de chaque palette** (texte 4,5:1, interface 3:1, texte des boutons sur chaque étape de `brandStops`, badges, matières à contraste minimal), lisibilité du verre sur le pire fond de **chaque** palette, `resolveLook` (combinaisons invalides, valeurs inconnues), lecture / écriture des deux clés (stockage indisponible), script anti-flash (génère le bon `data-theme` et `data-style`), `subjectDisplay` pour chaque palette.
- Captures Playwright : **toutes les combinaisons** (neuf palettes en standard, neuf en verre, quatre claires en papier) sur Aujourd'hui et Échéances, à 1280 × 800 et 390 × 844 ; puis **tous les écrans** pour quatre combinaisons représentatives (Indigo standard, Néon verre, Bleu glacier verre, Papier clair papier). Regarde-les vraiment (texte coupé, contraste, chevauchement, défilement horizontal à 390 px), corrige, recommence. Garde les captures **hors du dépôt**.
- Mouvement réduit, transparence réduite, focus clavier visible, survol réservé aux pointeurs précis, hors-ligne intact.
- `git diff main --stat` ne contient **rien** dans `src/store`, `src/lib/schemas.ts`, la fixture figée ni `docs/examples`.

# DOCUMENTATION
- `docs/conception.md` : §9 (nouvelle sous-section « Palettes et styles (V3) » : tableau des palettes, styles, règles de lisibilité du verre, replis), §10.3, §12 (P2-M26 → statut et PR), §12.1 (titre de session `Mission M26 V3.0`), §13 (décisions du 2026-12-02 : numérotation V3.0 / V3.0.x / V3.1 ; V2.7 menée en parallèle ; palettes et styles choisis ; ce qui n'a pas été copié des maquettes), §14 (idée : synchroniser le thème entre appareils), §16 (journal).
- `docs/conception-resume.md`, `CLAUDE.md` (règle « deux thèmes » → palettes et styles ; clés `dashboard-cours:theme` et `dashboard-cours:style` hors du store), `docs/journal-v3.md` (liste de contrôle des écrans × palettes × styles).
- **Guide pour Romain** (prochain numéro libre, ex. `…-palettes-et-styles.md`) : comment choisir, ce qu'il doit regarder sur l'aperçu Vercel et sur son iPhone, comment demander une retouche (« Mission M26 V3.0.1 »).
- **Archive ce prompt tel que tu l'as reçu** dans `docs/prompts-et-consignes/<prochain numéro libre>-prompt-m26-refonte-v3.md` et ajoute les deux fichiers à l'index du `README.md` de ce dossier.

# COMPTE RENDU (court, en français simple)
Ce qui a été fait ; le résultat de lint / tests / build ; taille du JS et du CSS avant / après ; les combinaisons **non proposées** et pourquoi ; ce que tu n'as pas pu vérifier (téléphone réel, performance du verre) ; les écarts à ce prompt ; ce que Romain doit regarder en premier (cinq points au plus). Pas de pavé.
