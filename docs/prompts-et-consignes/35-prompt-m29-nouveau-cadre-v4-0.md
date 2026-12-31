Mission M29 V4.0

# 35 — Prompt de la mission P2-M29 (V4.0, le nouveau cadre)

> **Mission faite** côté code le 2026-12-31 (version 4.0.0, écarts dans la référence `34` §4 bis). Prompt gardé pour mémoire. Nouvelle session Claude Code, puis : `Mission M29 V4.0 : fais la mission 29 du dépôt`.
> Première des cinq missions de la V4. Elle construit **les murs** : le menu, tous les onglets, la disposition d'Aujourd'hui et l'animation d'ouverture. Les missions suivantes les remplissent.

Premier geste : applique ce titre à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M29 V4.0 » et continue sans attendre.

Vérifie ensuite les préalables :
- `main` contient la V3.2 (`package.json` ≥ 3.2.0, `SCHEMA_VERSION` 15, dossier `src/features/cards`). Sinon, dis-le en une phrase et arrête-toi.
- `src/app/navigation.ts` ne contient pas déjà le menu en groupes. Sinon la mission est faite : dis-le et arrête-toi.

---

# RÉGLAGE DE LA SESSION
- **Modèle** : Opus 5.6. **Effort** : élevé (la coque et la page d'accueil touchent tout le reste).
- **Où** : PC de préférence (il faut regarder le résultat), sinon cloud avec Playwright dans Chromium.
- **Taille** : grosse mission, prévue pour au moins 1 h 30. Va au bout des détails ; une version « à peu près » n'est pas acceptable.
- **Autonomie** : le cadrage est fait. Plan en une ligne, puis enchaîne les étapes. Une seule question courte, avec ta recommandation, seulement si tu es vraiment bloqué.
- **Mise en ligne** : pas de merge de toi-même. Romain juge l'aperçu.
- Romain n'est pas développeur et dicte à la voix : explique avec des mots simples, sans jargon.

# À LIRE, dans cet ordre
1. `CLAUDE.md`, `docs/conception-resume.md`.
2. **[`34-v4-reference.md`](34-v4-reference.md) en entier** : disposition, menu, mots, dimensions, mouvement, questions ouvertes. Tout ce qui y est écrit vaut ici.
3. `docs/conception.md` : §7.4, §9.2, §9.4 à §9.7.
4. Code : `src/app/navigation.ts` et son test, `src/app/Layout.tsx`, `src/app/AppRoutes.tsx`, `src/app/App.tsx`, `src/app/pages/HomePage.tsx` et son test, `src/lib/stats.ts` (`greetingFor`), `src/ui/tokens.ts`, `src/ui/Stagger.tsx`, `src/ui/illustrations.tsx`, `src/ui/DialogFrame.tsx`, `src/ui/Appearance.tsx`, `src/ui/useMediaQuery.ts`, `src/features/study/TimerBar.tsx`, `src/features/search/SearchTriggers.tsx`, `src/features/agenda/AgendaPage.tsx`, `src/features/tracking/tracking.ts` et ses dialogues, `src/features/settings/SettingsPage.tsx`, `src/index.css`, `tailwind.config.ts`.

# OBJECTIF
Quand Romain ouvre l'app : la salutation s'affiche en plein écran, rétrécit, et devient la bannière d'un tableau de bord de **vie**, organisé comme la photo. À gauche, un menu flottant s'ouvre et se ferme et montre **tous** les onglets de la V4. Les cours sont intacts, rangés derrière « Focus cours ».

**Aucun changement de données** : `SCHEMA_VERSION` reste 15, `src/store`, `src/lib/schemas.ts` et `persist` ne bougent pas, le connecteur n'est pas à redéployer.

---

# 1. NAVIGATION (`src/app/navigation.ts`)

## 1.1 Modèle
Remplace la liste plate par une structure pure, testable et pilotée par les données :

```ts
export type NavItem = {
  to: string; label: string; icon: LucideIcon;
  end?: boolean; alsoActiveOn?: string[]; inBottomBar?: boolean;
  /** Tab whose content is not built yet: shows the « Bientôt » screen. */
  soon?: boolean;
};
export type NavGroup = { id: 'cours' | 'corps' | 'vie'; label: string; icon: LucideIcon; items: NavItem[] };
export type NavEntry = { kind: 'item'; item: NavItem } | { kind: 'group'; group: NavGroup };
```

- `topEntries` : Aujourd'hui, Agenda, groupes Cours, Corps et santé, Ma vie. `SETTINGS_ITEM` à part : il est toujours en bas.
- Libellés, adresses et icônes : tableau du §3 de la référence.
- `navFor({ cycleTracking })` : quand le module « Cycle et suivi » est activé, son entrée `/suivi` se met **à la fin du groupe Cours** (choix V4-6 provisoire ; M32 le démonte). Désactivé : aucune trace, comme aujourd'hui.
- `isNavActive` garde son contrat. `/cours` est `end: true` (sinon il serait actif sur `/cours/agenda`). Matières garde `alsoActiveOn` et gagne `/copies/`.
- `groupOf(pathname)` : le groupe qui contient la page courante, ou `undefined`.
- `isCourseArea(pathname)` : voir §5 de la référence. Attention aux préfixes : `/coursier` n'est pas la zone cours.
- `closedEntries` : Aujourd'hui, Agenda, Cours (vers `/cours`), rien d'autre.
- `bottomBarEntries` : Aujourd'hui, Agenda, Cours, Habitudes, puis le bouton « Plus ».

## 1.2 État du menu
`src/app/menuState.ts`, clé d'appareil **`dashboard-cours:menu`** (hors du store, des exports et de la synchronisation, comme le thème) : `{ open: boolean, groups: { cours: boolean, corps: boolean, vie: boolean } }`.
- Lecture prudente : valeur absente, illisible ou stockage bloqué → valeurs par défaut, sans erreur.
- Par défaut : **ouvert** à partir de 1280 px, **fermé** entre 768 et 1279 px ; groupe Cours déplié, les deux autres repliés.
- Arriver sur une page d'un groupe replié **déplie ce groupe** (sans rien enregistrer) pour que l'entrée active soit visible.
- Ajoute la clé à la liste des clés documentées en conception §5.4 et vérifie que « Tout effacer », s'il existe, a un comportement cohérent avec le thème (il n'y touche pas).

