# Archive : prompt de la mission P2-M18 (V2.4, chronomètre)

> Prompt collé tel quel dans la session Claude Code du 2026-11-30. Résultat et décisions : conception §12, §13, §16 ; ce que Romain voit dans l'app : conception §3.2 et le guide [`15-chronometre.md`](15-chronometre.md).

Mission M18 V2.4

Premier geste : applique ce titre à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M18 V2.4 » et continue sans attendre.

# RÉGLAGE DE LA SESSION
- Modèle : Sonnet 5.5. Effort : élevé (conception §12.1 : nouvelle collection, migration, graphiques rebranchés).
- Où : cloud. Tu vérifies toi-même dans Chromium (Playwright préinstallé) à 390 px (appareil « iPhone 13 » émulé) et à 1280 px, dans les deux thèmes, mouvement réduit compris. Romain vérifie ensuite sur son iPhone, depuis l'aperçu Vercel de ta PR.

# CONTEXTE
- Les PR n° 11 (P2-M15), n° 12 (P2-M16) et n° 13 (P2-M17) sont mergées dans `main` depuis le 2026-11-30. Crée ta branche depuis `main` (celle imposée par la session, ou par exemple v2-4-chrono). Vérifie d'abord que `main` contient bien les commits de P2-M17 (`reviewedOn`, `src/features/revisions/`).
- `SCHEMA_VERSION` vaut 9 (P2-M17 : `reviewedOn?`). Le prochain numéro est 10 : c'est le tien.
- Romain ne peut pas tenir des horaires fixes de révision (§13, 2026-11-29) : le temps de révision est MESURÉ par un chronomètre, jamais planifié. Depuis P2-M17, plus aucune heure de révision n'est affichée nulle part ; `WeekChart.tsx` (graphique « Cette semaine » de l'ancien Planning) a été supprimé ; `weekLoad` dans `src/lib/stats.ts` (minutes planifiées, sans usage) est resté pour que tu le remplaces ou le rebranches.
- P2-M17 a retiré les séances de l'interface mais garde `planner.ts`, `revisionTasks`, `pass` et les préférences du planificateur dans le code et les données : ne les touche pas.
- Romain n'est pas développeur et dicte souvent à la voix : explique simplement, une seule question courte à la fois, toujours avec ta recommandation.

