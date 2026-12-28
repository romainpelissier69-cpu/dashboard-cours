Mission M27 V3.1

# 30 — Prompt de la mission P2-M27 (V3.1, nettoyage : programme des DS automatique, recherche, une seule échelle de maîtrise)

> Archive : mission faite le 2026-12-28 (PR n° 27, version 3.1.0, guide [`32`](32-v3-1-nettoyage.md)). Prompt écrit par Claude dans le chat le 2026-12-21 d'après les réponses de Romain. Dans une nouvelle session Claude Code, Romain écrit : `Mission M27 V3.1 : fais la mission 27 du dépôt`. Tout ce qui suit s'adresse à Claude Code.

Premier geste : applique le titre `Mission M27 V3.1` à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M27 V3.1 » et continue sans attendre.

# RÉGLAGE DE LA SESSION
- Modèle : **Sonnet 5.5**. Effort : **élevé** (retrait transversal d'un affichage, logique de calcul). Rappelle-le en une ligne si la session tourne avec un autre réglage, puis continue.
- Où : cloud ou PC. Au cloud : `npm ci` d'abord ; captures avec Playwright seulement si Chromium est déjà disponible (rien d'ajouté à `package.json`).
- **Autonomie** : le cadrage est fait (décisions ci-dessous). Plan en une ligne, puis enchaîne. Une seule question courte, avec ta recommandation, seulement si tu es vraiment bloqué.
- **Mise en ligne en deux temps** : tu finis, tu ouvres la PR, Romain **essaie l'aperçu Vercel**. Tu ne merges qu'après son « ok » écrit dans la session, et après sa sauvegarde (voir « LIVRAISON »).
- Romain n'est pas développeur et dicte à la voix : explique simplement, réponds court.

# CONTEXTE
- `main` contient la **V3.0** (version 3.0.0, P2-M26 mergée, PR n° 24, `SCHEMA_VERSION` 14).
- Constat du 2026-12-21, sur l'usage réel :
  - **aucune échéance à venir n'a de programme**. « Révisions du jour » et le Planning affichent donc « Programme à préciser » au lieu de fiches ;
  - un même chapitre peut être « maîtrisé » (statut) et « niveau 2 » (échelle 0 à 4) : deux échelles qui se contredisent ;
  - l'entrée « Importer » du menu ne sert plus : Claude écrit directement par le connecteur (P2-M24) ;
  - il n'y a aucune recherche, alors qu'il y a des dizaines de fiches et de chapitres ;
  - « Planning de révision », dans Paramètres, règle un planificateur qui n'est plus affiché depuis P2-M17.
- Principe de la V3.1 : **moins de choses à remplir et moins de doublons**. Une idée qui ajoute de la saisie est une mauvaise idée ici.

# DÉCISIONS DE ROMAIN (2026-12-21, à respecter)
1. **Programme d'un DS** : par défaut, **les chapitres vus depuis le dernier DS** de la matière. Une **composition** couvre **tout depuis la composition précédente**. Il peut toujours corriger à la main.
2. **Une seule échelle de maîtrise** : **0 à 4 pour les chapitres**. Le statut « à revoir / moyen / maîtrisée » d'un **chapitre** disparaît de l'interface. Celui d'une **fiche** reste **pour l'instant** : la mission suivante (P2-M28) le fera calculer par les flashcards.
3. **Planning et Échéances restent deux écrans séparés.** Ne les fusionne pas.
4. **Recherche générale**, pas limitée à Matières, avec les fiches et chapitres en premier.
5. **« Importer » sort du menu** et se range dans Paramètres. L'écran et sa route restent : ils servent à restaurer une sauvegarde.
6. Mise en ligne seulement après son essai de l'aperçu.