---

# 2. LE MENU SUR ORDINATEUR (≥ 768 px)

## 2.1 Le panneau
- Position : `sticky`, `top: 12px`, hauteur `calc(100dvh - 24px)`, marge gauche 12 px. Il **flotte** : quatre coins arrondis à 1,5 rem, fond `bg-surface`, filet `border border-border`, ombre `shadow-card`. Rien ne touche les bords de la fenêtre.
- Largeur **ouvert 248 px**, **fermé 72 px**. Espace entre le menu et le contenu : 24 px (16 px sous 1024 px).
- Entre 768 et 1023 px, ouvrir le menu le pose **par-dessus** le contenu, avec un voile `bg-scrim/45` ; un appui sur le voile, `Échap` ou un choix d'entrée le referme. À partir de 1024 px, il pousse le contenu.
- Le contenu qui dépasse défile **à l'intérieur** du panneau (fenêtre basse, 600 px de haut), Paramètres restant toujours visible en bas. Barre de défilement discrète, sans déplacer les libellés quand elle apparaît (`scrollbar-gutter: stable`).

## 2.2 Ouvert, de haut en bas
1. **En-tête**, 56 px : logo, nom de l'app sur une ligne (« Dashboard »), et à droite le bouton **Réduire** (`ChevronsLeft`, 36 × 36 dessinés, 44 px de zone). Retire la mention « Terminale » : l'app n'est plus seulement scolaire. Le nom de la PWA (`manifest`) ne change pas.
2. **Entrées simples** : hauteur 40 px, espace 4 px, icône 18 px, texte `text-sm`. Active : pastille `bg-primary-soft`, filet `border-primary/15`, texte `text-primary font-semibold`. Garde la pastille qui glisse (`layoutId="sidebar-pill"`, ressort 520/40).
3. **Groupes** : un bouton de 40 px avec l'icône du groupe, son nom, et un chevron `ChevronDown` de 16 px à droite qui pivote de 180° en 0,25 s. `aria-expanded`, `aria-controls`. Cliquer sur le nom **déplie ou replie**, ne change pas de page.
   - Sous-entrées : décalées de 30 px, hauteur 36 px, icône 16 px, reliées par un fin trait vertical `bg-border` de 1 px à gauche (aligné sur le centre de l'icône du groupe).
   - Ouverture du groupe : fondu et glissement des sous-entrées de 4 px, 0,25 s, `clip-path` ; pas d'animation de `height`. Les entrées dessous se déplacent d'un coup, puis glissent avec `layout="position"`.
   - Groupe replié qui contient la page active : son nom prend `text-primary` et un point de 6 px (`bg-primary`) s'affiche devant le chevron, avec un texte pour lecteur d'écran « page actuelle ».
4. **Onglets pas encore construits** : même style, avec à droite un petit mot « Bientôt » (`text-[0.6875rem] text-muted`, sans fond). Ils restent cliquables.
5. **Bas du panneau**, séparé par un filet : recherche (`SidebarSearch`), nuage de synchronisation, bouton Apparence, puis **Paramètres tout en bas**.

## 2.3 Fermé
Icônes seules, dans l'ordre exact de la référence §3 : `ChevronsRight` en haut, Aujourd'hui, Agenda, Cours, **vide**, Paramètres seul tout en bas.
- Boutons de 48 × 48, centrés, rayon `rounded-control`, icône 20 px. L'entrée active a la pastille `bg-primary-soft`.
- **Aucun texte**, aucune info-bulle qui déborde du style de l'app : un petit libellé (`bg-surface-raised`, `border`, `text-caption`, `shadow-pop`) apparaît à droite de l'icône au survol après 0,4 s, et immédiatement au focus clavier. Chaque bouton a son `aria-label`.
- Recherche, synchronisation et apparence ne se voient pas fermé (la capture de Romain ne les a pas). La recherche reste ouverte par `Ctrl+K`. **Exception** : s'il y a un problème de synchronisation à régler (conflit, déconnexion), un point `bg-warning` de 8 px se pose sur l'icône Paramètres, avec le texte « synchronisation à vérifier » dans son nom accessible.
- Une page d'un groupe non visible fermé (Santé, Argent…) : aucune icône n'est active. C'est voulu.

## 2.4 Ouvrir et fermer
- Durée 0,3 s, courbe `motionTokens.easeOut`. Le panneau a toujours la largeur ouverte ; il est **dévoilé par `clip-path`** (arrondi compris : `inset(0 176px 0 0 round 1.5rem)` → `inset(0 0 0 0 round 1.5rem)`). Le contenu se met à sa place finale d'un coup et glisse par `transform`. N'anime ni `width` ni `margin`.
- Les libellés apparaissent en fondu de 0,15 s avec 0,1 s de retard à l'ouverture, disparaissent tout de suite à la fermeture. Les icônes communes ne bougent pas d'un pixel entre les deux états : aligne les colonnes d'icônes (centre à 36 px du bord du panneau) dans les deux.
- Raccourci clavier `Ctrl+B` (ignoré dans un champ de texte). Le focus reste sur le bouton qui a servi, devenu son contraire.
- Mouvement réduit : changement instantané.
- Au rechargement, le menu s'affiche **directement** dans son état enregistré, sans clignoter de l'un à l'autre.

---

# 3. SUR TÉLÉPHONE (< 768 px)

- La barre du bas garde sa hauteur de 56 px, ses marges iOS et sa pastille qui glisse. Entrées : **Aujourd'hui, Agenda, Cours, Habitudes, Plus**. À 320 px, aucun libellé ne se coupe (11 px au moins ; vérifie « Aujourd'hui » et « Habitudes » côte à côte).
- **Cours** est actif sur toute la zone cours (`isCourseArea`).
- **Sous-navigation des cours**, téléphone seulement : en haut des écrans de premier niveau de la zone cours (`/cours`, `/cours/agenda`, `/planning`, `/echeances`, `/matieres`, et `/suivi` si activé), une rangée de pastilles qui défile sur le côté : Tableau de bord, Agenda, Planning, Échéances, Matières. Hauteur 44 px, pastille active remplie (`bg-primary-soft text-primary`), l'active toujours amenée dans la vue, bords estompés de 16 px quand il reste des pastilles à voir. `nav` avec `aria-label="Cours"`. Elle n'apparaît pas dans les fiches, chapitres et copies (le bouton Retour suffit).
- **« Plus »** devient une feuille du bas : `max-height: 80dvh`, défilement interne, poignée visuelle de 36 × 4 px, voile derrière. Trois groupes avec leur titre (`text-overline`), entrées en grille de **deux colonnes**, 48 px chacune, icône et nom, « Bientôt » en petit sous le nom. En bas : Apparence, Paramètres. Fermeture : voile, bouton Fermer, glissement vers le bas de 80 px, `Échap`, choix d'une entrée. Le focus entre dans la feuille et revient sur « Plus ».
- L'en-tête du téléphone (logo, nuage, loupe, apparence) reste, sauf sur Aujourd'hui où il se réduit aux trois icônes à droite : la bannière porte déjà l'identité.