# À LIRE (dans cet ordre)
1. CLAUDE.md, puis docs/conception-resume.md.
2. docs/conception.md : §3.2 (lignes `/`, `/planning`, `/fiches`), §5.1 (entités), §5.2 (cascades), §5.3 (identifiants), §5.4 et §5.5 (migrations, règles permanentes), §5.6 (partie synchronisation : `merge.ts`, version de schéma, réparation des liens), §6.2 (format d'import), §6.3 (carte « Demander conseil à Claude »), §7.3 (dates et heures), §7.4, §7.9 (recette « ajouter une entité »), §9.4 (mouvement), §10.5 (idées 3 et 8), §11, §12 (lignes P2-M18, P2-M19), §12.1, §13 (décisions du 2026-11-29 et du 2026-11-30), §14 (Q17).
3. Code : src/lib/schemas.ts, src/store/ (data.ts, operations.ts, migrations.ts, useAppStore.ts), src/features/account/ (merge.ts, conflictView.ts, cloudSync.ts : seulement pour y brancher la nouvelle collection), src/features/importer/ (importFormat.ts, chatContext.ts, coach.ts), src/features/revisions/ (revisions.ts, RevisionRow, ReviewToggle), src/app/pages/HomePage.tsx, src/app/Layout.tsx et navigation.ts, src/lib/stats.ts, src/ui/ (AnimatedBars, AnimatedRing, ProgressBar, Stagger, tokens), src/features/agenda/ (seulement si tu y affiches du temps).
4. docs/prompts-et-consignes/01-consigne-projet-claude.md et docs/examples/ (seulement si le format d'import change).

# OBJECTIF (ligne P2-M18 de §12, avec les mots de Romain)
Mesurer le temps réellement passé à réviser, avec un chronomètre simple, façon Focus Tree.
- **Chronomètre** : choisir une matière, puis une fiche ou un chapitre (facultatif), et un type d'activité (cours, exercices, fiche, entraînement) ; démarrer, mettre en pause, reprendre, arrêter. Utilisable d'une main sur téléphone.
- **Saisie manuelle** si Romain a oublié de lancer le chronomètre : date, durée, matière, fiche ou chapitre, type. Une session se corrige et se supprime.
- **Le temps alimente** : le graphique « Cette semaine » (minutes par jour, `AnimatedBars`), le temps par matière, le temps passé sur une fiche ou un chapitre, un bilan de la semaine, et la carte « Demander conseil à Claude » (`coach.ts` : section « temps chronométré » à ajouter, testée ligne à ligne ; P2-M17 l'avait annoncé).
- **Nouvelle collection `studySessions`** : `id`, `date` (`YYYY-MM-DD`), `start` (`HH:mm`), `durationMin` (entier, minutes), `subjectId`, `ficheId?` ou `chapterId?` (jamais les deux), `type`. Collection vide au départ, nouvelle `SCHEMA_VERSION` 10, étape dans `migrate`, test.
- **Le chronomètre en cours** vit dans une clé à part, `dashboard-cours:timer` (heure de départ en millisecondes, temps déjà écoulé avant pause, matière, cible, type), HORS du store, hors des exports et hors de la synchronisation, comme `dashboard-cours:theme`. Il survit à la fermeture de l'onglet et au rechargement ; le temps se calcule toujours depuis l'horloge (jamais avec un compteur d'intervalle, que iOS fige en arrière-plan). À l'arrêt, il est converti en une session (date, début, durée) selon §7.3.

Critères d'acceptation :
1. Un chronomètre lancé survit à un rechargement de la page et au retour sur l'app ; pause et reprise ne perdent pas de temps.
2. Une session saisie à la main apparaît dans « Cette semaine », dans le temps par matière et dans le bilan.
3. Aucune heure de début ou de fin de révision n'est AFFICHÉE (les durées seulement) : c'est la règle de P2-M17, à respecter même si `start` est stocké.
4. Migration 10 testée ; `frozenBackup.test.ts` vert (ajoute `studySessions` à `ADDED_AFTER_V1` dans ce test, c'est prévu pour une collection ajoutée) ; ancien export (sans `studySessions`) toujours accepté.
5. Fusion entre appareils : deux appareils qui ajoutent chacun une session ne se gênent jamais (aucun conflit) ; test de fusion ajouté ; un appareil resté en version 9 face à un compte en version 10 reste en pause (`app-outdated`, déjà prévu).
6. Utilisable d'une main à 390 px, dans les deux thèmes ; mouvement réduit respecté ; aucun défilement horizontal.
7. npm run lint, npm run test, npm run build verts ; JS initial surveillé (758 kB après P2-M17).

# HORS PÉRIMÈTRE
- Niveaux de maîtrise (P2-M19) : ne les commence pas.
- Pas de jeu ni d'arbre à faire pousser (voir question 1). Pas de notification ni de son. Pas de nouvelle dépendance, pas de refonte graphique.
- Ne supprime PAS : `planner.ts`, `revisionTasks`, `pass`, préférences du planificateur, `weekLoad` s'il te sert (sinon tu peux le remplacer, avec ses tests).
- Ne touche à `src/features/account/` que pour brancher `studySessions` (règles de fusion, libellés de conflit, réparation des liens) et sauf bug bloquant que tu signales. Aucun changement du SQL du serveur (le document est un `AppData` entier).

# DÉCISIONS ET QUESTIONS
- Déjà décidé : §13 du 2026-11-29 (temps mesuré, remplace le mode séance P2-M12) ; Q17 (« révisée N fois » pourra compter aussi le temps) ; P2-M17 (aucune heure de révision affichée).
- À trancher dans ton plan, chacune avec ta recommandation (pose-les dans le plan, une seule vraie question à Romain si c'est vraiment bloquant) :
  1. « Façon Focus Tree » : ma recommandation est un chronomètre sobre avec un anneau de progression (`AnimatedRing`), SANS arbre ni gamification. À confirmer à Romain en UNE question courte si tu doutes.
  2. Où vit le chronomètre ? Ma suggestion : une carte « Chronomètre » dans Aujourd'hui (démarrage en deux touches : matière puis type) ET une barre discrète visible sur tous les écrans tant qu'il tourne (au-dessus de la barre du bas sur téléphone), avec pause et arrêt. Une page dédiée seulement si la carte devient trop chargée.
  3. Que devient une session qui franchit minuit ? Ma suggestion : la session garde la date et l'heure de départ (une seule session), la durée est entière ; le graphique l'attribue au jour du départ.
  4. Arrêter une session sur une fiche ou un chapitre : coche-t-on aussi « révisée aujourd'hui » (`setReviewed`) ? Ma suggestion : proposer un bouton « Cocher aussi comme révisée », jamais automatique.
  5. Suppression en cascade : supprimer une matière supprime ses sessions (comme ses fiches) ; supprimer une fiche ou un chapitre garde la session et retire seulement le lien (`ficheId` / `chapterId`). Les liens morts après fusion sont réparés comme les autres (`repairReferences`).
  6. Le « bloc révision » (« fiche X, 30 min ») de la ligne §12 : ma lecture est « les sessions du jour affichées en lignes simples, sans heure », dans Aujourd'hui et dans la vue Jour de l'Agenda (une ligne « Temps révisé : 1 h 20 »), sans jamais dessiner de bloc horaire dans la grille. À confirmer.
  7. Types d'activité : `cours`, `exercices`, `fiche`, `entrainement`, avec libellés français ; une session sans fiche ni chapitre est permise (matière seule).
- Vérifie aussi : un chronomètre oublié pendant des heures (plafond de sécurité proposé à l'arrêt, ex. au-delà de 4 h demander confirmation), une horloge qui recule (ignorer la valeur négative), deux onglets ouverts (un seul chronomètre, l'autre onglet le voit via l'événement `storage`).

# RÈGLES SUR LES DONNÉES (permanentes, §5.5)
- Ne jamais changer STORAGE_KEY (dashboard-cours:v1) ni l'adresse de production.
- Nouvelle collection = `AppData`, `COLLECTION_KEYS`, `createEmptyData`, opérations pures, schéma d'import (`importPayloadSchema`), `buildExport`, `applyImport`, `checkReferences`, `merge.ts` (scope, jamais de conflit sur un ajout), `conflictView.ts`, `repairReferences`, et `buildChatContext` si utile (§5.5, §7.9). Nouvelle SCHEMA_VERSION 10 + étape dans `migrate` + test ; ne jamais supprimer d'ancienne étape. N'AJOUTE RIEN aux anciennes données dans `migrate` : P2-M17 a montré que cela casse le test figé.
- src/test/fixtures/v1-backup.json est figé : `frozenBackup.test.ts` reste vert ; s'il casse, corrige le code, jamais la sauvegarde.
- `dashboard-cours:timer` : clé à part, hors du store, hors des exports, hors de la synchronisation ; elle ne change pas STORAGE_KEY. Le timer est propre à chaque appareil : on ne peut pas le démarrer sur le téléphone et l'arrêter sur le PC (à écrire dans le guide pour Romain).
- Le format d'import change (nouvelle liste `studySessions`) : schéma d'import, docs/examples, `01-consigne-projet-claude.md` à jour (Claude n'a pas à produire de session, sauf à la demande de Romain ; dis-le dans la consigne).
- Aucune donnée de test en production ; jamais de vraies données dans le dépôt.

# PLAN PAR ÉTAPES (un commit par étape, logique pure et tests avant l'interface)
Étape 0, CADRAGE (aucun code) : plan court en français simple (réponses aux questions ci-dessus, liste des écrans et tests touchés, risques), puis ATTENDS le « ok » de Romain.
Étape 1 : données et logique pure : schéma `studySession`, collection, migration 10 et test, opérations (ajouter, corriger, supprimer, cascades), import / export, règle de fusion et réparation des liens avec leurs tests ; `frozenBackup` vert.
Étape 2 : logique du chronomètre, pure et testée (démarrer, pause, reprise, arrêt, conversion en session, minuit, horloge qui recule, plafond), clé `dashboard-cours:timer`, et chiffres des graphiques (minutes par jour de la semaine, par matière, par fiche ou chapitre, bilan de la semaine) dans `src/lib` ou `src/features/<domaine>`.
Étape 3 : interface : carte Chronomètre dans Aujourd'hui, barre visible sur tous les écrans, saisie manuelle, liste et correction des sessions, graphique « Cette semaine », temps par matière et par fiche ; tests de parcours.
Étape 4 : bilan de la semaine et carte « Demander conseil à Claude » (section « temps chronométré », textes testés ligne à ligne) ; temps affiché sur les fiches et les chapitres ; ligne « Temps révisé » du jour.
Étape 5 : vérification dans Chromium (390 px iPhone 13 émulé, 1280 px, deux thèmes, mouvement réduit ; avance l'horloge de la page pour tester le chronomètre, recharge la page en cours de chronomètre), captures regardées ; documentation.

# CRITÈRES ET VÉRIFICATIONS
- lint, test, build : une ligne chacun. JS initial surveillé.
- Liste claire de ce que seul Romain peut vérifier : vrai iPhone, le chronomètre pendant que l'écran se verrouille, la sensation d'usage d'une main, ses vraies matières et fiches.

# GIT
- Nouvelle branche basée sur `main`. Un commit par étape (message court, impératif, en anglais). Pousse la branche et ouvre une PR vers `main` (exception de CLAUDE.md pour les sessions cloud), SANS merger : Romain teste l'aperçu Vercel (en important sa sauvegarde JSON ; l'aperçu a une autre adresse, donc des données vides au départ) puis demande le merge. Dans la description de la PR : ce qui change, ce qui n'est pas vérifié, ce que Romain doit regarder.

# DOCUMENTATION EN FIN DE MISSION
- §12 : statut et commits de P2-M18 ; §3.2 (Aujourd'hui, fiche, chapitre, Agenda) ; §5.1, §5.2, §5.4 (version 10) ; §5.6 (règle de fusion) ; §6.2 et §6.3 ; §7.3 (le chronomètre et la clé `dashboard-cours:timer`) ; §11 ; §13 ; §14 ; §16 journal ; docs/conception-resume.md (carte du code, chiffres, état).
- package.json : reste en 2.4.0-pre (2.4.0 à la livraison de la V2.4, avec P2-M19).
- Range ce prompt dans docs/prompts-et-consignes/14-prompt-m18-chronometre.md, ajoute-le à l'index du README du dossier, et écris un guide court pour Romain (par exemple 15-chronometre.md : démarrer, pause, oubli, limites du timer par appareil, ce qu'il faut vérifier sur l'iPhone).

# COMPTE RENDU FINAL (une ligne par point)
Ce qui est fait ; lint / test / build ; frozenBackup ; migration ; fusion ; vérification navigateur ; ce qui n'est pas vérifié ; ce que Romain doit regarder sur son iPhone ; prochaine décision (P2-M19, niveaux de maîtrise).
