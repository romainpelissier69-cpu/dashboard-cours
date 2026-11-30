# Archive : prompt de la mission P2-M17 (V2.4, révisions sans horaires)

> Prompt collé tel quel dans la session Claude Code du 2026-11-30. Résultat et décisions : conception §12, §13, §16 ; ce que Romain voit dans l'app : conception §3.2.

Mission M17 V2.4

Premier geste : applique ce titre à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M17 V2.4 » et continue sans attendre.

# RÉGLAGE DE LA SESSION
- Modèle : Sonnet 5.5. Effort : élevé (conception §12.1 : retrait transversal du planificateur de l'interface, beaucoup de tests à réécrire, aucune donnée perdue).
- Où : cloud. Tu vérifies toi-même dans Chromium (Playwright préinstallé) à 390 px (appareil « iPhone 13 » émulé) et à 1280 px, dans les deux thèmes, mouvement réduit compris. Romain vérifie ensuite sur son iPhone.

# CONTEXTE
- Romain ne peut pas tenir des horaires fixes de révision (décision du 2026-11-29, §13). On retire de l'interface les séances planifiées et leurs horaires ; on les remplace par des fiches à cocher. Le planificateur, `revisionTasks` et les préférences du planificateur RESTENT dans le code, les données et l'import (anciens exports acceptés) : on ne supprime aucune donnée (§5.5).
- Base de la branche : regarde si les commits de P2-M16 (export .ics, Agenda téléphone, « Make the app installable… ») sont dans `origin/main`. Si oui, crée ta branche depuis `main`. Sinon, crée-la depuis `claude/agenda-mobile-pwa-cd03d9` (PR n° 12, qui contient P2-M15, PR n° 11) et dis-le dans la description de ta PR (« Contient P2-M15 et P2-M16 : merger les PR n° 11 et n° 12 d'abord »).
- P2-M17 sort AVEC P2-M18 (chronomètre) : sans lui, les graphiques de temps restent vides. Ne merge rien. Dans la description de la PR, écris « Ne pas merger avant P2-M18 sauf décision de Romain ».
- Romain n'est pas développeur et dicte souvent à la voix : explique simplement, une seule question courte à la fois, toujours avec ta recommandation.

# À LIRE (dans cet ordre)
1. CLAUDE.md, puis docs/conception-resume.md.
2. docs/conception.md : §3.2 (lignes `/`, `/planning`, `/matieres`, `/fiches`), §5.1 (entités), §5.4 et §5.5 (migrations, règles permanentes), §5.6 (seulement la partie synchronisation : `merge.ts`, version de schéma), §6.1 (planificateur, avec l'avertissement ⚠ : on ne le supprime pas), §6.3 (contrat avec le chat Claude), §7.4, §11, §12 (lignes P2-M17, P2-M18, P2-M19), §12.1, §13 (décisions du 2026-11-29), §14 (Q17 et Q20).
3. Code : src/app/pages/HomePage.tsx (+ test), src/features/planner/ (PlanningPage, TaskRow, WeekChart, planner.ts, usePlanGenerator, tests), src/features/importer/coach.ts (carte « Demander conseil à Claude »), src/features/fiches/ (statut, « Révisée aujourd'hui »), src/features/chapters/, src/lib/schemas.ts (fiche, chapitre, `lastReviewedAt`, `revisionTaskSchema`), src/store/operations.ts et migrations.ts, src/features/account/merge.ts (règles par champ, ligne `lastReviewedAt`), src/lib/stats.ts (chiffres des graphiques).
4. docs/prompts-et-consignes/01-consigne-projet-claude.md et docs/examples/ (seulement si tu touches au format d'import).

# OBJECTIF (ligne P2-M17 de §12, avec les mots de Romain)
Ne plus afficher aucune heure de révision ; réviser = cocher des fiches.
- **Aujourd'hui** : « Révisions du jour » devient une liste de fiches à cocher (fait / à faire), SANS heure. Disparaissent : séances prévues ou non faites, « 2 h prévues », l'alerte « Surcharge », le bandeau « données changées / Régénérer maintenant ». Restent : « Prochaines échéances » et « À revoir », les devoirs.
- **Planning** : seulement les **2 prochains DS** (glissants : dès qu'un DS est passé, le suivant entre ; avec un DS chaque lundi, cela fait 8 à 14 jours) et, pour chacun, les **fiches à faire** (par chapitres ou fiches de l'échéance), sans heure ni tâche. Plus de séances jusqu'en mai 2027, plus de bouton « Générer ». Un DS sans programme précisé affiche « programme à préciser ». Types comptés comme DS : DS, composition, bac blanc (les petites évaluations n'entrent pas ; hypothèse à confirmer à Romain, Q20).
- **Cocher une fiche** (ou un chapitre) la marque révisée : `lastReviewedAt` = aujourd'hui, comme « Révisée aujourd'hui » le fait déjà.
- **Les « passes » (1re, 2e, 3e) disparaissent de l'interface** : chaque fiche affiche « révisée N fois » (nombre de coches). Champ optionnel ajouté (ex. `reviewCount?: number` sur les fiches et les chapitres), migration testée ; `pass` et `revisionTasks` restent dans les anciennes données.
- **Carte « Demander conseil à Claude »** (`coach.ts`) : plus de séances « manquées » ni de « planning », remplacés par les fiches cochées (le temps chronométré viendra avec P2-M18). Textes testés ligne à ligne.
- Option (seulement si simple) : un indice d'urgence par matière (poids du DS × proximité × maîtrise), sans horaire. Si cela complique, ne le fais pas et note-le comme idée.

Critères d'acceptation :
1. Aucune heure de révision affichée nulle part (Aujourd'hui, Planning, Agenda, fiches, carte « Demander conseil »). L'Agenda ne montre plus de séances de révision et le filtre « Révisions » disparaît ; les événements, échéances, devoirs et cours restent.
2. Cocher une fiche la marque révisée avec sa date et incrémente « révisée N fois ». Décocher le même jour annule proprement (date et compteur).
3. Import d'un ancien export (avec `revisionTasks`, `pass`) toujours accepté ; données conservées ; `frozenBackup.test.ts` vert ; migration testée.
4. Planning : exactement les 2 prochains DS (types DS, composition, bac blanc), leurs fiches à faire, « programme à préciser » si besoin ; liste vide expliquée par un état vide avec action.
5. Lisible et utilisable d'une main à 390 px, dans les deux thèmes ; aucun défilement horizontal.
6. npm run lint, npm run test, npm run build verts.

# HORS PÉRIMÈTRE
- Chronomètre (P2-M18), niveaux de maîtrise (P2-M19) : ne les commence pas. Ne touche pas à `src/features/account/` sauf pour la règle de fusion du nouveau champ (voir ci-dessous) et sauf bug bloquant que tu signales.
- Ne supprime PAS : `planner.ts`, `revisionTasks`, `RevisionTask`, les préférences du planificateur, le format d'import des séances. On les retire seulement de l'interface (les anciens tests du planificateur restent verts).
- Pas de nouvelle dépendance, pas de refonte graphique.

# DÉCISIONS ET QUESTIONS
- Déjà décidé : §13 du 2026-11-29 ; Q17 (« révisée N fois ») ; Q20 (2 prochains DS glissants).
- À trancher dans ton plan, avec ta recommandation :
  - Quelles fiches apparaissent dans « Révisions du jour » ? Ma suggestion : les fiches du programme des 2 prochains DS qui ne sont pas encore révisées aujourd'hui, les moins maîtrisées (statut « à revoir ») d'abord, puis les plus proches du DS, au plus une dizaine, avec « Voir tout » vers le Planning.
  - Le compteur « révisée N fois » compte-t-il une coche par jour (recommandé : une fois par jour au plus) ou chaque coche ?
  - Un seul numéro de schéma : le prochain est 9. P2-M18 prendra donc 10 : corrige la ligne P2-M18 de §12 (« 9 si rien ne la change avant » devient « 10 »).
- Vérifie dans `merge.ts` la règle du nouveau champ de compteur : deux appareils peuvent cocher la même fiche (recommandation : garder le maximum, sans conflit). Vérifie aussi `cloudSync.ts` : un appareil resté en version 8 face à des données en version 9 doit afficher « app-outdated » (déjà prévu) et ne rien écraser. Ajoute le test de fusion.

# RÈGLES SUR LES DONNÉES (permanentes, §5.5)
- Ne jamais changer STORAGE_KEY (dashboard-cours:v1) ni l'adresse de production.
- Changement de forme persistée = nouvelle SCHEMA_VERSION (9) + étape dans migrate + test ; ne jamais supprimer d'ancienne étape ; champ ajouté optionnel ; collection ajoutée vide. Copie brute avant migration (déjà en place).
- src/test/fixtures/v1-backup.json est figé : frozenBackup.test.ts reste vert ; s'il casse, corrige le code.
- Si le format d'import change (nouveau champ importable) : schéma d'import, docs/examples et consigne du Projet Claude (01-consigne-projet-claude.md) à jour. Sinon, ne touche pas au format.
- Aucune donnée de test en production ; jamais de vraies données dans le dépôt.

# PLAN PAR ÉTAPES (un commit par étape, logique pure et tests avant l'interface)
Étape 0, CADRAGE (aucun code) : plan court en français simple (réponses aux questions ci-dessus, liste des écrans et tests touchés, risques), puis ATTENDS le « ok » de Romain.
Étape 1 : données et logique pure : `reviewCount`, migration 9 et test, opérations « cocher / décocher une révision », règle de fusion, fonctions pures « 2 prochains DS » et « fiches à faire du jour » avec tests ; `frozenBackup` vert.
Étape 2 : Aujourd'hui : liste de fiches à cocher, retrait des séances, de « 2 h prévues », de « Surcharge » et du bandeau de régénération ; tests de parcours réécrits.
Étape 3 : Planning : 2 prochains DS et leurs fiches ; retrait du générateur de l'interface ; Agenda sans séances ni filtre « Révisions » ; fiche : « révisée N fois » à la place des passes ; tests réécrits.
Étape 4 : carte « Demander conseil à Claude » (fiches cochées à la place des séances) avec tests ligne à ligne ; import d'un ancien export vérifié.
Étape 5 : vérification dans Chromium (390 px iPhone 13 émulé, 1280 px, deux thèmes, mouvement réduit), captures regardées ; documentation.

# CRITÈRES ET VÉRIFICATIONS
- lint, test, build : une ligne chacun. JS initial surveillé (778 kB après P2-M16).
- Liste claire de ce que seul Romain peut vérifier : vrai iPhone, ses vraies fiches et DS, comptage des DS (la composition et le bac blanc comptent-ils ?), sensation d'usage des coches.

# GIT
- Nouvelle branche (celle imposée par la session, ou par exemple v2-4-revisions), basée comme indiqué dans CONTEXTE. Un commit par étape (message court, impératif, en anglais). Pousse la branche et ouvre une PR vers main (exception de CLAUDE.md pour les sessions cloud), sans merger.

# DOCUMENTATION EN FIN DE MISSION
- §12 : statut et commits de P2-M17 (et correction du numéro de schéma de P2-M18) ; §3.2 (écrans Aujourd'hui, Planning, Agenda, fiches) ; §6.1 (note : planificateur retiré de l'interface) ; §11 (n° 5, 9 si concernés) ; §13 ; §14 (Q17 et Q20 : confirmation de Romain) ; §16 journal ; docs/conception-resume.md.
- package.json : version 2.4.0-pre (2.4.0 à la livraison de la V2.4, avec M18 et M19).
- Range ce prompt dans docs/prompts-et-consignes/13-prompt-m17-revisions.md, ajoute-le à l'index du README du dossier, et mets à jour docs/prompts-et-consignes/02-prompts-du-soir.md si un prompt parle encore de « générer le planning » ou de séances.

# COMPTE RENDU FINAL (une ligne par point)
Ce qui est fait ; lint / test / build ; frozenBackup ; migration ; vérification navigateur ; ce qui n'est pas vérifié ; ce que Romain doit regarder sur son iPhone ; prochaine décision (P2-M18, chronomètre).