---

# 4. LES ROUTES (`src/app/AppRoutes.tsx`)

| Adresse | Écran |
|---|---|
| `/` | le nouvel Aujourd'hui (`src/features/today/TodayPage.tsx`) |
| `/cours` | l'ancien Aujourd'hui (voir §7) |
| `/cours/agenda` | `AgendaPage` avec le filtre « cours » (voir §8) |
| `/sport`, `/sante`, `/soin-de-soi`, `/habitudes`, `/objectifs`, `/journal`, `/argent`, `/maison` | `SoonPage` |
| toutes les autres | inchangées |

- Chaque nouvelle page est chargée à la demande (`lazy`), sauf Aujourd'hui. `Loading` : remplace le texte nu par un squelette discret (deux cartes `bg-surface-sunken` qui respirent en opacité, immobiles en mouvement réduit), et ne le montre qu'après 0,2 s pour éviter un clignotement.
- **Toutes les adresses existantes marchent encore**, y compris l'icône installée sur l'iPhone, les liens de la recherche, « ouverts récemment », la page de consentement de Claude (`/?authorization_id=…`).
- **Relis chaque lien vers `/`** : `Layout` (logo → `/`), `TimerBar` (son nom dit « Ouvrir Aujourd'hui » et il mène au chronomètre, qui vit maintenant dans `/cours` : change la cible **et** le texte ; il se cache sur `/cours` au lieu de `/`), `CardSessionPage` (retour vers `/cours`), les tests, la carte « Premiers pas ». Cherche aussi `Aujourd’hui` dans les textes qui parlent des révisions ou des cartes (`grep`), dans l'app **et** dans la consigne du Projet Claude, et corrige ceux qui deviennent faux (« dans Focus cours »).
- Le titre du document (`document.title`) suit chaque nouvelle page.

## 4.1 L'écran « Bientôt » (`src/ui/SoonPage.tsx`)
Un vrai écran, pas une erreur. `PageHeader` avec le nom de l'onglet, puis au centre : une illustration propre à l'onglet, une phrase qui dit à quoi il servira, et un lien « Revenir à Aujourd'hui ». Textes :

| Onglet | Phrase |
|---|---|
| Habitudes | « Tes habitudes de chaque jour, à cocher en un appui. Ça arrive juste après. » |
| Sport | « Tes entraînements et la charge de tes semaines. Bientôt ici. » |
| Santé | « Ton poids, tes pas, ton sommeil et tes médicaments, avec leurs courbes. Bientôt ici. » |
| Argent | « Ce que tu dépenses, ce que tu reçois, et ta limite du mois. Bientôt ici. » |
| Soin de soi | « Une place pour prendre soin de toi. Elle se remplira plus tard. » |
| Objectifs | « Ce que tu veux atteindre, et la prochaine étape. Plus tard. » |
| Journal | « Une place pour écrire. Plus tard ; le bilan du soir reste dans l'Agenda. » |
| Maison | « Ce qu'il y a à faire à la maison. Plus tard. » |

Huit petites illustrations originales (160 × 120, même style que `illustrations.tsx` : trait de 2 px, bouts ronds, couleurs de la palette, une seule zone remplie). Elles resserviront dans « Les pièces de ta vie ».

---

# 5. AUJOURD'HUI (`src/features/today/`)

Disposition exacte de la référence §4. Un fichier par widget, une grille dans `TodayPage.tsx`. **Chaque carte existe dès maintenant, à sa taille finale** : M30 changera leur contenu, pas leur place.

## 5.1 La bannière (`Banner.tsx`)
- Pleine largeur, `theme-dark-island`, `bg-gradient-hero`, rayon 1,75 rem, hauteur minimale 176 px (téléphone 148 px), marge intérieure 32 px (téléphone 20 px).
- De haut en bas : la date (« jeudi 14 janvier », première lettre en majuscule, `text-sm`, atténuée) ; la salutation en grand (`text-display`, téléphone 2 rem, une ligne si possible, deux au plus) ; la ligne du jour ; la barre.
- Salutation : `greetingFor` + prénom + point : « Bonsoir, Romain. ». Sans prénom : « Bonsoir. ». Elle suit l'heure sans recharger (recalcul au retour sur l'app et au changement de tranche).
- **Prénom** : clé d'appareil `dashboard-cours:prenom` (M30 le mettra dans les données). Réglage dans Paramètres → Apparence, champ « Ton prénom », 30 caractères au plus, espaces rognés. Tant qu'il est vide, un lien discret « Ajouter ton prénom » dans la bannière ouvre ce champ ; il disparaît définitivement après un refus (« Non merci »). **Aucun prénom par défaut dans le code.**
- Ligne du jour en M29, faute d'habitudes : « Ta journée se remplira ici. » sans barre. Prépare la propriété `progress?: { done: number; total: number }` : quand elle existe, la ligne devient « 2 faites sur 5 aujourd'hui » et la barre se remplit en 0,7 s avec le pourcentage à droite. Teste le composant avec cette propriété.
- Décor : à droite, un dessin abstrait très léger aux couleurs de la palette (collines ou halo, `opacity` ≤ 0,35), jamais sous le texte ; caché sous 640 px. **Pas de photo, pas d'image.** Palettes unies : une seule teinte, sans dégradé à deux couleurs (règle `PLAIN_IDS`).

