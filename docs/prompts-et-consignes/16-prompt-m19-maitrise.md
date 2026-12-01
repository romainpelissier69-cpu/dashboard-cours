# Archive : prompt de la mission P2-M19 (V2.4, niveaux de maîtrise)

> Prompt écrit par Claude le 2026-12-01 à la fin de la session P2-M18, à coller tel quel dans une nouvelle session Claude Code (taper d'abord `/rename Mission M19 V2.4`). Résultat et décisions : conception §12, §13, §16.

Mission M19 V2.4

Premier geste : applique ce titre à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M19 V2.4 » et continue sans attendre.

# RÉGLAGE DE LA SESSION
- Modèle : Sonnet 5.5. Effort : élevé. §12.1 indique « moyen » pour P2-M19, mais sa propre règle demande « élevé » pour un changement de schéma avec migration, et c'est le cas ici (schéma 11).
- Où : cloud. Tu vérifies toi-même dans Chromium (Playwright préinstallé) à 390 px (appareil « iPhone 13 » émulé) et à 1280 px, dans les deux thèmes, mouvement réduit compris. Pour les captures, n'installe PAS l'horloge simulée de Playwright (`page.clock`) : elle fige les animations d'entrée et rend les pages vides. Romain vérifie ensuite sur son iPhone, depuis l'aperçu Vercel de ta PR.

# CONTEXTE
- **P2-M18 (chronomètre) n'est PAS encore mergé** : il est sur la branche `claude/study-sessions-timer-xn17n8` (PR n° 14, `SCHEMA_VERSION` 10, collection `studySessions`). Romain veut **merger P2-M18 et P2-M19 ensemble** pour livrer la V2.4.
  - Crée ta branche **à partir de `origin/claude/study-sessions-timer-xn17n8`**, pas de `main`. Vérifie d'abord qu'elle contient `src/features/study/` et `SCHEMA_VERSION = 10`.
  - Ta PR vise `main` et contiendra donc P2-M18 + P2-M19. Écris en tête de sa description : « Contient P2-M18 (PR n° 14) : merger cette PR seule, **par un merge commit (pas squash)**, et la PR n° 14 se fermera comme mergée. »
  - Si `main` a bougé entre-temps, fusionne `origin/main` dans ta branche (pas de rebase, pas de force-push).
- `SCHEMA_VERSION` vaut 10. **Le prochain numéro est 11 : c'est le tien.**
- Aujourd'hui, un chapitre a un `status` (`a_revoir`, `moyen`, `maitrise`, comme les fiches) choisi avec `StatusPicker` sur sa page. Il sert au tri des « Révisions du jour » (P2-M17, `revisions.ts`), au Planning, à `deadlineReadiness` (`src/lib/stats.ts`) et à la carte « Demander conseil à Claude » (`coach.ts`). Garde-le : il ne disparaît pas.
- Les matières n'ont aujourd'hui **aucun type** (scientifique ou littéraire) : il faudra l'ajouter.
- Romain n'est pas développeur et dicte souvent à la voix : explique simplement, une seule question courte à la fois, toujours avec ta recommandation.

# À LIRE (dans cet ordre)
1. CLAUDE.md, puis docs/conception-resume.md.
2. docs/conception.md : §3.2 (lignes `/`, `/planning`, `/matieres/:subjectId`, `/chapitres/:chapterId`), §5.1 (`Subject`, `Chapter`, `StudySession` et les paragraphes « Chapitres », « Jours de révision », « Temps de révision »), §5.2, §5.4, §5.5, §5.6 (fusion : règle générale, `SET_FIELDS`, `LATEST_FIELDS`, `repairReferences`), §6.2, §6.3, §7.3, §7.4, §7.9, §12 (lignes P2-M18 et P2-M19), §12.1, §13 (décisions du 2026-11-29 sur la maîtrise et du 2026-11-30 sur P2-M17 et P2-M18), §14 (Q19).
3. Code : src/lib/schemas.ts, src/store/ (data.ts, operations.ts, migrations.ts, store.test.ts, frozenBackup.test.ts), src/features/chapters/ (chapters.ts, ChapterPage.tsx, ChapterEditor.tsx), src/features/fiches/ (fiches.ts, StatusPicker.tsx), src/features/subjects/ (SubjectForm.tsx, SubjectPage.tsx, subjects.ts), src/features/revisions/revisions.ts, src/features/study/ (study.ts, SessionDialog.tsx : seulement si tu y ajoutes le niveau d'un entraînement), src/features/importer/ (importFormat.ts, chatContext.ts, coach.ts), src/features/account/ (merge.ts, conflictView.ts : seulement pour les libellés des nouveaux champs), src/lib/stats.ts.
4. docs/prompts-et-consignes/01-consigne-projet-claude.md et docs/examples/ (le format d'import change).

# OBJECTIF (ligne P2-M19 de §12, avec les mots de Romain)
Une échelle de maîtrise commune de **0 à 4 par chapitre**, avec des libellés selon le type de matière (§14 Q19).
- **Matières scientifiques** : 0 pas encore appris, 1 cours appris, 2 exercices de base faits ou commencés, 3 approfondissement, 4 niveau bac et sujets difficiles.
- **Matières littéraires** : 0 sujet et connaissances non appris, 1 peu maîtrisé, 2 moyen, 3 bien (forme bien, contenu bien à moyen), 4 excellent (forme et contenu excellents).
- **Sujets d'entraînement (littéraire)** : chaque sujet d'entraînement fait reçoit son niveau (0 à 4) et une note libre (forme, contenu).
- **Le niveau 1 des matières scientifiques est dérivé** : quand toutes les fiches du chapitre sont « maîtrisées » (au moins une fiche), le chapitre est au moins au niveau 1 sans rien saisir (« fiche et cours = même chose » pour Romain, §13 du 2026-11-29). Les autres niveaux se règlent à la main.
- `Chapter.status` est conservé ; les champs ajoutés sont optionnels ; migration, import, export, consigne du Projet à jour.

Critères d'acceptation :
1. Le niveau 1 d'un chapitre scientifique se met à jour tout seul quand ses fiches deviennent toutes maîtrisées (et redescend si une fiche ne l'est plus, sauf niveau saisi à la main plus haut).
2. Un chapitre existant garde son statut ; aucun niveau n'est inventé pour les anciennes données (niveau absent = « pas encore évalué », sauf le niveau 1 dérivé).
3. Le niveau se règle en un geste sur la page du chapitre, d'une main à 390 px, avec les bons libellés selon la matière.
4. Migration 11 testée ; `frozenBackup.test.ts` vert ; ancien export (sans les nouveaux champs) toujours accepté.
5. Fusion entre appareils : le niveau suit la règle générale (même champ changé différemment des deux côtés = conflit présenté avec des libellés lisibles, « Niveau 3 – Approfondissement » et non « 3 ») ; test de fusion ajouté.
6. Carte « Demander conseil à Claude » : le niveau apparaît à côté du statut des chapitres (texte testé ligne à ligne) ; `buildChatContext` donne aussi le niveau des chapitres.
7. lint, test, build verts ; JS initial surveillé (785 kB avec P2-M18).
8. `package.json` passe à **2.4.0** (livraison de la V2.4).

# HORS PÉRIMÈTRE
- Pas de niveau par fiche (les fiches gardent `a_revoir`, `moyen`, `maitrise`).
- Pas de nouveau calcul de priorité ni d'indice d'urgence (idée non retenue en P2-M17).
- Ne supprime pas `Chapter.status`, ni rien de P2-M17 ou P2-M18. Pas de nouvelle dépendance, pas de refonte graphique.
- Ne touche à `src/features/account/` que pour les libellés et, si besoin, une règle de fusion d'un nouveau champ ; aucun changement du SQL du serveur.
- Si Romain te signale un problème du chronomètre (P2-M18) vu sur son iPhone, corrige-le d'abord, dans un commit séparé.

# DÉCISIONS ET QUESTIONS
- Déjà décidé : échelle 0 à 4 et libellés littéraires (Q19, 2026-11-29) ; niveau 1 scientifique dérivé (§13 du 2026-11-29) ; libellés scientifiques de la ligne §12 ci-dessus.
- À trancher dans ton plan, chacune avec ta recommandation (UNE seule vraie question à Romain si c'est vraiment bloquant) :
  1. **Type de matière** : ma recommandation est un champ optionnel `Subject.kind?: 'scientifique' | 'litteraire'`, réglé dans le formulaire de la matière. Tant qu'il est absent, la page du chapitre propose de le choisir (deux boutons) avant d'afficher l'échelle. Pas de devinette silencieuse d'après le nom, mais une **suggestion pré-cochée** (maths, physique-chimie, SVT, NSI, SES → scientifique ; philosophie, français, histoire-géo, langues, HLP → littéraire) que Romain confirme. Où ranger les SES et l'histoire-géo est à confirmer avec Romain : c'est la question à lui poser si tu en poses une.
  2. **Stockage du niveau** : ma recommandation est `Chapter.level?: 0 | 1 | 2 | 3 | 4`, le niveau **saisi**. Le niveau **affiché** = `max(level ?? 0, 1 si chapitre scientifique dont toutes les fiches (≥ 1) sont maîtrisées)`, calculé par une fonction pure (`effectiveLevel` dans `chapters.ts` ou un nouveau `src/features/mastery/mastery.ts`). Rien de dérivé n'est stocké, donc rien à fusionner. Pas de niveau saisi et rien de dérivé = « pas encore évalué ».
  3. **Lien avec `status`** : ma recommandation est que les deux restent indépendants, sans synchronisation automatique, pour éviter les surprises. Le tri des « Révisions du jour » et du Planning garde le statut. Le niveau s'affiche en plus (badge « Niv. 2 ») dans le Planning, sur la page matière et sur la page du chapitre. À confirmer ou à simplifier dans le plan.
  4. **Sujets d'entraînement littéraires** : ma recommandation est de **réutiliser les sessions du chronomètre** (P2-M18) : une `StudySession` de type `entrainement` reçoit deux champs optionnels, `level?` (0 à 4) et `note?` (texte libre, forme et contenu, 2 000 caractères au plus), saisis à l'arrêt du chronomètre ou dans « Saisir à la main » / « Corriger », et seulement pour un entraînement. La page du chapitre liste ses entraînements (date, durée, niveau, note ; **jamais d'heure**). Alternative : une nouvelle collection `practices` (plus lourde : cascades, fusion, import). Ces deux champs sont aussi un changement de forme, couvert par la même `SCHEMA_VERSION` 11.
  5. **Le dernier entraînement fixe-t-il le niveau du chapitre ?** Ma recommandation : non, jamais automatiquement. À l'enregistrement d'un entraînement noté, proposer « Mettre le chapitre au niveau N » (comme « Cocher la fiche » en P2-M18).
  6. **Fusion** : `level` du chapitre suit la règle générale par champ ; `level` et `note` d'une session aussi. Ajoute les libellés dans `conflictView.ts` (« Niveau », « Note ») et affiche le niveau avec son libellé.
- Vérifie aussi : un chapitre sans fiche (pas de niveau 1 dérivé) ; une matière qui change de type (les niveaux saisis restent, seuls les libellés changent) ; une fiche déplacée vers un autre chapitre (le dérivé des deux chapitres se recalcule) ; l'import d'un `level` hors de 0 à 4 (refusé avec un message clair en français).

# RÈGLES SUR LES DONNÉES (permanentes, §5.5)
- Ne jamais changer STORAGE_KEY (`dashboard-cours:v1`) ni l'adresse de production.
- Champs ajoutés **optionnels** (`Subject.kind?`, `Chapter.level?`, et selon la question 4 `StudySession.level?` et `note?`). Nouvelle `SCHEMA_VERSION` 11 + étape `if (fromVersion < 11)` dans `migrate` (commentaire : rien à transformer) + test ; ne jamais supprimer d'ancienne étape. **N'ajoute RIEN aux anciennes données dans `migrate`**, ni niveau ni type de matière : P2-M17 a montré que cela casse le test figé.
- `src/test/fixtures/v1-backup.json` est figé : `frozenBackup.test.ts` reste vert ; s'il casse, corrige le code, jamais la sauvegarde.
- Format d'import : schéma d'import (via les schémas zod), libellés de champs (`FIELD_LABELS` d'`importFormat.ts`), `docs/examples` (ajoute un exemple ou complète `06-chapitres.json`) et `01-consigne-projet-claude.md`. Ce que Claude peut produire : `kind` d'une nouvelle matière, `level` d'un chapitre **seulement si Romain le lui demande** (comme pour les sessions) ; jamais de niveau dérivé.
- « Garder mes statuts de révision » (`keepProgress` d'`applyImport`) doit aussi garder le `level` d'un chapitre existant : c'est une donnée de progression de Romain.
- Aucune donnée de test en production ; jamais de vraies données dans le dépôt.

# PLAN PAR ÉTAPES (un commit par étape, logique pure et tests avant l'interface)
Étape 0, CADRAGE (aucun code) : plan court en français simple (réponses aux questions ci-dessus, écrans et tests touchés, risques), puis ATTENDS le « ok » de Romain.
Étape 1 : données : schémas (`kind`, `level`, et selon la question 4 les champs de session), migration 11 et test, import / export / `keepProgress` / libellés, exemple, consigne du Projet, fusion et libellés de conflit avec tests ; `frozenBackup` vert.
Étape 2 : logique pure : libellés par type de matière, niveau effectif (dérivé du niveau 1), suggestion de type d'après le nom, résumé des entraînements d'un chapitre ; tests (dont fiche déplacée, chapitre sans fiche, changement de type).
Étape 3 : interface : type de matière (formulaire et choix sur la page du chapitre), sélecteur de niveau sur la page du chapitre (5 boutons, libellé complet du niveau choisi, gros cibles tactiles), badges de niveau (Planning, page matière), niveau et note d'un entraînement (arrêt du chronomètre, saisie manuelle, correction), liste des entraînements du chapitre ; tests de parcours.
Étape 4 : carte « Demander conseil à Claude » et `buildChatContext` (niveau des chapitres, entraînements récents avec niveau et note, textes testés ligne à ligne) ; version 2.4.0.
Étape 5 : vérification dans Chromium (390 px iPhone 13 émulé, 1280 px, deux thèmes, mouvement réduit ; captures regardées) ; documentation.

# CRITÈRES ET VÉRIFICATIONS
- lint, test, build : une ligne chacun. JS initial surveillé.
- Liste claire de ce que seul Romain peut vérifier : vrai iPhone, ses vraies matières (le bon type pour chacune), le réglage du niveau d'une main, le chronomètre de P2-M18 (écran verrouillé, app fermée, guide 15).

# GIT
- Branche créée depuis `origin/claude/study-sessions-timer-xn17n8` (voir CONTEXTE). Un commit par étape (message court, impératif, en anglais). Pousse la branche et ouvre une PR vers `main` (exception de CLAUDE.md pour les sessions cloud), SANS merger. La description indique qu'elle contient P2-M18 et qu'il faut la merger **par merge commit** ; elle dit ce qui change, ce qui n'est pas vérifié et ce que Romain doit regarder. Romain teste l'aperçu Vercel (en important sa sauvegarde JSON ; l'aperçu a une autre adresse, donc des données vides au départ) puis demande le merge.

# DOCUMENTATION EN FIN DE MISSION
- §12 : statut et commits de P2-M19 (et la V2.4 prête à livrer avec P2-M17 et P2-M18) ; §3.2 (chapitre, matière, Planning, Aujourd'hui si touché) ; §5.1, §5.4 (version 11), §5.6 (règle de fusion des nouveaux champs) ; §6.2 et §6.3 ; §11 si une limite apparaît ; §13 (décisions prises au cadrage) ; §14 (Q19 mise en œuvre) ; §16 journal ; docs/conception-resume.md (état, chiffres, carte du code, V2.4).
- package.json : 2.4.0.
- Range ce prompt dans docs/prompts-et-consignes/ (il y est déjà : `16-prompt-m19-maitrise.md`, vérifie l'index du README) et écris un guide court pour Romain (`17-niveaux-de-maitrise.md` : l'échelle des deux types de matière, régler un niveau, le niveau 1 automatique, noter un entraînement, ce qu'il faut vérifier sur l'iPhone).

# COMPTE RENDU FINAL (une ligne par point)
Ce qui est fait ; lint / test / build ; frozenBackup ; migration 11 ; fusion ; vérification navigateur ; ce qui n'est pas vérifié ; ce que Romain doit regarder sur son iPhone (P2-M18 et P2-M19) ; comment merger (une seule PR, merge commit) ; prochaine décision (V2.5 : P2-M20 à P2-M22, titre `Mission M20-M22 V2.5`).