# À LIRE (dans cet ordre, rien de plus au départ)
1. `CLAUDE.md`, puis `docs/conception-resume.md`.
2. `docs/conception.md` : §3.2 et §3.3, §5.1, §5.5, §5.6 (partie « Claude connecté »), §6.2, §6.3, §7, §8.4, §9.2, §9.5, §9.6, §9.7, §12 (P2-M27, P2-M28), §13 (lignes du 2026-12-21).
3. Code, par partie :
   - programme : `src/features/chapters/chapters.ts` (`suggestedChapters`), `src/features/revisions/revisions.ts` (`EXAM_TYPES`, `examProgram`, `planningPrograms`, `planningExams`, `todayRevisions`), `src/features/deadlines/deadlines.ts` (`scopeFiches`, `describeScope`), `DeadlineForm.tsx`, `DeadlineCard.tsx`, `DeadlinesPage.tsx`, `src/features/planner/PlanningPage.tsx`, `src/app/pages/HomePage.tsx`, `src/lib/stats.ts`, `src/features/importer/coach.ts` et `chatContext.ts`, `src/features/connector/connectorData.ts` ;
   - échelle : `src/features/mastery/*`, `src/features/chapters/ChapterPage.tsx`, `src/features/subjects/SubjectPage.tsx`, `src/features/revisions/RevisionRow.tsx`, `src/features/fiches/fiches.ts`, `StatusPicker.tsx`, `src/store/operations.ts` ;
   - recherche et menu : `src/app/Layout.tsx`, `navigation.ts`, `src/features/subjects/SubjectsPage.tsx`, `src/ui/DialogFrame.tsx`, `src/lib/excerpt.ts`, `src/lib/markdown.ts`, `src/lib/text.ts` ;
   - réglages : `src/features/settings/SettingsPage.tsx`, `BackupSection.tsx`, `PlannerSettingsForm.tsx`.

# RÈGLE SUR LES DONNÉES
**Aucun changement de forme des données** : `SCHEMA_VERSION` reste **14**, `STORAGE_KEY`, `migrate`, le format d'import et `src/test/fixtures/v1-backup.json` ne bougent pas. Tout ce qui suit est **calculé à l'affichage** ou retiré de l'interface seulement. Si tu penses devoir changer le schéma, arrête-toi sur ce point et dis pourquoi. Rien n'est supprimé des données : `Chapter.status`, les préférences du planificateur et `revisionTasks` restent stockés, importés, exportés et synchronisés.

# CE QU'IL FAUT FAIRE

## 1. Programme des DS automatique
Une fonction pure unique, par exemple `deadlineProgram(deadline, data)` (dans `src/features/deadlines/program.ts`), utilisée **partout** où l'on demande ce qu'une échéance fait réviser : Aujourd'hui, Planning, Échéances, formulaire, préparation (`stats.ts`), carte conseil, contexte du chat et connecteur. Aujourd'hui `examProgram` (vide = à préciser) et `scopeFiches` (vide = toute la matière) se contredisent : il ne doit plus rester qu'une réponse.

Elle rend : l'unité (chapitre ou fiche), les éléments, la **source** (`manuel` ou `auto`) et, si c'est vide, la raison.