## 5.2 La barre du jour (`FillBar.tsx`)
- Une carte fine, 64 px de haut (téléphone : deux lignes, la liste puis le bouton pleine largeur).
- Gauche : une petite illustration de fleur de 36 px, le titre « À remplir aujourd'hui » (`font-semibold`) et dessous, en `text-caption`, ce qu'il reste. À partir de 1024 px, les éléments sont des pastilles cliquables de 32 px (zone 44 px) : icône et nom.
- En M29, trois éléments qui existent déjà, **si** « Cycle et suivi » est activé pour les deux premiers : « Sommeil » (nuit pas saisie → ouvre `SleepDialog`), « Écran » (jour pas saisi → `ScreenDialog`), « Bilan du soir » (à partir de 17 h, journal vide un jour de cours → `/agenda?vue=jour#bilan-du-soir`). Quatre pastilles au plus, puis « + 2 ».
- Logique pure `todayList(data, now)` dans `today.ts`, testée : c'est la fonction que M30 étendra. Elle rend une liste ordonnée `{ id, label, icon, done, action }`.
- Tout est fait : « Tout est rempli. » avec une coche `text-success`. Rien à proposer : « Rien à remplir pour l'instant. »
- Droite : bouton **« Focus cours → »** (`Button` secondaire, 44 px, la flèche avance de 2 px au survol). Il mène à `/cours`.

