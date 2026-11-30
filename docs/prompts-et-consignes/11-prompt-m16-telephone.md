# Archive : prompt de la mission P2-M16 (V2.3, téléphone)

> Prompt collé tel quel dans la session Claude Code du 2026-11-30. Résultat et décisions : conception §12, §13, §16 ; guide d'utilisation : [`12-telephone.md`](12-telephone.md).

Mission M16 V2.3

Premier geste : applique ce titre à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M16 V2.3 » et continue sans attendre.

# RÉGLAGE DE LA SESSION
- Modèle : Sonnet 5.5. Effort : moyen (conception §12.1 : mise en page adaptative).
- Où : cloud. Tu vérifies toi-même dans Chromium (Playwright préinstallé) à 390 px, avec l'appareil « iPhone 13 » émulé de Playwright et à 1280 px, dans les deux thèmes. Romain vérifie à la fin sur son vrai iPhone.

# CONTEXTE
- V2.2 : P2-M14 est en production. P2-M15 (synchronisation automatique) est codée et vérifiée dans Chromium, PR n° 11 ouverte, PAS encore mergée : Romain doit encore l'essayer sur deux appareils. Branche : claude/pensive-volta-vnm9dn.
- Donc : crée ta branche À PARTIR DE claude/pensive-volta-vnm9dn (pas de main), pour avoir la documentation et la version à jour. Avant de finir, si cette branche a bougé (correctifs après les essais de Romain), intègre-la dans la tienne (merge, pas de rebase).
- Ne modifie pas le code de synchronisation (src/features/account/) sauf bug bloquant, que tu signales à Romain.
- Romain n'est pas développeur et dicte souvent à la voix : explique simplement, une seule question courte à la fois, toujours avec ta recommandation.

# À LIRE (dans cet ordre)
1. CLAUDE.md, puis docs/conception-resume.md.
2. docs/conception.md : §3.2 (ligne /agenda), §4.5 (PWA), §5.6 (seulement pour savoir que la synchronisation existe), §7.4, §9.6 (coque et responsive), §10.1 (gestes du planning interactif), §10.2 (Agenda, .ics), §11 (n° 11 et 12), §12 (lignes P2-M16 et P2-M17), §12.1, §14 (Q3).
3. Code : src/features/agenda/ (AgendaPage, vues semaine et mois, agenda.ts), src/features/schedule/ (WeekGrid, gridActions : gestes), src/app/Layout.tsx, vite.config.ts (manifest PWA), index.html, public/ (icônes).
4. docs/prompts-et-consignes/10-synchronisation.md, partie 4 (Brevo : code à 6 chiffres).

# OBJECTIF (ligne P2-M16 de §12)
Agenda semaine et mois repensés pour le téléphone, installation sur l'écran d'accueil, export .ics et lien avec le calendrier iPhone (§14 Q3) ; à partir d'ici, tout nouvel écran se dessine mobile d'abord.
Critères d'acceptation :
1. Aucun défilement horizontal à 390 px, ni de la page ni dans l'Agenda : semaine et mois lisibles sans défiler sur le côté.
2. Gestes tactiles fiables dans l'Agenda : toucher pour ouvrir, appui long pour le menu, et balayage pour changer de semaine ou de mois si tu le proposes ; aucun geste ne déclenche d'action non voulue quand on fait défiler la page.
3. L'app s'installe proprement sur l'écran d'accueil de l'iPhone (manifest, icônes, apple-touch-icon, couleur de la barre d'état, plein écran, zones sûres) ; un guide court explique comment (Safari → Partager → Sur l'écran d'accueil).
4. Export .ics : un fichier généré localement (aucun serveur) avec les échéances, les événements et les devoirs, importable dans Calendrier sur iPhone. Logique pure testée : format RFC 5545, échappements, lignes repliées à 75 octets, fuseau Europe/Paris, événements récurrents, journées entières.
5. npm run lint, npm run test et npm run build verts ; frozenBackup.test.ts vert ; aucune donnée locale perdue.

