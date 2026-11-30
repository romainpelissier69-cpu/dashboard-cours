# Prompt de la mission P2-M15 — synchronisation automatique (V2.2)

Prompt collé le 2026-11-29 dans la session Claude Code « Mission M15 V2.2 » (règle « une mission = une session », conception §8.6).
Réponse de Romain au plan de cadrage : « Oui fais ça » (base de fusion dans IndexedDB avec repli sur l'historique du serveur, fusion champ par champ, synchronisation 3 s après chaque changement et à l'ouverture, au retour sur l'app, au retour du réseau et chaque minute, sans temps réel ; guide Brevo dans cette mission ; branche de la session `claude/pensive-volta-vnm9dn`).

---

Mission M15 V2.2

Premier geste : applique ce titre à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M15 V2.2 » et continue sans attendre.

# RÉGLAGE DE LA SESSION
- Modèle : Opus 5.5. Effort : élevé (jamais au-dessus). Raison : conflits de synchronisation, risque de perte de données (conception §12.1).
- Où : cloud accepté. Tu vérifies toi-même dans Chromium (Playwright préinstallé) contre un faux Supabase local qui exécute le vrai script SQL dans PGlite, comme en P2-M14 (serveur jetable dans ton dossier de travail temporaire, rien dans le dépôt). Romain ne vérifie que ce qui demande sa boîte mail ou ses vraies données.

# CONTEXTE
P2-M14 est en production (PR n° 9) : Paramètres → Compte en ligne, connexion par lien e-mail, un document AppData versionné par compte sur Supabase, envoi et récupération EXPLICITES (boutons), situations calculées par decideSync (first-upload, first-download, local-ahead, remote-ahead, diverged, other-account, app-outdated, in-sync, empty). Romain veut maintenant que ses données se synchronisent toutes seules entre ses navigateurs, sans jamais rien perdre.
Romain n'est pas développeur : il dicte souvent à la voix. Explique simplement, une seule question courte à la fois, et propose toujours une recommandation.

# À LIRE (dans cet ordre)
1. CLAUDE.md, puis docs/conception-resume.md.
2. docs/conception.md : §5.4, §5.5, §5.6 (en entier : c'est la base de cette mission), §8.4, §8.6, §11 (n° 6, 13, 17), §12 (lignes P2-M14, P2-M15, P2-M16, P2-M24), §13 (décisions du 2026-11-29), §16 (dernières lignes).
3. Code : src/features/account/ (cloudSync.ts, cloudBackend.ts, supabaseBackend.ts, syncActions.ts, AccountSection.tsx et leurs tests), src/test/pgliteSupabase.ts, docs/supabase/001-app-documents.sql, src/store/useAppStore.ts, src/store/migrations.ts.
4. docs/prompts-et-consignes/08-stockage-en-ligne.md (ce que Romain a configuré).

# OBJECTIF (ligne P2-M15 de §12)
Le navigateur reste la source d'usage (hors-ligne) ; envoi et réception du document AppData versionné ; détection et résolution des conflits (jamais d'écrasement silencieux) ; copie de sécurité avant chaque synchronisation.
Critères d'acceptation :
1. Deux navigateurs modifient chacun une fiche DIFFÉRENTE : après synchronisation, les deux modifications sont présentes des deux côtés, sans question à Romain.
2. Deux navigateurs modifient la MÊME fiche : le conflit est présenté clairement (les deux versions), Romain choisit, rien n'est perdu.
3. Hors-ligne puis reconnexion : les changements faits hors-ligne partent tout seuls au retour du réseau.
4. Une suppression faite d'un côté n'est pas « ressuscitée » par l'autre (et une suppression contre une modification = conflit présenté).
5. frozenBackup.test.ts vert ; tests des règles d'accès (rls.test.ts) verts ; aucune donnée locale perdue.

# DÉCISIONS DÉJÀ PRISES (ne pas les rediscuter)
- Supabase, un document AppData par compte, écriture par save_document(expected_revision, …) refusée si le compte a changé (revision_conflict), 5 versions précédentes gardées par le serveur (app_document_history), sécurité par ligne testée.
- STORAGE_KEY et SCHEMA_VERSION inchangés sauf nécessité justifiée ; l'état de synchronisation vit dans des clés à part (dashboard-cours:sync, dashboard-cours:backup-before-sync), hors du store et hors des exports.
- Jamais d'écrasement silencieux ; copie brute avant tout remplacement local ; l'envoi vers un autre compte reste bloqué (other-account) ; un navigateur vide n'envoie jamais sur un compte qui a des données.
- Pas de nouvelle dépendance sans accord de Romain (supabase-js et pglite sont déjà acceptés).

# QUESTIONS À TRANCHER DANS TON PLAN (avec ta recommandation)
- Quand synchroniser : après chaque modification (avec un délai, par exemple 2 à 5 s), à l'ouverture, au retour au premier plan, au retour du réseau ? Temps réel (Supabase Realtime) ou simple relecture à ces moments ?
- Fusion : je recommande une fusion à trois voies par élément (par id, collection par collection, plus les réglages champ par champ), avec comme base la version du dernier échange. Où prendre la base : copie locale (attention au quota d'environ 5 Mo du localStorage) ou version gardée par le serveur (app_document_history à la révision du lien, ce qui demande peut-être une fonction SQL de lecture et son test d'isolation) ? Que faire si la base n'est plus disponible (plus de 5 versions d'écart) ?
- Liens entre éléments après fusion (une fiche gardée dont la matière a été supprimée de l'autre côté) : checkReferences existe déjà dans importFormat.ts.
- Interface des conflits : un écran ou une fenêtre qui liste les éléments en conflit avec les deux versions et un choix par élément ; indicateur discret de l'état (à jour, envoi en cours, hors-ligne, conflit à régler) visible hors de Paramètres, mobile d'abord.
- Code à 6 chiffres dans l'e-mail : bloqué par le service d'e-mail gratuit de Supabase (connexion par lien seulement). Le code est nécessaire pour l'app installée sur iPhone (V2.3). Dis si un SMTP gratuit (Brevo, Resend) doit être branché dans cette mission ou en P2-M16 ; ce n'est pas du code, c'est un guide pour Romain.

# RÈGLES SUR LES DONNÉES (permanentes, §5.5)
- Ne jamais changer STORAGE_KEY (dashboard-cours:v1) ni l'adresse de production.
- Changement de forme persistée = nouvelle SCHEMA_VERSION + étape dans migrate + test ; ne jamais supprimer d'ancienne étape ; champ ajouté optionnel ; collection ajoutée vide.
- Copie brute avant toute migration et toute synchronisation qui remplace des données locales.
- src/test/fixtures/v1-backup.json est figé : frozenBackup.test.ts reste vert ; s'il casse, corrige le code.
- Tout changement du script SQL : nouveau fichier docs/supabase/002-….sql (ne jamais réécrire 001, Romain l'a déjà exécuté), test d'isolation à jour, et étapes pour Romain (à exécuter dans les deux projets).
- Aucune donnée de test en production ; jamais de vraies données dans le dépôt.

# PLAN PAR ÉTAPES (un commit par étape, logique pure et tests avant l'interface)
Étape 0, CADRAGE (aucun code) : plan court en français simple (réponses aux questions ci-dessus, risques, retour arrière, ce que Romain devra faire lui-même), puis ATTENDS le « ok » de Romain.
Étape 1 : fusion à trois voies pure (src/features/account/), conflits, suppressions, réglages, liens cassés ; tests nombreux (dont la sauvegarde figée).
Étape 2 : lecture de la base (et SQL 002 si besoin, avec test d'isolation PGlite) ; boucle de synchronisation testable (horloge et backend simulés) : envoi différé, réessai sur revision_conflict par fusion, hors-ligne puis reconnexion.
Étape 3 : interface : indicateur d'état, résolution des conflits, Paramètres → Compte en ligne mis à jour ; deux thèmes, 390 et 1280 px, mouvement réduit respecté.
Étape 4 : vérification de bout en bout dans Chromium contre le faux Supabase (deux navigateurs, fiches différentes, même fiche, suppression, hors-ligne puis reconnexion), captures regardées ; guide pour Romain mis à jour (08 ou nouveau fichier).

# CRITÈRES ET VÉRIFICATIONS
- npm run lint, npm run test, npm run build verts (une ligne chacun).
- JS initial surveillé (735 kB avant la mission ; le client Supabase reste chargé à la demande).
- Liste claire de ce que seul Romain peut vérifier (vrai compte, vraies données, deux vrais appareils).

# GIT
Branche dédiée (par exemple v2-2-synchro) ; tu es autorisé à la pousser ; un commit par étape ; pull request vers main ; ne merge que si Romain le demande, après sa sauvegarde (§8.4). Si main a bougé, intègre main dans ta branche avant de merger.

# DOCUMENTATION EN FIN DE MISSION
- §12 : P2-M14 → « fait » (production, premier envoi réel fait par Romain) ; P2-M15 → statut et commits. §16 journal, §13 décisions, §5.6 mis à jour, §11 si une limite change. docs/conception-resume.md.
- package.json : version 2.2.0 à la livraison de la V2.2 (P2-M15 terminée).
- Range ce prompt dans docs/prompts-et-consignes/09-prompt-m15-synchronisation.md et ajoute-le à l'index du README du dossier.

# COMPTE RENDU FINAL (une ligne par point)
Ce qui est fait ; lint / test / build ; frozenBackup ; isolation ; vérification navigateur ; ce qui n'est pas vérifié ; ce que Romain doit regarder (deux appareils) ; prochaine décision (début de P2-M16, téléphone).