## 5.3 Habitudes (`HabitsCard.tsx`, 3fr)
En-tête « Habitudes », lien vers `/habitudes`. Corps : une grille prévue pour dix cartes (cinq colonnes sur deux rangées à 1280 px, trois sous 1280, deux sur téléphone), hauteur de carte 84 px. En M29, **pas de fausses habitudes** : le corps montre l'illustration, « Tes habitudes arrivent ici. » et rien à cocher, à la hauteur finale (deux rangées).

## 5.4 Écran et Sport (`ScreenCard.tsx`, `SportCard.tsx`, 1fr, empilées)
- Deux petites cartes de même hauteur, espace 16 px, ensemble égales à la hauteur de Sommeil. Chacune : icône et nom en haut, **une seule valeur** en grand.
- **Écran** : le temps du jour s'il est saisi (« 2 h 40 »), sinon « — » et « À saisir ». Toute la carte est un bouton qui ouvre `ScreenDialog` (si « Cycle et suivi » est activé ; sinon « Bientôt »). Nom accessible complet : « Écran, 2 h 40 aujourd'hui, corriger ».
- **Sport** : « — » et « Bientôt ».

## 5.5 Sommeil (`SleepCard.tsx`, 1fr)
Un **petit récap seulement** : la durée de la nuit en grand (« 7 h 50 »), la moyenne des 7 derniers jours dessous (« moyenne 7 h 20 »), et un arc de lune de 96 px qui se remplit selon la durée sur 8 h (`AnimatedRing` ou un arc SVG, `stroke-dashoffset`). Sans donnée : arc vide, « Pas encore de nuit ». Un appui ouvre `SleepDialog`. Données : `sleepStats` existant.