**Règles**
- **Manuel** : `chapterIds` ou `ficheIds` non vide. Le choix de Romain gagne toujours, à l'identique.
- **Auto** : les deux listes sont vides et le type est `DS`, `composition` ou `bac_blanc`.
  - **Date d'un chapitre** : `startDate`, sinon la plus ancienne `courseDate` de ses fiches, sinon inconnue.
  - Un chapitre daté **après** le DS n'est jamais au programme. Un chapitre sans date peut l'être.
  - **`DS`** : chapitres vus après le **précédent DS, composition ou bac blanc de la même matière** (daté avant celui-ci). Si ce précédent avait un programme **manuel**, reprends la règle existante de `suggestedChapters` : les chapitres non couverts et de numéro supérieur au dernier couvert, complétés par ceux datés depuis. Les `evaluation`, `oral` et `autre` ne comptent **pas** comme DS précédent (aujourd'hui `suggestedChapters` les compte : corrige-le).
  - **`composition`** : chapitres vus depuis la **composition précédente** de la matière, sans tenir compte des DS entre les deux.
  - **`bac_blanc`** : tous les chapitres vus.
  - **Aucun précédent** dans l'app : tous les chapitres vus jusqu'à la date.
  - **Matière sans chapitre** (langues, par exemple) : même règle avec les **fiches**, d'après leur `courseDate`.
  - Bord : un chapitre commencé **le jour** du DS précédent appartient au suivant.
- **`evaluation`, `oral`, `autre`** : jamais d'auto. Leur affichage actuel ne change pas.
- **Rien n'est enregistré** : le programme auto se recalcule, donc un chapitre ajouté demain par Claude entre tout seul dans le prochain DS.

**Affichage**
- Sous le titre d'un DS auto : « Programme automatique : chapitres depuis le DS du 7 décembre » (ou « depuis la composition du… », « tous les chapitres vus »), avec un bouton **« Corriger »** qui ouvre le formulaire au bon endroit. Rien sous un programme manuel, sauf ce qui existe déjà.
- **Formulaire** : un choix clair **« Automatique » / « Je choisis »**. « Automatique » montre la liste calculée, non modifiable. Passer à « Je choisis » la reprend, cochée, puis Romain ajuste. Revenir à « Automatique » vide les deux listes. Enregistrer une échéance auto sans toucher au programme la laisse auto. Une nouvelle échéance DS, composition ou bac blanc est en « Automatique » par défaut.
- **Auto sans résultat** (exemple : DS de mars, aucun chapitre vu depuis la composition de février) : « Pas encore de nouveau chapitre pour ce DS. Il se remplira tout seul. » Le texte « Programme à préciser » ne reste que là où l'auto n'existe pas.
- « Révisions du jour » prend les programmes auto comme les manuels. Vérifie qu'un DS vide ne bloque pas l'affichage de l'autre, et que la phrase vide de `HomePage` parle du bon DS.

## 2. Une seule échelle de maîtrise (0 à 4) pour les chapitres
- Retire de l'interface le statut du **chapitre** : sélecteur et badge de `ChapterPage`, badge de `SubjectPage`, choix dans `DeadlineForm` (remplace-le par le niveau : `LevelPicker` ou sa version compacte), `RevisionRow` quand l'unité est un chapitre. À la place : le badge de niveau existant, avec « Non évalué » quand il n'y en a pas.
- **Tri de « Révisions du jour »**, du plus au moins urgent, une fonction pure pour les deux sortes d'unités : chapitre non évalué ou niveau 0, puis 1, 2, 3, 4 ; fiche « à revoir » = 1, « moyen » = 2, « maîtrisée » = 4. À égalité : le DS le plus proche, puis l'ordre du programme (comme aujourd'hui).
- **Préparation d'une échéance** : un chapitre est « prêt » à partir du **niveau 3**. Affiche « 4 chapitres sur 7 au niveau 3 ou plus ».
- Le niveau 1 automatique (P2-M19 : toutes les fiches du chapitre maîtrisées) ne change pas.
- **Ne convertis aucun statut en niveau, et n'invente aucun niveau.** Pour les chapitres sans niveau, affiche une petite carte dans Matières : « N chapitres à évaluer », une ligne par chapitre avec les cinq boutons 0 à 4. Un appui enregistre et la ligne s'en va (avec « Annuler »). La carte disparaît quand il n'y a plus rien, et peut se replier. Si l'ancien statut était « maîtrisée » ou « moyen », rappelle-le en petit sur la ligne, comme aide.
- `Chapter.status` reste obligatoire dans le schéma : une création met `a_revoir`, une modification garde l'existant. `STATUS_*` et `StatusPicker` restent pour les fiches.
- Textes envoyés à Claude (`coach.ts`, `chatContext.ts`, `connectorData.ts`) : un chapitre est décrit par son **niveau seul**. Ajuste la consigne (`01-consigne-projet-claude.md`) : `status` d'un chapitre est technique (toujours `a_revoir`), le niveau fait foi et Claude ne l'invente pas.

## 3. Recherche générale
- **Accès**
  - **Téléphone** : une loupe dans l'en-tête, à côté du nuage, sur tous les écrans de la coque ; 44 px au moins.
  - **Ordinateur** : un champ « Rechercher » en haut de la barre latérale, avec le raccourci **Ctrl+K** (et ⌘K). Le raccourci ne se déclenche pas pendant une saisie dans un autre champ, sauf avec la touche Ctrl ou ⌘.
  - **Écran Matières** : un champ bien visible sous le titre, qui ouvre la **même** recherche, filtrée d'avance sur « Cours ».
- **Panneau** : plein écran sur téléphone, fenêtre centrée sur ordinateur (`DialogFrame`). Le clavier de l'iPhone doit s'ouvrir tout de suite : donne le focus dans le geste de l'utilisateur, pas après une attente ou un chargement. Échap, « Fermer » et le retour du navigateur ferment ; le focus revient au bouton de départ.
- **Ce qui est cherché, dans cet ordre de groupes** : **Fiches** et **Chapitres** (titre, mots-clés, matière, **contenu**), **Matières**, **Échéances**, **Devoirs et événements**, **Copies** (titre, analyse, nom de matière). Trois filtres : « Tout », « Cours » (fiches, chapitres, matières), « Dates » (échéances, devoirs, événements).
- **Jamais cherché** : « Cycle et suivi » (notes, sommeil, temps d'écran), le journal du soir et les points faibles de « Mon profil ». L'écran peut être montré à quelqu'un.
- **Logique pure** dans `src/features/search/search.ts`, testée :
  - sans accents ni majuscules, apostrophes et tirets neutres, `œ` = `oe` ;
  - plusieurs mots = tous présents, dans n'importe quel ordre ; le **début** d'un mot suffit (« recur » trouve « récurrence ») ;
  - « ch6 », « ch 6 » et « chapitre 6 » trouvent le chapitre 6 ; « maths ch6 » croise matière et numéro ;
  - note : titre exact > début du titre > mot du titre > mot-clé ou matière > contenu ; à égalité, le plus récent, puis l'ordre alphabétique ; pour les dates, à venir d'abord ;
  - **extrait** du contenu autour du mot trouvé, en texte simple : Markdown retiré, formules jamais coupées au milieu (réutilise ou étends `excerpt.ts`), mot trouvé mis en évidence par `<mark>` **en éléments React**, jamais par du HTML injecté.
- **Résultats** : 5 par groupe puis « Voir les N autres ». Chaque ligne : pastille de matière (`SubjectChip`), titre, extrait ou date. Un appui ouvre l'élément. Flèches et Entrée au clavier, rôles ARIA de liste, annonce du nombre de résultats.
- **États** : champ vide = les 5 fiches ou chapitres ouverts en dernier **sur cet appareil** (clé à part `dashboard-cours:recent`, hors du store et des exports, lecture protégée par `try/catch`) ; aucun résultat = « Rien pour « … » » et un conseil court.
- **Vitesse** : index calculé une fois par version des données et gardé en mémoire ; frappe fluide avec 300 fiches de 5 000 caractères (mesure-le dans un test ou un script, note le chiffre). Le panneau est chargé à la demande sans retarder l'ouverture du clavier (précharge-le au repos).

## 4. Ranger « Importer »
- Retire l'entrée de `navItems`. La route `/import` et l'écran ne changent pas. Adapte `navItemsFor`, qui place « Cycle et suivi » juste avant « Importer » : il vient maintenant juste avant « Paramètres ».
- Paramètres → **« Sauvegarde et import »** : export, restauration d'une sauvegarde, import d'un bloc de Claude (secours). « Paramètres » reste actif dans le menu quand on est sur `/import`. L'écran Importer a un lien de retour vers Paramètres.
- « Copier le contexte » et « Demander conseil à Claude » restent accessibles depuis l'écran Importer. Sur Aujourd'hui, la carte conseil reste, mais **repliée** en une ligne.
- Mets à jour les textes et liens qui disent « App → Importer » (écrans, états vides, « Premiers pas », `prompts-et-consignes/README.md`, `02`, `03`, `05`).

## 5. Retirer les réglages sans effet
- Retire `PlannerSettingsForm` de Paramètres. **Vérifie d'abord**, avec `grep`, si l'un de ses champs sert encore ailleurs (`dayStart` et `dayEnd` pour les heures affichées de l'Agenda, par exemple). Un champ encore utile reste, sous un titre juste (« Heures affichées dans l'agenda »).
- Garde `planner.ts`, ses tests et les données. Supprime seulement les composants devenus inutilisés, et dis lesquels.
- Corrige le sous-titre de Paramètres.

# HORS PÉRIMÈTRE
Flashcards, révisions espacées, chronomètre (tout cela est P2-M28) ; statut des fiches ; fusion Planning et Échéances ; argent, sport, projets, Parcoursup ; devoirs sur plusieurs jours ; palettes et styles ; découpage général du bundle ; toute nouvelle dépendance.

# DÉMARCHE (un commit par étape, logique pure et tests avant l'interface)
1. Programme automatique : fonction pure, tests, branchement partout, affichage et formulaire. Pousse et ouvre la **PR en brouillon** pour que l'aperçu existe tôt.
2. Échelle unique : tri, préparation, retrait du statut, carte « chapitres à évaluer ».
3. Recherche : logique pure, puis panneau, puis les trois accès.
4. Importer et Paramètres.
5. Textes pour Claude, consigne, connecteur, documentation, version **3.1.0** (`package.json`).

# CRITÈRES D'ACCEPTATION
1. Sans rien saisir, un DS de maths à venir affiche les bons chapitres dans Aujourd'hui, Planning et Échéances, et les trois disent la même chose.
2. Un chapitre créé après coup entre seul dans le prochain DS auto. Un programme manuel ne bouge jamais tout seul.
3. Composition avec un DS entre deux : elle reprend aussi les chapitres de ce DS.
4. Plus aucun écran n'affiche « à revoir / moyen / maîtrisé » pour un **chapitre** ; aucun niveau n'a été inventé ; `Chapter.status` est intact dans un export.
5. « recurrence » (sans accent) trouve la fiche « Raisonnement par récurrence » ; un mot présent seulement dans le contenu est trouvé avec son extrait ; aucune donnée de « Cycle et suivi » ne sort, même module activé.
6. Sur téléphone (390 px), la recherche s'ouvre d'un appui, sans défilement horizontal, avec le clavier.
7. « Importer » n'est plus dans le menu ; une sauvegarde se restaure toujours depuis Paramètres.
8. `git diff main --stat` ne touche ni `src/lib/schemas.ts`, ni `src/store/migrations.ts`, ni la fixture figée.

# CONTRÔLES
- `npm run lint`, `npm run test`, `npm run build` verts ; résultat en une ligne ; JS initial **avant / après** (+5 % au plus).
- Tests au moins sur : précédent DS / composition / évaluation ; matière sans chapitre ; chapitre sans date ; bord du jour même ; auto vide ; bascule auto / manuel dans le formulaire ; tri mixte chapitres et fiches ; recherche (accents, plusieurs mots, « ch6 », formules, exclusions) ; menu avec et sans « Cycle et suivi ».
- Captures à 390 × 844 et 1280 × 800 : Aujourd'hui, Planning, Échéances et son formulaire, Matières, Chapitre, recherche (vide, résultats, rien trouvé), Paramètres. Palettes : Indigo, Papier clair (style Papier), Glace liquide nuit (style Verre). Regarde-les vraiment et corrige. Garde-les hors du dépôt.
- Données de test **fictives et locales seulement**. Si la session montre le connecteur « Dashboard - Cours », ce sont les vraies données de Romain : n'écris jamais avec.

# LIVRAISON
1. Branche de la session, PR vers `main`, description courte et liste de ce que Romain doit essayer. **Arrête-toi là** et donne-lui le lien de l'aperçu.
2. L'aperçu a son propre stockage, vide : dis-lui en deux phrases comment y charger sa sauvegarde (production : Paramètres → Exporter ; aperçu : Paramètres → Sauvegarde et import).
3. Ses retouches se font dans la même session et la même PR.
4. À son « ok » : demande-lui s'il vient d'exporter une sauvegarde depuis la production. Au « oui », merge, vérifie que Vercel a publié (lecture seule).
5. **Connecteur** : ses textes ont changé, donc redéploie-le (dev puis production, `node scripts/deploy-connector.mjs <ref>`, conception §4.6 et §5.6) si la session a la clé d'accès Supabase. Sinon dis-le : rien n'est cassé, Claude verra seulement les anciens textes. La clé ne se colle **jamais** dans le chat ni dans le dépôt.

# DOCUMENTATION
- `docs/conception.md` : §3.2, §3.3, §4.2, §5.1 (statut du chapitre : technique), §6.6 (programme automatique, recherche), §9.6 (menu, loupe), §11, §12 (statut, PR), §13, §16.
- `docs/conception-resume.md` ; `CLAUDE.md` seulement si une règle change.
- **Guide pour Romain** (prochain numéro libre, `…-v3-1-nettoyage.md`, une page) : programme automatique et comment le corriger, évaluer ses chapitres restants, chercher, où est passé Importer, quoi vérifier sur l'iPhone. Ajoute-le à l'index `README.md`.
- Dans ce fichier-ci, remplace « Prompt **prêt à lancer** » par « Archive : mission faite le … (PR n° …) » et mets l'index à jour.

# COMPTE RENDU (court, en français simple)
Ce qui est fait ; lint, tests, build ; taille du JS avant et après ; ce qui n'a pas pu être vérifié (iPhone réel) ; les écarts à ce prompt ; cinq choses au plus à regarder en premier ; la suite : `Mission M28 V3.2`.
