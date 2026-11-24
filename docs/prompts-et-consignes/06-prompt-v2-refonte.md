# Prompt V2 — refonte graphique premium

À coller dans une session Claude Code (PC de préférence : tu peux alors regarder le résultat dans le navigateur ; en session cloud, personne ne peut le voir avant l'aperçu Vercel).
Le dépôt doit contenir cette version du dossier de conception (PR « plan V2 » mergée) avant de lancer.

---

## 1. Mission

Fais la **V2 du Dashboard Cours : une refonte graphique complète, premium, avec un thème sombre (noir) et un thème clair choisis à la main, de belles animations et quelques illustrations simples.**

C'est une refonte **uniquement visuelle et d'interaction**. Les données de Romain ne bougent pas : il ne doit rien ressaisir (conception §5.5, §10.3, §12). Les jalons P2-M7, P2-M8 et P2-M9 sont regroupés ici en **un seul chantier autonome**, sans maquette à faire valider avant : Romain jugera le résultat sur l'aperçu Vercel, puis demandera des retouches dans une seconde passe, sur la même branche.

Lis d'abord `CLAUDE.md`, `docs/conception-resume.md`, puis conception §5.5, §9, §10.3 et §12. Ces règles priment sur ce prompt en cas de doute, sauf les autorisations de la section 4.

## 2. Ce que veut Romain (ses mots, résumés)

- Un look **très premium**, qui ne ressemble **pas** au design de départ habituel de Claude Code (cartes blanches arrondies, ombres tièdes, vert pâle). Il veut une vraie identité.
- Un **thème sombre noir** et un thème clair, au choix **manuel** (un bouton).
- De **belles couleurs et des dégradés**.
- Des **animations** : au **survol** (pas seulement au clic) ; à l'ouverture d'une page, les blocs et les graphiques **n'apparaissent pas tous en même temps** mais **en cascade** (le premier à 0,1 s, le deuxième à 0,2 s…) ; les chiffres et les barres **montent** au lieu d'apparaître d'un coup. Idée pour plus tard : un graphique de notes dont les barres montent au clic. Les notes n'existent pas encore (V4), mais **construis dès maintenant les composants d'animation réutilisables** et applique le principe aux données qui existent déjà.
- Quelques **illustrations simples**.
- Une V2 **rapide** : pas de questions inutiles, tu avances seul. Il jugera à la fin.

## 3. Direction artistique (à affiner par toi, sans en sortir)

Tu choisis les valeurs finales, tu les testes (contrastes) et tu les consignes dans conception §9. Pistes de départ, à ne pas copier telles quelles :

- **Sombre** : un noir profond légèrement teinté vert (pas un gris neutre ni un bleu nuit), des surfaces qui montent d'un cran par élévation, des bordures très fines et peu contrastées, du texte blanc cassé. Un accent lumineux **menthe → émeraude → turquoise** en dégradé, une touche **pêche** chaude en second accent. Halos et « aurore » en fond (dégradés radiaux flous très doux, derrière le bandeau d'accueil, sans coût de performance : image CSS statique ou SVG, pas de flou sur de grandes surfaces).
- **Clair** : pas du blanc plat. Un ivoire / menthe très pâle, des surfaces en « verre » léger, le vert très foncé de la marque pour le bandeau et les titres, les mêmes accents. Il doit être aussi soigné que le sombre.
- **Typographie** : **une seule police variable auto-hébergée** (paquet `@fontsource-variable/…`, autorisé, voir §4), sous-ensemble latin seulement (accents français et « œ » inclus), avec une échelle typographique (titres, texte, légendes), des chiffres tabulaires pour tous les nombres. Choisis une police de caractère (pas Inter ni la police système), lisible sur petit écran, et justifie-la en une ligne dans le journal.
- **Formes** : rayons généreux mais cohérents, hiérarchie claire, beaucoup d'air, pas de bordure colorée collée sur le côté d'une carte, pas de dégradé violet « générique », pas d'emoji dans l'interface.
- **Couleurs par type** : échéances, catégories d'événements, statuts de fiche et matières gardent leur sens, avec une version sombre de chacun.
- **Illustrations** : quelques SVG **dessinés par toi**, géométriques ou en traits, qui utilisent les couleurs des tokens (donc valables dans les deux thèmes), très légers (quelques centaines d'octets à 2 ko chacun), sans image matricielle ni ressource distante, sans aucun personnage ou logo existant. Où : états vides (aucune fiche, aucune échéance, journée libre, aucun résultat), bandeau d'accueil (formes abstraites), écran d'import, page introuvable. Décoratifs : `aria-hidden="true"`.

## 4. Autorisations et interdits

**Autorisé** (exceptions explicites à « pas de nouvelle dépendance ») :
1. Un paquet `@fontsource-variable/<police>` (une seule famille, fichiers latin seulement).
2. **Playwright en `devDependency` uniquement**, pour faire des captures d'écran de vérification. Jamais importé par l'application, jamais dans le bundle. Si le navigateur de Playwright ne s'installe pas dans ton environnement, continue sans et dis-le dans le compte rendu.
3. Découper le code par route (`React.lazy`) et passer à `LazyMotion` + `m` pour alléger framer-motion, si cela réduit le JS initial. Pas d'autre refactor.

**Interdit** :
- Toute autre dépendance (bibliothèque d'animation, de composants, de graphiques, d'icônes, de thème, Tailwind plugin). Contourne avec CSS, framer-motion et SVG.
- Toucher au store, aux schémas zod, à `persist`, à `migrate`, à `STORAGE_KEY`, à `SCHEMA_VERSION`, au format d'import, à `docs/examples`, à `v1-backup.json`. **Si une idée l'exige, arrête-toi sur ce point et note-le dans le compte rendu.**
- Écrire dans le site de production, ou y mettre des données de test. Tes vérifications se font en local, avec les fichiers de `docs/examples` ou un jeu fictif **hors dépôt**.
- `git push` sur `main`, merge, ou déploiement. Tu travailles sur la branche `v2-refonte` ; tu la pousses et tu ouvres (ou mets à jour) une PR vers `main` à la fin de chaque étape de la section 6. Romain merge.

## 5. Exigences techniques

### Thèmes
- Les tokens deviennent des **variables CSS** (`--c-<nom>` en canaux RGB, pour garder les opacités Tailwind du type `bg-danger-soft/40`) définies pour `:root` (clair) et `[data-theme='dark']`. `src/ui/tokens.ts` reste la source unique : deux palettes (`lightColors`, `darkColors`), plus un export en hexadécimal pour `vite.config.ts` (manifeste PWA) et `index.html` (`theme-color`).
- **Choix manuel** : un bouton Clair / Sombre dans la navigation et dans Paramètres. **Défaut à la première visite : sombre.** (À signaler dans le compte rendu : c'est un réglage d'une ligne.)
- **Mémorisation hors du store** : clé distincte `dashboard-cours:theme` (`'light' | 'dark'`), lue et écrite par un petit module testé (valeur inconnue ou stockage indisponible → défaut, sans erreur). Elle n'est ni exportée ni importée avec les données. Ce n'est pas un changement de `STORAGE_KEY`.
- **Pas de flash** : un petit script en ligne dans `index.html` pose `data-theme`, `color-scheme` et la balise `theme-color` avant le premier affichage.
- `color-scheme` correctement réglé (champs de date, barres de défilement, cases à cocher natifs), couleur de sélection du texte, anneau de focus visible dans les deux thèmes.
- **Couleurs de matières** : elles sont des données de Romain (hex libres). Ne les modifie jamais. Ajoute dans `src/lib/color.ts` une fonction pure qui renvoie, pour un thème donné, une couleur d'affichage lisible (éclaircie ou ajustée en sombre) et son texte associé ; testée. Remplace les trois `'#cbd5e1'` en dur par un token.
- Markdown des fiches (titres, tableaux, citations, code), menus contextuels, fenêtres, toasts, popovers, grille de l'agenda, séances, indisponibilités : tous relus dans les deux thèmes.

### Mouvement
- Animations limitées à `transform` et `opacity` (et `stroke-dashoffset`, `clip-path` pour les barres et anneaux). Pas d'animation de `width`, `height`, `top`, `left` ni de `box-shadow` en continu.
- `backdrop-filter` seulement sur de **petites** surfaces fixes (barre de navigation, fenêtres) ; jamais sur de grandes zones qui défilent.
- Le mouvement réduit (`prefers-reduced-motion`) supprime les déplacements et les compteurs : les états finaux apparaissent directement, avec un simple fondu. `MotionConfig reducedMotion="user"` reste en place.
- **Survol réservé aux appareils à pointeur précis** (`@media (hover: hover)`) : rien ne doit dépendre du survol pour fonctionner, et rien ne doit rester « collé » au toucher.
- Pas de répétition au moindre changement de données : les animations d'entrée se jouent **à l'arrivée sur la page** (et au clic qui les relance, voir plus bas), pas à chaque re-rendu.
- Au plus ~30 éléments animés en cascade par écran : au-delà, les suivants apparaissent ensemble.

### Composants d'animation réutilisables (`src/ui`, tous testés quand ils ont de la logique)
1. **`Stagger` / `StaggerItem`** : apparition en cascade (fondu + montée de 8 px), pas de **0,08 s** à partir de 0,05 s, durée 0,35 s, cascade totale plafonnée à 0,7 s. S'applique aux blocs de chaque page.
2. **`AnimatedNumber`** : compte de 0 à la valeur en ~0,8 s (courbe qui ralentit), chiffres tabulaires, valeur finale lue par les lecteurs d'écran sans animation.
3. **`AnimatedBars`** (ou nom équivalent) : barres verticales et horizontales qui **montent** depuis la ligne de base, en cascade, avec infobulle au survol et au focus clavier, et une propriété pour **rejouer l'animation au clic** (une clé de relecture). C'est le futur graphique de notes de P2-M10 : prévois l'interface (valeurs, étiquettes, couleur par barre, maximum) et un test.
4. **`AnimatedRing`** (anneau de progression), barre de progression qui se remplit, **compte à rebours** qui « pop ».
5. **Effets de survol** : carte qui se soulève de 2 px avec un reflet de dégradé qui suit le curseur (variables CSS posées au `pointermove`, via `requestAnimationFrame`, sans re-rendu React) ; bouton qui se presse (échelle 0,98) ; pastille de navigation active qui **glisse** d'un item à l'autre (`layoutId`) ; icônes qui réagissent légèrement ; lignes de liste qui s'éclairent.
6. **Transition entre pages** : fondu et léger glissement, courte (< 0,25 s), sans bloquer l'interaction.

Applique-les aux données **déjà existantes**, sans rien stocker de plus (calculs en fonctions pures testées, dans `src/lib` ou `src/features/<domaine>/<domaine>.ts`) :
- **Aujourd'hui** : bandeau d'accueil (salutation selon l'heure, date, trois compteurs animés : séances du jour, prochaine échéance en jours, fiches à revoir) ; blocs en cascade.
- **Matières / fiches** : répartition des fiches par statut (À revoir / Moyen / Maîtrisé) en barres ou anneau, par matière et au total.
- **Planning** : heures de révision planifiées par jour de la semaine (barres qui montent, relancées par un clic sur un bouton « Rejouer » discret ou au changement de semaine) ; avancement des séances.
- **Échéances** : compte à rebours animé, jauge de préparation (fiches maîtrisées / fiches concernées).

### Téléphone (dès la V2, sans refaire l'Agenda)
Le chantier de la V3.1 sera l'adaptation fine au téléphone ; mais on ne dessine pas deux fois. Donc :
- Sous la largeur `md`, la barre latérale laisse place à une **barre de navigation en bas** (5 entrées principales + « Plus »), avec les marges de sécurité iOS (`env(safe-area-inset-*)`), cibles tactiles d'au moins 44 px.
- Aucun défilement horizontal de la page à 390 px de large. Les vues Semaine et Mois de l'Agenda peuvent continuer à défiler dans leur propre cadre (limite connue, V3.1).
- Aucun effet de survol sur tactile.

### Qualité
- **Contrastes** : `tokens.test.ts` est étendu : chaque paire de texte et de fond est testée **dans les deux palettes** (≥ 4,5 : 1 ; ≥ 3 : 1 pour les grands textes et les éléments d'interface).
- **Les 301 tests existants restent verts**, dont `frozenBackup.test.ts`. Si un test échoue à cause d'une classe CSS ou d'un libellé changé, corrige le test seulement si le comportement testé est resté identique, et dis-le.
- **Poids** : mesure le JS initial (taille brute et gzip) **avant** de commencer et **après**. Il ne doit pas augmenter de plus de 10 %. Le hors-ligne (précache PWA) et la mise à jour annoncée doivent continuer à marcher.
- **Performance** : fluide à 60 images/s sur la page Aujourd'hui et l'Agenda avec un ralentissement CPU de 4× (Playwright ou outils du navigateur) ; sinon, simplifie.
- **Accessibilité** : focus visible, ordre de tabulation inchangé, `aria-label` sur les boutons-icônes, bouton de thème avec `aria-pressed`, tout l'essentiel accessible au clavier.
- Interface et textes en **français** (apostrophe typographique ’ partout dans les libellés, c'est le moment de l'uniformiser : conception §11 et `journal-finitions-v1.md`). Code et commits en anglais.

## 6. Déroulé (un commit par étape, dans cet ordre ; pousse la branche et mets la PR à jour après chaque étape)

0. **Cadrage** (une ligne de plan dans le journal) : crée la branche `v2-refonte`, lance `npm ci`, note l'état de départ (301 tests, poids du bundle). Écris la direction artistique choisie (palettes, police, durées de mouvement) dans conception §9 avant de coder l'interface.
1. **Fondations** : tokens en variables CSS, deux palettes, module de thème, script anti-flash, police, échelle typographique, élévation, mouvement (durées, courbes). Tests de contraste dans les deux thèmes. `vite.config.ts` et `index.html` à jour.
2. **Composants `src/ui` v2** : Button, Card, Badge, Field, EmptyState, PageHeader, dialogues, menus, toasts, Markdown, FloatingPanel, avec les mêmes interfaces qu'avant (les écrans doivent suivre sans être modifiés) ; puis les composants d'animation de la section 5.
3. **Coque** : navigation latérale et barre du bas, bouton de thème, avis de mise à jour et rappel de sauvegarde, transition entre pages.
4. **Aujourd'hui**, puis **Agenda** (jour, semaine, mois, liste, grille, popovers), **Planning**, **Échéances**, **Matières et fiches** (lecture et éditeur), **Importer**, **Paramètres**. Applique cascade, compteurs, barres, anneaux, illustrations d'états vides.
5. **Finition** : relecture écran par écran dans les deux thèmes à 1280 × 800 et 390 × 844 ; poids, performance, mouvement réduit, hors-ligne ; uniformisation des apostrophes ; liste des restes.
6. **Documentation** : conception §9 (design system v2 : tokens, composants, règles de mouvement), §10.3, §11, §12 (statuts P2-M7 à P2-M9), §16, `docs/conception-resume.md`, `CLAUDE.md` (lignes sur le thème et la police), et la liste de contrôle pour Romain dans `docs/journal-v2.md`.

À la fin, **ne merge pas**. Vercel crée un aperçu de la PR : c'est lui que Romain regardera.

## 7. Vérifications avant de dire « terminé »

- `npm run lint`, `npm run test`, `npm run build` : une ligne de résultat.
- Si tu peux lancer un navigateur (PC, ou Playwright installé) : captures des écrans principaux, clair et sombre, 1280 × 800 et 390 × 844, regardées toi-même ; défauts corrigés avant le compte rendu. **Si tu ne peux rien regarder, écris-le clairement** (« je n'ai pas vu le résultat ») : ne prétends jamais avoir vérifié visuellement. Dans ce cas, `docs/journal-v2.md` contient une liste précise de ce que Romain doit regarder sur l'aperçu.
- Aucune donnée de Romain dans le dépôt ; données de test effacées de ton navigateur local à la fin.
- Contrôle de non-régression des données : import de la sauvegarde figée (`v1-backup.json`) dans l'app locale, puis export : le contenu est identique.

## 8. Liberté et limites

Tu as carte blanche sur tout ce qui est **visuel et d'interaction** (couleurs, formes, textes de libellés, animations, illustrations, disposition de la navigation), avec un commit par étape pour que Romain puisse annuler. Décide seul, sans poser de question, sauf si la solution exige de toucher aux données, d'ajouter une dépendance non autorisée, ou de supprimer une fonctionnalité. Dans ces cas, arrête-toi sur ce point précis et continue le reste.

## 9. Compte rendu final (court)

1. Ce qui est fait, une ligne par étape, et le résultat de lint, tests, build.
2. Poids du JS avant / après (brut et gzip), nombre de tests avant / après.
3. **Ce que je n'ai pas pu vérifier** (visuel, performance, hors-ligne, iPhone).
4. **Choix que tu as faits de toi-même** : police, palette, thème par défaut, autres ; avant → après → commit (pour que Romain dise lesquels annuler).
5. **À décider par Romain** (trois questions au plus).
6. Ce que Romain regarde sur l'aperçu Vercel, en 10 points maximum (écrans, thèmes, survol, cascade, compteurs, barres qui montent, mouvement réduit, téléphone).
7. Ce que Romain fait ensuite : regarder l'aperçu, **faire une sauvegarde avant de merger**, merger, recharger la production, vérifier que ses données sont là.