## 5.6 Mon arbre (`TreeCard.tsx`)
Place réservée. Une illustration originale d'arbre (environ 220 × 160), immobile, bien dessinée : tronc à deux branches, feuillage en amas ronds, sol. Aucun niveau, aucun XP, aucun chiffre inventé. Sous l'arbre : « Il grandira avec toi. ». Découpe le SVG en groupes nommés (`trunk`, `crown-left`, `crown-top`, `crown-right`, `ground`) : M33 les animera.

## 5.7 Mon rythme (`RhythmCard.tsx`)
La grille de 12 semaines × 7 jours, lundi en haut, cases de 12 à 16 px, rayon 3 px, espace 3 px, noms de mois au-dessus, « lun », « mer », « ven » à gauche. En M29 toutes les cases sont vides (`bg-surface-sunken`) et la légende dit « Tes journées s'allumeront ici. ». Prépare `RhythmGrid` avec une propriété `days: { date: string; level: 0 | 1 | 2 | 3 | 4; label: string }[]`, testée, prête pour M30. Aujourd'hui a un contour `border-primary`. Les jours à venir ne sont pas dessinés.

## 5.8 Les pièces de ta vie (`RoomsCard.tsx`)
Trois raccourcis : **Soin de soi** (`/soin-de-soi`), **Corps** (`/sport`), **Maison** (`/maison`). Tuiles de 72 px au moins, illustration de 44 px à gauche, nom. Deux colonnes, la troisième sur la largeur. Pas de Voyage. Aucun compteur inventé.

## 5.9 Détails de la page
- Grille sur ordinateur : `gap: 16px`, largeur maximale du contenu 1440 px, centré au-delà.
- Ligne 3 : les trois colonnes ont **la même hauteur** (`items-stretch`), 228 px au moins. Ligne 4 : 248 px au moins.
- Cascade d'arrivée (`Stagger`) dans l'ordre de lecture ; après l'animation d'ouverture, elle démarre quand la bannière est posée, sans temps mort.
- Un `h1` (la salutation), un `h2` par carte, `aria-labelledby` partout.
- Un compte neuf (aucune matière) : la page s'affiche normalement ; « Premiers pas » part dans `/cours`, et la barre du jour propose « Installer tes cours » vers `/cours`.

---

# 6. L'ANIMATION D'OUVERTURE (`src/app/OpeningGreeting.tsx`)

**3 s en tout** : 1,75 s de tenue, 1,25 s de rétrécissement.

