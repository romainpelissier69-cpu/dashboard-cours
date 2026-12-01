# Archive : prompt des missions P2-M20 à P2-M22 (V2.5, évaluation, plein écran, profil de prof)

> Prompt écrit par Claude le 2026-12-01 à la fin de la session P2-M19, à coller tel quel dans une nouvelle session Claude Code (taper d'abord `/rename Mission M20-M22 V2.5`). Résultat et décisions : conception §12, §13, §16.

Mission M20-M22 V2.5

Premier geste : applique ce titre à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M20-M22 V2.5 » et continue sans attendre.

# RÉGLAGE DE LA SESSION
- Modèle : Sonnet 5.5. Effort : moyen (§12.1). Passe à élevé seulement si une étape te demande plus qu'une migration sans transformation.
- Où : cloud. Tu vérifies toi-même dans Chromium (Playwright préinstallé) à 390 px (appareil « iPhone 13 » émulé) et à 1280 px, dans les deux thèmes, mouvement réduit compris. N'installe PAS l'horloge simulée de Playwright (`page.clock`) : elle fige les animations d'entrée. Pour les captures, sers-toi de `vite preview` sur le build et d'un `localStorage` rempli avant le chargement (clé `dashboard-cours:v1`, forme `{ state, version }`, version = `SCHEMA_VERSION` courante) ; jamais de données de test sur le site de production.

# CONTEXTE
- Les missions **P2-M17, P2-M18 et P2-M19 (V2.4) sont mergées dans `main`** (ou le seront avant que tu commences). **Vérifie d'abord** : `origin/main` doit contenir `src/features/study/`, `src/features/mastery/` et `SCHEMA_VERSION = 11` (`src/store/migrations.ts`). Si ce n'est pas le cas, arrête-toi et dis-le à Romain en une phrase : ne pars pas d'une autre branche.
- Crée ta branche **à partir de `origin/main`** (la branche de session indiquée par l'environnement). Ta PR vise `main`.
- Les trois missions sont indépendantes, sauf P2-M22 qui réutilise le composant plein écran de P2-M21. Ordre : P2-M20, P2-M21, P2-M22, **un commit au moins par mission**, et si Romain valide chaque plan.
- Romain n'est pas développeur et dicte souvent à la voix : explique simplement, une seule question courte à la fois, toujours avec ta recommandation.

# À LIRE (dans cet ordre)
1. CLAUDE.md, puis docs/conception-resume.md.
2. docs/conception.md : §3.2 (lignes `/`, `/agenda`, `/planning`, `/echeances`, `/matieres/:subjectId`, `/chapitres/:chapterId`, `/fiches/:ficheId`), §5.1 (`Deadline`, `Chapter`, `Fiche`, `TeacherProfile`), §5.4 et §5.5, §6.2 et §6.3 (import, consigne), §7.4 (accessibilité), §9.2 (composants), §12 (lignes P2-M20, P2-M21, P2-M22), §12.1, §13 (décisions du 2026-11-29 sur les évaluations, le plein écran et le profil de prof), §14 (Q20).
3. Pour P2-M20 : `src/lib/schemas.ts` (`DEADLINE_TYPES`), `src/features/deadlines/` (`deadlines.ts`, `DeadlineForm.tsx`, `DeadlineCard.tsx`), `src/features/revisions/revisions.ts` (`EXAM_TYPES`), `src/features/agenda/` (`calendarExport.ts` et les formulaires d'échéance de l'Agenda), `src/app/pages/HomePage.tsx`, `src/features/planner/PlanningPage.tsx`, `src/features/importer/` (`importFormat.ts`, `coach.ts`), `src/features/account/` (`conflictView.ts` : seulement si un libellé de type y manque), `src/store/` (`migrations.ts`, `store.test.ts`, `frozenBackup.test.ts`), `docs/examples/` et `docs/prompts-et-consignes/01-consigne-projet-claude.md`.
4. Pour P2-M21 : `src/features/subjects/SubjectPage.tsx`, `src/features/chapters/ChapterPage.tsx`, `src/features/fiches/FichePage.tsx`, `src/ui/Markdown.tsx` et `src/ui/MathTex.tsx`, `src/app/AppRoutes.tsx`, `src/lib/markdown.ts`.
5. Pour P2-M22 : `src/features/subjects/TeacherSection.tsx`, `src/features/subjects/SubjectPage.tsx`.

# OBJECTIF
## P2-M20 — Type d'échéance « évaluation » (ligne §12)
Nouveau type `evaluation` dans `DEADLINE_TYPES` : petite évaluation en cours, contrôle sur 10, QCM. Importance 1 par défaut. Choisi dans le formulaire d'échéance (et dans les formulaires de l'Agenda qui créent une échéance). Affiché dans Aujourd'hui, Échéances, Agenda et Planning **comme une échéance, pas comme un DS** : `EXAM_TYPES` (DS, composition, bac blanc) ne change pas, donc une évaluation n'entre pas dans les « 2 prochains DS ». Les échéances déjà saisies en « autre » (par exemple QCM Chimie) restent telles quelles, modifiables à la main : ne les convertis pas.
Critères : une évaluation se crée, se range par matière et rattache des fiches ou des chapitres ; ancien export accepté ; `frozenBackup.test.ts` vert ; libellé « Évaluation » partout où `DEADLINE_TYPE_LABELS` sert (y compris l'export .ics et la carte conseil) ; import, export et consigne du Projet à jour.

## P2-M21 — Aperçu et plein écran (chapitres et fiches)
Dans la page Matière, chaque chapitre et chaque fiche affiche un **aperçu** (premières lignes) et un bouton **« Ouvrir en plein écran »** vers une page pleine largeur (route dédiée), avec un retour qui ramène **au même endroit** de la page Matière. Même comportement sur téléphone. Aucune donnée nouvelle.
Critères : aperçu court, **jamais coupé au milieu d'une formule** (`$…$`, `$$…$$`), d'un bloc de code ou d'un tableau ; plein écran lisible dans les deux thèmes à 1280 et 390 px ; retour conservant la position ; Markdown toujours rendu sans HTML brut (règle de CLAUDE.md), KaTeX toujours chargé à la demande.

## P2-M22 — Profil de prof : résumé et profil complet
La carte du profil de prof affiche un **résumé** (attentes et pièges, déjà dans les données). Un bouton en haut à gauche de l'onglet ouvre le **profil complet** (`methodNotes`, Markdown) en pleine largeur, avec le composant plein écran de P2-M21. Aucune donnée nouvelle.
Critères : le résumé tient dans la carte ; le profil complet est lisible ; aucun changement du schéma.

# HORS PÉRIMÈTRE
- Pas de nouveau calcul de priorité ni d'indice d'urgence ; pas de conversion automatique des échéances « autre » ; pas de refonte graphique ; pas de nouvelle dépendance.
- Pas de profil d'élève, de copies numérisées ni de fichiers (P2-M23, plus tard).
- Ne touche à `src/features/account/` que pour un libellé ou une règle de fusion manquants ; aucun changement du SQL du serveur.
- Ne touche à rien de P2-M17, P2-M18 ou P2-M19 (niveaux de maîtrise, chronomètre, Révisions du jour) hors de ce qui est cité ci-dessus.
- Si Romain te signale un problème vu sur son iPhone sur la V2.4, corrige-le d'abord, dans un commit séparé.

# DÉCISIONS ET QUESTIONS
À trancher dans ton plan, chacune avec ta recommandation (UNE seule vraie question à Romain si c'est vraiment bloquant) :
1. **Schéma de P2-M20** : ma recommandation est de passer `SCHEMA_VERSION` à **12** avec une étape `if (fromVersion < 12)` qui ne transforme rien (commentaire : nouvelle valeur d'énumération `evaluation`), plus son test. Raison : sans cela, un appareil resté sur l'ancienne version refuserait en bloc un document de synchronisation qui contient une échéance « evaluation » (schéma strict) au lieu de se mettre en pause avec « Recharger la page ». **N'ajoute RIEN aux anciennes données dans `migrate`.** Si tu vois une raison de ne pas monter la version, dis-la dans ton plan.
2. **Importance par défaut 1** : où s'applique-t-elle (formulaire d'échéance quand on choisit « Évaluation », seulement à la création) ; ne change jamais l'importance d'une échéance existante.
3. **Création depuis l'Agenda** : liste les endroits qui créent ou modifient une échéance (formulaire d'échéance, éditeur de l'Agenda, `ItemEditor`) et applique le type partout où `DEADLINE_TYPES` est proposé.
4. **Aperçu (P2-M21)** : fonction **pure** testée (`excerpt` dans `src/lib/markdown.ts` ou un nouveau fichier) qui coupe à une frontière de bloc ; nombre de lignes ou de caractères au choix, avec ta recommandation. Où s'affiche-t-il : sous le titre du chapitre ou de la fiche dans la page Matière, repliable ou non.
5. **Route plein écran (P2-M21)** : par exemple `/chapitres/:chapterId/plein-ecran` et `/fiches/:ficheId/plein-ecran`, ou une seule route générique réutilisée par P2-M22 (`/matieres/:subjectId/profil`) ; composant commun `FullScreenReader` dans `src/ui` ou `src/features/reader`. Retour : conserve la position de défilement de la page Matière (état de navigation ou `scrollTo` mémorisé), testé.
6. **Résumé du profil (P2-M22)** : combien d'attentes et de pièges dans la carte (par exemple 3 de chaque, avec « Voir tout ») ; que montre la carte quand le profil n'a pas encore de notes de méthode.

# RÈGLES SUR LES DONNÉES (permanentes, §5.5)
- Ne jamais changer `STORAGE_KEY` (`dashboard-cours:v1`) ni l'adresse de production.
- Tout changement de forme = nouvelle `SCHEMA_VERSION` + étape dans `migrate` + test ; ne jamais supprimer d'ancienne étape. P2-M21 et P2-M22 ne changent aucune donnée.
- `src/test/fixtures/v1-backup.json` est figé : `frozenBackup.test.ts` reste vert ; s'il casse, corrige le code, jamais la sauvegarde.
- Format d'import (P2-M20) : schéma zod, `FIELD_LABELS`, `docs/examples` (ajoute un exemple, par exemple `09-evaluation.json`, et mets à jour `examples.test.ts` et le README des exemples), `01-consigne-projet-claude.md` (le type `evaluation` dans la liste des types, importance 1 par défaut pour une petite évaluation).
- Aucune donnée de test en production ; jamais de vraies données dans le dépôt.

# PLAN PAR ÉTAPES (un commit par étape)
Étape 0, CADRAGE (aucun code) : plan court en français simple (réponses aux questions ci-dessus, écrans et tests touchés, risques), puis ATTENDS le « ok » de Romain.
Étape 1 (P2-M20) : schéma, migration 12 et test, import / export / libellés / consigne / exemple, `deadlines.ts`, formulaires, affichages ; tests (dont : une évaluation n'entre pas dans les 2 prochains DS, ancien export accepté, `frozenBackup` vert).
Étape 2 (P2-M21) : fonction d'aperçu pure et testée, composant plein écran, routes, boutons, retour à la même position ; tests de parcours.
Étape 3 (P2-M22) : résumé du profil, bouton et page du profil complet ; tests.
Étape 4 : vérification dans Chromium (390 px iPhone 13 émulé, 1280 px, deux thèmes, mouvement réduit ; captures regardées) ; documentation ; `package.json` passe à **2.5.0**.

# CRITÈRES ET VÉRIFICATIONS
- `npm run lint`, `npm run test` et `npm run build` : une ligne chacun. JS initial surveillé (799 kB avec P2-M19).
- Liste claire de ce que seul Romain peut vérifier : vrai iPhone, ses vraies échéances (QCM à passer en « Évaluation » à la main), la lecture en plein écran d'un vrai cours avec formules, le retour au même endroit.

# GIT
- Branche créée depuis `origin/main`. Un commit par étape (message court, impératif, en anglais). Pousse la branche et ouvre une PR vers `main` (exception de CLAUDE.md pour les sessions cloud), **sans merger** sauf si Romain le demande explicitement dans la conversation. La description dit ce qui change, ce qui n'est pas vérifié et ce que Romain doit regarder. Romain teste l'aperçu Vercel (en important sa sauvegarde JSON ; l'aperçu a une autre adresse, donc des données vides au départ) puis demande le merge.

# DOCUMENTATION EN FIN DE MISSION
- §12 : statut et commits de P2-M20, P2-M21, P2-M22 ; §3.2 (Échéances, Aujourd'hui, Agenda, Planning, page Matière, chapitre, fiche, profil de prof) ; §5.1 et §5.4 (type `evaluation`, version 12) ; §6.2 et §6.3 (import, consigne) ; §9.2 (composant plein écran) ; §13 (décisions prises au cadrage) ; §16 journal ; docs/conception-resume.md (état, chiffres, carte du code, V2.5).
- Range ce prompt dans docs/prompts-et-consignes/ (il y est déjà : `18-prompt-m20-m22.md`, vérifie l'index du README) et écris un guide court pour Romain (`19-evaluations-et-plein-ecran.md` : créer une évaluation, passer un ancien QCM en « Évaluation », ouvrir un cours en plein écran, le profil du prof, ce qu'il faut vérifier sur l'iPhone).

# COMPTE RENDU FINAL (une ligne par point)
Ce qui est fait ; lint / test / build ; frozenBackup ; migration 12 ; vérification navigateur ; ce qui n'est pas vérifié ; ce que Romain doit regarder sur son iPhone ; comment merger (une PR, merge commit si elle contient d'autres commits que les siens) ; prochaine décision (V2.5 suite : P2-M23, profil d'élève et copies, `Mission M23 V2.5`, Opus 5.5, effort élevé).
