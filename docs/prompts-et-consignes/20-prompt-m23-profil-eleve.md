# Prompt de la mission P2-M23 (V2.5, profil d'élève et copies numérisées)

> Prompt écrit par Claude le 2026-12-01 à la fin de la session P2-M20 à P2-M22 (V2.5 mergée dans `main`), à coller tel quel dans une nouvelle session Claude Code (taper d'abord `/rename Mission M23 V2.5`). Résultat et décisions : conception §12, §13, §16.

Mission M23 V2.5

Premier geste : applique ce titre à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M23 V2.5 » et continue sans attendre.

# RÉGLAGE DE LA SESSION
- Modèle : Opus 5.5. Effort : élevé (§12.1 : fichiers privés, règles d'accès, limites de taille). Jamais au-dessus.
- Où : cloud de préférence. Si Playwright est là, vérifie toi-même dans Chromium à 390 px (« iPhone 13 » émulé) et à 1280 px, dans les deux thèmes, mouvement réduit compris ; n'installe PAS l'horloge simulée (`page.clock`). Sinon (PC de Romain), utilise le navigateur intégré de l'app sur `vite preview`, et n'installe rien. Données de test : `localStorage` rempli avant le chargement (clé `dashboard-cours:v1`, forme `{ state, version }`, version = `SCHEMA_VERSION` courante) ; jamais de données de test en production ni dans le vrai compte de Romain.
- Sur le PC de Romain seulement : le dossier `.claude/worktrees/` fait échouer `npm run lint` et `npm run test` ; lance `npx eslint . --ignore-pattern ".claude/**"` et `npx vitest run --exclude ".claude/**"` (Node : `$env:Path = "C:\Program Files\nodejs;" + $env:Path`).

# CONTEXTE
- P2-M20 à P2-M22 (V2.5 : type « évaluation », aperçu et plein écran, profil de prof résumé et complet) sont mergés dans `main` (version 2.5.0, `SCHEMA_VERSION = 12`). Vérifie d'abord : `origin/main` doit contenir `src/features/reader/` et `SCHEMA_VERSION = 12` (`src/store/migrations.ts`). Sinon, arrête-toi et dis-le à Romain en une phrase.
- Crée ta branche à partir de `origin/main`. Ta PR vise `main`.
- C'est la première mission qui stocke des **fichiers** (photos et PDF de copies). Ils vont dans le **stockage de fichiers de Supabase**, jamais dans le navigateur (localStorage limité à environ 5 Mo) ni dans le dépôt. Les données (titres, notes, analyses) restent dans `AppData` comme le reste, et se synchronisent par P2-M15.
- Romain n'est pas développeur et dicte souvent à la voix : explique simplement, une seule question courte à la fois, toujours avec ta recommandation. Tout ce qu'il doit faire dans Supabase (script SQL, réglages) va dans un guide pas à pas.

# À LIRE (dans cet ordre)
1. CLAUDE.md, puis docs/conception-resume.md.
2. docs/conception.md : §3.2 (lignes `/matieres/:subjectId`, `/matieres/:subjectId/profil`, `/parametres`, `/synchro`), §5.1 (`TeacherProfile`, `Deadline`), §5.2, §5.4, §5.5, §5.6 (serveur, règles, synchronisation, fusion), §6.2 et §6.3 (import, consigne), §7.4, §9.2 (`FullScreenReader`), §12 (ligne P2-M23, et P2-M10 pour les notes), §12.1, §13 (décisions du 2026-11-29 sur le stockage et du 2026-12-01 sur la V2.5), §14.
3. Serveur : `docs/supabase/001-app-documents.sql`, `src/features/account/` (`supabaseBackend.ts`, `cloudBackend.ts`, `rls.test.ts`, `merge.ts`, `conflictView.ts`, `syncEngine.ts`), `src/test/pgliteSupabase.ts`, `docs/prompts-et-consignes/08-stockage-en-ligne.md`.
4. Écrans : `src/features/subjects/SubjectPage.tsx`, `TeacherSection.tsx`, `src/features/reader/ReaderPages.tsx`, `src/ui/FullScreenReader.tsx`, `src/ui/readerReturn.ts`.
5. Données : `src/lib/schemas.ts`, `src/store/` (`data.ts`, `operations.ts`, `migrations.ts`, `store.test.ts`, `frozenBackup.test.ts`), `src/features/importer/` (`importFormat.ts`, `chatContext.ts`), `docs/examples/`, `docs/prompts-et-consignes/01-consigne-projet-claude.md`.

# OBJECTIF (ligne P2-M23 de §12)
- **Onglet « Mon profil »** par matière, à côté du profil du prof : points forts et points faibles, notes libres (Markdown).
- **Copies numérisées** (évaluations, DS, compositions) : photos ou PDF, date, note (valeur sur un barème), analyse (Markdown), lien facultatif vers l'échéance et les chapitres.
- **Sujets d'entraînement** numérisés et corrigés, rangés de la même façon.
- **Copies de référence** de très bons élèves, dans le **profil du prof** : ce qu'elles réussissent, ce dont s'inspirer ; **anonymisées** (aucun nom d'élève).
- **Fichiers** dans le stockage de fichiers de Supabase, privés par compte ; taille maximale, suppression effective et règles d'accès testées.
Critères : un fichier déposé n'est visible que de son propriétaire (test sur Postgres en mémoire, deux comptes) ; supprimer une copie supprime ses fichiers ; la limite de taille est expliquée à l'utilisateur avant l'envoi ; aucun fichier dans le dépôt ; `frozenBackup.test.ts` vert ; migration testée ; ancien export accepté.

# HORS PÉRIMÈTRE
- Pas de moyenne ni de graphique de notes (P2-M10, V2.7) : la note d'une copie est seulement enregistrée, dans une forme que P2-M10 pourra reprendre.
- Pas de lecture automatique des copies (pas d'OCR, pas d'IA dans l'app) ; pas d'envoi à Claude des fichiers.
- Pas de nouvelle dépendance sans l'accord de Romain (le redimensionnement des photos peut se faire avec `canvas`, déjà dans le navigateur).
- Pas de partage entre comptes ; pas de lien public vers un fichier.
- Ne touche à P2-M17 à P2-M22 que pour brancher les nouveaux écrans (page Matière, profil du prof, plein écran).
- Si Romain te signale un problème vu sur son iPhone sur la V2.5, corrige-le d'abord, dans un commit séparé.

# DÉCISIONS ET QUESTIONS
À trancher dans ton plan, chacune avec ta recommandation (UNE seule vraie question à Romain si c'est vraiment bloquant) :
1. **Données** : nouvelles collections (par exemple `studentProfiles`, une par matière comme `teachers`, et `copies` avec un `kind` : copie, sujet d'entraînement, copie de référence) ; champs et règles ; `SCHEMA_VERSION` 13, étape de migration qui crée des collections vides, test ; import, export, `checkReferences`, fusion (`merge.ts`), `repairReferences`, libellés de `conflictView.ts`. Une copie ne garde que la **référence** de ses fichiers (chemin, nom, type, taille), jamais leur contenu.
2. **Note** : forme (`{ value, outOf }` ? coefficient ?) pensée pour P2-M10, sans moyenne calculée ici.
3. **Serveur** : un bucket privé (par exemple `copies`), chemins `<user_id>/<copyId>/<fichier>`, règles d'accès sur `storage.objects` (lecture, ajout, suppression seulement dans son propre dossier), taille maximale par fichier et types acceptés (JPEG, PNG, PDF ; et les photos HEIC de l'iPhone ?) ; nouveau script `docs/supabase/002-…sql` à exécuter par Romain dans les deux projets (dev d'abord) ; tests des règles avec PGlite (comment simuler `storage.objects`).
4. **Taille et quota** : limite par fichier (recommandation à justifier), redimensionnement et compression des photos dans le navigateur avant l'envoi, quota de la formule gratuite de Supabase, message clair quand c'est trop gros.
5. **Affichage** : adresses signées de courte durée, miniatures, ouverture en plein écran avec `FullScreenReader` ; ce qui se passe hors ligne ou sans compte connecté (l'onglet explique qu'il faut un compte pour les fichiers ; le texte reste utilisable).
6. **Suppression** : supprimer une copie supprime ses fichiers ; supprimée sur un autre appareil (fusion) = fichiers orphelins à nettoyer (quand, par qui) ; supprimer une matière ; supprimer le compte.
7. **Copies de référence anonymisées** : comment l'app aide (rappel avant l'envoi, case « J'ai masqué le nom »), sachant qu'elle ne peut pas lire l'image.
8. **Écrans** : place de « Mon profil » dans la page Matière (onglet ou carte à côté du profil du prof, mobile d'abord), liste des copies, formulaire d'ajout (prendre une photo ou choisir un fichier sur l'iPhone), page plein écran d'une copie.
9. **Consigne et contexte pour Claude** : ce que `buildChatContext` dit des copies (titres, notes, analyses, jamais les fichiers) ; ce que la consigne du Projet permet à Claude d'écrire (une analyse, des points forts et faibles) et interdit (inventer une note, des fichiers).

# RÈGLES SUR LES DONNÉES (permanentes, §5.5)
- Ne jamais changer `STORAGE_KEY` (`dashboard-cours:v1`) ni l'adresse de production.
- Tout changement de forme = nouvelle `SCHEMA_VERSION` + étape dans `migrate` + test ; ne jamais supprimer d'ancienne étape.
- `src/test/fixtures/v1-backup.json` est figé : `frozenBackup.test.ts` reste vert ; s'il casse, corrige le code, jamais la sauvegarde.
- Format d'import : schéma zod, `FIELD_LABELS`, `docs/examples` (nouvel exemple `10-…json`, `examples.test.ts` et README des exemples), `01-consigne-projet-claude.md`.
- Aucun secret, aucune clé, aucune donnée personnelle ni aucun fichier de copie dans le dépôt ; aucune donnée de test en production ni dans le vrai compte.

# PLAN PAR ÉTAPES (un commit par étape)
Étape 0, CADRAGE (aucun code) : plan court en français simple (réponses aux questions ci-dessus, écrans, script SQL, tests, risques, ce que Romain devra faire dans Supabase et quand), puis ATTENDS le « ok » de Romain.
Étape 1 : données (schémas, collections, `SCHEMA_VERSION` 13, migration et test, opérations, import / export, fusion, libellés, exemple, consigne) ; `frozenBackup` vert.
Étape 2 : serveur (script `002`, règles du bucket, tests des règles sur PGlite avec deux comptes, client de fichiers chargé à la demande comme le client Supabase, envoi, lecture signée, suppression, nettoyage des orphelins) ; guide pas à pas pour Romain.
Étape 3 : écrans (« Mon profil », copies et sujets, copies de référence dans le profil du prof, plein écran, états sans compte ou hors ligne, limite de taille expliquée) ; tests de parcours avec un faux stockage.
Étape 4 : vérification dans le navigateur (390 px et 1280 px, deux thèmes, mouvement réduit ; contre un faux stockage local, jamais le vrai compte) ; documentation ; `package.json` passe à 2.5.1 (ou 2.6.0 si tu le justifies).

# CRITÈRES ET VÉRIFICATIONS
- `npm run lint`, `npm run test` et `npm run build` : une ligne chacun. JS initial surveillé (810 kB avec la V2.5) : le code des fichiers se charge à la demande.
- Liste claire de ce que seul Romain peut vérifier : script SQL exécuté dans le projet dev puis en production, envoi d'une vraie photo depuis l'iPhone (appareil photo et photothèque), affichage sur un deuxième appareil, suppression, copie de référence bien anonymisée.

# GIT
- Branche créée depuis `origin/main`. Un commit par étape (message court, impératif, en anglais). Pousse la branche et ouvre une PR vers `main` (exception de CLAUDE.md pour ces missions), sans merger sauf si Romain le demande explicitement dans la conversation. La description dit ce qui change, ce qui n'est pas vérifié et ce que Romain doit regarder. S'il n'y a ni `gh` ni connecteur GitHub, donne un lien de comparaison avec le titre et la description préremplis.
- Romain exécute d'abord le script SQL dans le projet **dev**, teste l'aperçu Vercel (en important sa sauvegarde JSON ; l'aperçu a une autre adresse, donc des données vides au départ), puis exécute le script en production avant le merge. Si `main` a bougé entre-temps, fusionne `origin/main` dans ta branche (pas de rebase, pas de force-push).

# DOCUMENTATION EN FIN DE MISSION
- §12 : statut et commits de P2-M23 ; §3.2 (page Matière, « Mon profil », copies, profil du prof) ; §5.1, §5.2 et §5.4 (nouvelles collections, version 13) ; §5.6 (stockage de fichiers, bucket, règles, quota) ; §6.2 et §6.3 (import, consigne, contexte) ; §9.2 si un composant est ajouté ; §13 (décisions prises au cadrage) ; §16 journal ; docs/conception-resume.md (état, chiffres, carte du code).
- Range ce prompt dans docs/prompts-et-consignes/ (il y est déjà : `20-prompt-m23-profil-eleve.md`, vérifie l'index du README) et écris un guide court pour Romain (`21-profil-eleve-et-copies.md` : exécuter le script SQL, ajouter une copie depuis l'iPhone, ajouter une copie de référence anonymisée, supprimer, limites de taille, ce qu'il faut vérifier sur l'iPhone).

# COMPTE RENDU FINAL (une ligne par point)
Ce qui est fait ; lint / test / build ; frozenBackup ; migration 13 ; règles d'accès testées ; vérification navigateur ; ce qui n'est pas vérifié ; ce que Romain doit faire dans Supabase ; ce que Romain doit regarder sur son iPhone ; comment merger ; prochaine décision (V2.6 : P2-M24, Claude connecté à l'app, `Mission M24 V2.6`, cadrage d'abord, modèle et effort de §12.1).