- **Quand** : à l'ouverture de l'app sur `/` seulement. Une marque en `sessionStorage` (`dashboard-cours:opened`) évite de la rejouer au rechargement, au changement d'onglet de l'app, au retour sur l'app ou après une mise à jour (`UpdateNotice`). Ouverte sur une autre adresse (fiche, consentement de Claude, session de cartes) : jamais, et la marque est posée.
- **Tenue** : tout l'écran a le fond de la bannière (mêmes variables, `theme-dark-island`). Au centre, la salutation, `clamp(2.5rem, 8vw, 5.5rem)`, qui apparaît en 0,5 s (fondu, montée de 12 px), et la date dessous 0,15 s après. Rien d'autre.
- **Rétrécissement** : mesure la bannière réelle (`getBoundingClientRect`) juste avant. Le fond se réduit jusqu'à son rectangle par `clip-path: inset(... round 1.75rem)`, et le texte glisse et se réduit par `transform` jusqu'à la position exacte du `h1` de la bannière. Courbe `motionTokens.easeInOut`. À la dernière image, le vrai texte prend la place : **aucun saut d'un pixel, aucun clignotement**. Vérifie image par image à 390, 1280 et 1920 px.
- Le tableau de bord est déjà monté derrière : il ne se charge pas après. Le menu apparaît en fondu pendant le rétrécissement.
- **Passer** : un appui n'importe où, `Échap`, `Entrée` ou Espace. L'app va tout de suite à la fin en 0,2 s. Pas de bouton « Passer » visible (le geste suffit) mais un texte pour lecteur d'écran.
- Pendant l'animation : la page ne défile pas, le calque est `aria-hidden`, et les lecteurs d'écran ont la page normale tout de suite.
- **Mouvement réduit** ou onglet en arrière-plan : pas d'animation, page normale.
- Si la mesure échoue, si la fenêtre change de taille ou si la police n'est pas prête : simple fondu de 0,3 s. **Jamais d'écran bloqué** : une limite dure à 4 s retire le calque quoi qu'il arrive (testée avec de faux minuteurs).
- Réglage dans Apparence : « Animation d'ouverture », activé, clé d'appareil `dashboard-cours:ouverture`.
- Le script anti-flash d'`index.html` évite tout éclair blanc avant le calque : vérifie-le dans une palette claire et une sombre, app installée comprise.

---

# 7. FOCUS COURS (`/cours`)

- Déplace `HomePage.tsx` vers `src/features/course/CourseHomePage.tsx` **sans changer son contenu** : bandeau, premiers pas, flashcards, chronomètre et devoirs, révisions du jour, à rafraîchir, échéances, cette semaine, conseil de Claude. Le test suit (`renderHome` ouvre `/cours`).
- Seules retouches : le `h1` devient « Focus cours » ; la petite ligne au-dessus n'est plus une salutation (elle est dans Aujourd'hui) mais la date ; un bouton « ← Aujourd'hui » (style `back-slot` de V3.1.2) en haut sur ordinateur et téléphone.
- **Aucun rappel de vie** : ni liste du jour, ni pastille, ni message venu des habitudes. Écris le test : dans toute la zone cours, rien de `src/features/today` ne se rend.
- `UpdateNotice` reste (c'est l'app, pas un rappel), et `Toaster` aussi.

# 8. AGENDA DES COURS (`/cours/agenda`)
- Même `AgendaPage`, avec une propriété `scope: 'tout' | 'cours'`. En `cours`, les couches visibles sont les cours, les devoirs et les échéances ; les filtres des autres couches ne s'affichent pas ; le titre est « Agenda des cours ». Aucun changement de réglage enregistré : les filtres de `/agenda` restent ceux de `/agenda`.
- `?vue=` et `date=` marchent sur les deux adresses, et les liens internes gardent la bonne.
- `/agenda` ne change pas en M29. M31 le refait.

# 9. PARAMÈTRES
Carte Apparence : après la palette, « Ton prénom » et « Animation d'ouverture ». Ne réorganise rien d'autre.

---

# HORS PÉRIMÈTRE
- Toute nouvelle donnée, tout champ de schéma, toute habitude cochable (M30).
- La refonte de l'Agenda, les priorités, le bouton « + » (M31).
- XP, niveaux, particules, saisons, arbre animé (M33 et plus tard).
- Déplacer « Cycle et suivi » (M32).
- Cacher ou déplacer les widgets. Changer les palettes.

# DÉMARCHE (un commit par étape)
1. `navigation.ts`, `menuState.ts`, `isCourseArea` : logique pure et tests.
2. Routes, `SoonPage` et ses illustrations, Focus cours déplacé, liens corrigés, tests verts.
3. Menu sur ordinateur (ouvert, fermé, transition, clavier).
4. Téléphone : barre, « Plus », sous-navigation des cours.
5. Aujourd'hui : grille et huit widgets.
6. Animation d'ouverture et réglages.
7. Relecture complète (CONTRÔLES), corrections, documentation, version 4.0.0.