# HORS PÉRIMÈTRE
- Révisions sans horaires (P2-M17) et chronomètre (P2-M18) : ne touche ni au Planning ni aux séances.
- Pas d'abonnement à un calendrier en ligne (adresse « webcal » mise à jour toute seule) : il faudrait un serveur public. Note-le comme idée pour plus tard.
- Pas de changement du store ni des schémas, sauf nécessité justifiée.

# DÉCISIONS ET QUESTIONS
- Déjà décidé : export .ics oui (Q3, fichier généré localement) ; mobile d'abord ; tokens et composants de src/ui ; deux thèmes ; animations en transform et opacity seulement, mouvement réduit respecté ; survol réservé aux pointeurs précis.
- À trancher dans ton plan, avec ta recommandation :
  - Vue semaine sur téléphone : 7 colonnes compactes, 3 jours glissants, ou liste jour par jour ?
  - Vue mois : points de couleur avec la liste du jour touché en dessous, ou autre ?
  - .ics : quels éléments (les séances du planificateur disparaissent de l'interface en P2-M17 : je recommande de ne pas les inclure), quelle période (à venir seulement ?), un seul fichier ou un par matière ?
  - Connexion dans l'app installée : elle passe par le code à 6 chiffres, donc par Brevo (à faire par Romain, guide 10, partie 4). Vérifie que le parcours « code » fonctionne dans une PWA installée (normalement rien à coder) et dis à Romain ce qu'il doit faire.

# RÈGLES SUR LES DONNÉES (permanentes, §5.5)
- Ne jamais changer STORAGE_KEY (dashboard-cours:v1) ni l'adresse de production.
- Changement de forme persistée = nouvelle SCHEMA_VERSION + étape dans migrate + test ; ne jamais supprimer d'ancienne étape ; champ ajouté optionnel ; collection ajoutée vide.
- src/test/fixtures/v1-backup.json est figé : frozenBackup.test.ts reste vert ; s'il casse, corrige le code.
- Aucune donnée de test en production ; jamais de vraies données dans le dépôt.

# PLAN PAR ÉTAPES (un commit par étape, logique pure et tests avant l'interface)
Étape 0, CADRAGE (aucun code) : plan court en français simple (réponses aux questions ci-dessus, risques, ce que Romain devra vérifier sur son iPhone), puis ATTENDS le « ok » de Romain.
Étape 1 : export .ics : fonctions pures et tests, puis bouton dans l'Agenda.
Étape 2 : vues semaine et mois au téléphone, gestes tactiles, tests de parcours.
Étape 3 : installation sur l'écran d'accueil (manifest, balises Apple, zones sûres) et guide pour Romain : docs/prompts-et-consignes/12-telephone.md (installation, import .ics dans Calendrier, connexion par code).
Étape 4 : vérification dans Chromium (390 px, iPhone 13 émulé, 1280 px, deux thèmes, mouvement réduit), captures regardées ; documentation.

# CRITÈRES ET VÉRIFICATIONS
- lint, test, build : une ligne chacun. JS initial surveillé (760 kB après P2-M15).
- Liste claire de ce que seul Romain peut vérifier : vrai iPhone, installation, import .ics dans Calendrier, gestes au doigt.

# GIT
- Nouvelle branche créée à partir de claude/pensive-volta-vnm9dn (par exemple v2-3-telephone, ou la branche imposée par la session, mais basée sur celle-là).
- Un commit par étape. Pousse la branche ; ouvre une PR vers main dont la description commence par : « Contient P2-M15 (PR n° 11) : merger la PR n° 11 d'abord. »
- Ne merge pas.

# DOCUMENTATION EN FIN DE MISSION
- §12 : statut et commits de P2-M16 ; §16 journal ; §13 décisions ; §14 Q3 tranchée ; §11 n° 11 ; docs/conception-resume.md.
- package.json : version 2.3.0-pre (2.3.0 à la livraison de la V2.3).
- Range ce prompt dans docs/prompts-et-consignes/11-prompt-m16-telephone.md et ajoute-le, avec le guide 12, à l'index du README du dossier.

# COMPTE RENDU FINAL (une ligne par point)
Ce qui est fait ; lint / test / build ; frozenBackup ; vérification navigateur ; ce qui n'est pas vérifié ; ce que Romain doit regarder sur son iPhone ; prochaine décision (P2-M17).