**Point d'essai** : après l'étape 5, si tu es sur le PC, montre Aujourd'hui et le menu à Romain (deux captures) et continue sans attendre.

# CRITÈRES D'ACCEPTATION
1. Aujourd'hui a exactement les widgets, l'ordre et les proportions de la référence §4 à 1440 et 1280 px. Aucun bloc en plus.
2. Le menu ouvert montre les 16 entrées du tableau (plus Cycle et suivi si activé) ; fermé, il montre cinq icônes et du vide, Paramètres tout en bas.
3. L'état du menu survit au rechargement, sans clignoter, et ne part ni dans l'export ni dans la synchronisation (test).
4. Ouvrir et fermer le menu ne décale aucune icône commune.
5. L'animation dure 3 s ± 0,1 s, se passe d'un appui, ne se rejoue pas au rechargement, ne se joue pas en mouvement réduit, et ne peut pas bloquer l'app.
6. À la fin du rétrécissement, la bannière est au pixel près celle de la page.
7. Tout ce qui existait est accessible en deux appuis au plus depuis Focus cours ; les anciennes adresses marchent toutes.
8. Aucun contenu de vie dans la zone cours (test).
9. Aucun chiffre inventé nulle part.
10. Aucun défilement horizontal à 320, 390, 768, 1024, 1280 et 1920 px.
11. Tout se fait au clavier ; ordre de tabulation logique ; focus visible dans les 24 palettes.
12. `SCHEMA_VERSION` 15, `src/store`, `src/lib/schemas.ts` et `src/features/connector` sans modification (`git diff --stat` à l'appui).
13. JS initial : au plus + 8 % ; pages « Bientôt » hors du premier chargement.

# CONTRÔLES
- **Tests** : `navigation` (groupes, actif, zone cours, fermé, barre du bas, cycle activé ou non), `menuState` (absent, cassé, stockage bloqué, tailles), `today.ts` (heures, module coupé, jour sans cours), bannière (avec et sans prénom, avec `progress`), `RhythmGrid` (12 semaines, début de mois, lundi, passage d'année), ouverture (faux minuteurs : durée, passage, limite dure, mouvement réduit), routes (chacune rend son titre), parcours clavier du menu.
- **Captures** : 390 × 844, 768 × 1024, 1280 × 800, 1920 × 1080 ; menu ouvert et fermé ; Aujourd'hui, Focus cours, un onglet « Bientôt », « Plus » ouvert ; palettes Indigo sombre, Indigo clair, Sauge claire, Rose nuit, Graphite claire. Pour l'ouverture : cinq images (0,3 s, 1,7 s, 2,3 s, 2,9 s, 3,1 s).
- **À la main** : redimensionner la fenêtre menu ouvert puis fermé ; fenêtre de 600 px de haut ; zoom du navigateur à 200 % ; textes agrandis de l'iPhone ; prénom de 30 caractères ; compte vide ; compte chargé ; hors ligne.
- Relis tes captures comme Romain le ferait : alignements, textes coupés, cartes de hauteurs différentes, vides bizarres, contrastes. Corrige avant de rendre.

# LIVRAISON
Référence §14. Pas de changement de schéma : points 6, 8 et 10 sans objet, sauf si la consigne du Projet Claude parlait d'« Aujourd'hui » pour les révisions (alors Romain la recolle).
À faire essayer par Romain sur son iPhone, app installée : ouverture, menu « Plus », barre du bas, retour depuis une fiche, chronomètre en marche.

# DOCUMENTATION
Conception : §3.2 (écrans), §4.2 et §4.4 (dossiers `today`, `course`, routes), §5.4 (clés `menu`, `prenom`, `ouverture`), §9.6 (coque), §12 (statut), §13 (décisions), §16 (journal). Résumé : état, écrans, version, chiffres. README de `docs/prompts-et-consignes` : statut de ce prompt. Référence 34 : tout écart retenu.

# COMPTE RENDU (court, mots simples)
Ce qui a changé et où le voir ; ce qui n'a pas pu être vérifié (iPhone réel) ; les choix par défaut appliqués (V4-5, V4-6, V4-10) ; lint, tests, build en une ligne ; la prochaine étape : `Mission M30 V4.1 : fais la mission 30 du dépôt`.
