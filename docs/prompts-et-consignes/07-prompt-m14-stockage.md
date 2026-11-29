# Prompt de la mission P2-M14 — stockage en ligne et comptes (V2.2)

Prompt collé le 2026-11-29 dans la session Claude Code « Mission M14 V2.2 » (règle « une mission = une session », conception §8.6).
Réponses de Romain au plan de cadrage : session cloud (Claude fait les tests lui-même), branche `v2-2-stockage`, dépendances et deux projets Supabase selon la recommandation de Claude.

---

Mission M14 V2.2

Premier geste : applique ce titre à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M14 V2.2 » et continue sans attendre.

## RÉGLAGE DE LA SESSION (à choisir avant de coller)
- Modèle : Opus 5.5. Effort : élevé (jamais au-dessus). Raison : sécurité des comptes, règles d'accès, migration des données de Romain sans aucune perte (conception §12.1).
- Où : sur le PC Windows de Romain (pour vérifier l'interface et la connexion dans un vrai navigateur). Pas en cloud pour cette mission.

## CONTEXTE
Dashboard Cours est une PWA React 18 + TypeScript + Vite + Zustand persist, hébergée sur Vercel (https://dashboard-cours.vercel.app, Vercel déploie `main`). Aujourd'hui, toutes les données de Romain (élève de Terminale) vivent dans le localStorage de son navigateur (clé `dashboard-cours:v1`, `SCHEMA_VERSION` 8). Romain veut en tout premier que ses données soient stockées en ligne avec connexion, pour les retrouver sur plusieurs ordinateurs et navigateurs, puis sur téléphone (V2.3). L'app peut être partagée plus tard à 2 ou 3 amis : plusieurs comptes dès le départ, un espace totalement isolé par utilisateur.

## À LIRE (dans cet ordre, rien d'autre sans besoin)
1. CLAUDE.md
2. docs/conception-resume.md
3. docs/conception.md : §0 (mode d'emploi), §4 (architecture, PWA), §5 en entier (modèle de données, persistance, migrations, protection des données, §5.4 et §5.5), §6.2 et §6.3 (import/export), §7 (règles de code), §8.4 (mise en production), §8.6 (missions), §11 (dette technique), §12 (lignes P2-M14, P2-M15, P2-M16, P2-M23, P2-M24, P2-M10 : elles dépendent toutes du stockage), §13 (décisions), §14 (Q15, Q16, Q18), §16 (journal).
4. src/store/ (data.ts, migrations, useAppStore, operations), src/lib/backup.ts, src/lib/schemas.ts, src/test/frozenBackup.test.ts et sa fixture.

## OBJECTIF (ligne de §12, mots de Romain)
Stockage en ligne et comptes : choix du service (§14 Q15, recommandation Supabase), connexion sans mot de passe, plusieurs comptes dès le départ (Romain et 2 ou 3 amis, un espace isolé par utilisateur), règles de sécurité, secrets hors du dépôt ; envoi des données locales de Romain vers son compte sans perte (export de sauvegarde avant, copie brute avant migration).

Critères d'acceptation de §12 :
1. Un compte vide retrouve les données envoyées depuis un autre navigateur.
2. Un second compte ne voit rien du premier (test automatisé des règles d'accès).
3. Données locales intactes ; `frozenBackup.test.ts` vert.
4. Plan de cadrage validé par Romain avant de coder.

## PÉRIMÈTRE
Dans cette mission (P2-M14) : comptes, connexion, stockage en ligne d'un document `AppData` par utilisateur, règles de sécurité, premier envoi des données locales, lecture depuis un autre navigateur.
Hors périmètre (P2-M15, mission suivante, ne PAS le faire ici) : synchronisation continue, détection et résolution fine des conflits, hors-ligne puis reconnexion avancée. Ici, un envoi/récupération explicite et sûr suffit, avec une copie de sécurité avant toute écrasement. Hors périmètre aussi : fichiers/copies numérisées (P2-M23), accès de Claude aux données (P2-M24), module notes/sommeil (P2-M10), interface téléphone (P2-M16), refonte graphique avancée.

## DÉCISIONS DÉJÀ PRISES (ne pas les rediscuter)
- Un serveur est voulu, avec comptes ; la copie locale est conservée (le navigateur reste la source d'usage, l'app doit continuer à marcher hors-ligne).
- Plusieurs comptes dès le départ. Romain peut partager l'app à 2 ou 3 potes. Isolation stricte entre utilisateurs.
- Connexion sans mot de passe (lien magique par e-mail).
- Recommandation de §14 Q15 : Supabase (auth par lien magique, Postgres, sécurité par ligne, formule gratuite). Alternative : Firebase. Confirme ou conteste ce choix dans ton plan avec des arguments (coût, vie privée, effort, risque de verrouillage).
- Modèle de synchronisation de départ : un document `AppData` versionné par utilisateur ; les conflits seront présentés à Romain, jamais d'écrasement silencieux (la résolution complète est pour P2-M15).
- Pas d'agent IA dans l'app, pas d'API payante. Aucun secret, clé ou donnée personnelle dans le dépôt.
- Certaines données de Romain sont sensibles (futur module notes/sommeil visible sur son seul compte) : prévois dès maintenant que les règles d'accès soient par utilisateur et testées, pour que les modules privés puissent s'y appuyer.

## QUESTIONS OUVERTES (pose-les dans ton plan, UNE question courte à la fois si tu es bloqué)
- Service final (Supabase ou autre) ; organisation (une ligne JSON par utilisateur avec `schemaVersion` et `updatedAt` ? ou tables par collection ?) : recommande la plus simple et la plus sûre pour P2-M15.
- Que se passe-t-il à la première connexion de Romain : envoi des données locales vers un compte vide ; et sur un navigateur neuf : récupération. Que faire si le compte et le navigateur ont tous deux des données (jamais d'écrasement silencieux : propose le choix à l'utilisateur et une copie de sécurité).
- Dépendance `@supabase/supabase-js` (ou équivalent) : une nouvelle dépendance exige l'accord de Romain (règle d'or). Demande-le explicitement dans le plan.
- Création du projet Supabase, de la base et des variables d'environnement : Romain doit les faire lui-même (tu ne crées aucun compte ni service). Fournis-lui la liste exacte d'étapes, en français, avec les noms de variables attendus (par exemple `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`), un fichier `.env.example` sans valeur, et l'ajout de ces variables sur Vercel (production et aperçu).
- Gestion des e-mails de connexion (domaine d'expédition par défaut de Supabase, limite d'envoi) et adresses de redirection autorisées (production, aperçu Vercel, localhost).

## RÈGLES SUR LES DONNÉES (permanentes, §5.5)
- Ne jamais changer `STORAGE_KEY` (`dashboard-cours:v1`) ni l'adresse de production.
- Toute modification de la forme persistée = nouvelle `SCHEMA_VERSION` + étape dans `migrate` + test ; ne jamais supprimer une ancienne étape ; champ ajouté optionnel ou valeur par défaut ; collection ajoutée vide. Si l'état de connexion/synchronisation est stocké, mets-le dans une clé à part (comme `dashboard-cours:theme`), hors du store et hors des exports, plutôt que de toucher au schéma, sauf nécessité justifiée dans le plan.
- Copie brute des données avant toute migration et avant tout envoi ou écrasement ; export de sauvegarde proposé à Romain avant le premier envoi.
- `src/test/fixtures/v1-backup.json` est figé : `frozenBackup.test.ts` doit rester vert ; s'il casse, corrige le code, jamais la sauvegarde.
- Si le format d'import change (peu probable ici), mets à jour le schéma d'import, `docs/examples` et la consigne du Projet « Cours - App » (`docs/prompts-et-consignes/01-consigne-projet-claude.md`).
- Aucune donnée de test sur le site de production. Jamais de vraies données de Romain dans le dépôt (fichier d'import hors dépôt : `Documents\dashboard-cours-donnees`).

## PLAN PAR ÉTAPES (un commit par étape, logique pure et tests avant l'interface)
Étape 0, CADRAGE (obligatoire, aucun code) : lis les fichiers ci-dessus, puis écris un plan de cadrage court dans le chat : choix du service et pourquoi, schéma côté serveur, flux de première connexion (compte vide / navigateur neuf / les deux ont des données), règles de sécurité prévues, gestion des secrets, ce que Romain doit créer lui-même, nouvelles dépendances demandées, risques et plan de retour arrière. Puis ATTENDS le « ok » de Romain. Ne code rien avant.
Étape 1 : préparation des données : fonctions pures de (dé)sérialisation du document `AppData` versionné, détection « compte vide / navigateur vide / divergence », copie de sécurité ; tests.
Étape 2 : couche d'accès au service (client, session, erreurs), isolée derrière une interface pour pouvoir la simuler dans les tests ; secrets uniquement par variables d'environnement.
Étape 3 : règles de sécurité côté serveur (script SQL / politiques fournies dans `docs/` pour que Romain les applique), plus un test qui prouve qu'un second compte ne lit ni n'écrit rien du premier.
Étape 4 : interface (mobile d'abord) : connexion par lien magique, état de connexion dans Paramètres, bouton « Envoyer mes données » avec export de sauvegarde proposé avant, « Récupérer depuis mon compte », message clair en cas de divergence (jamais d'écrasement silencieux), déconnexion. Textes en français ; les deux thèmes ; mouvement réduit respecté.
Étape 5 : guide pas à pas pour Romain (création du projet, variables, Vercel, premier envoi, test sur un second navigateur), dans `docs/prompts-et-consignes/`.

## CRITÈRES D'ACCEPTATION ET VÉRIFICATIONS
- `npm run lint`, `npm run test`, `npm run build` verts ; donne le résultat en une ligne chacun.
- `frozenBackup.test.ts` vert ; migration testée si le schéma change ; test d'isolation entre deux comptes.
- Hors-ligne : l'app s'ouvre et marche sans connexion avec les données locales.
- Vérification dans le navigateur en local seulement, à 390 px et 1280 px, thèmes clair et sombre. Ce qui ne peut pas être vérifié sans Romain (création du service, e-mail réellement reçu, test sur un deuxième navigateur) est listé clairement.
- Taille du JS initial : surveille l'augmentation (charge le client en différé si possible).

## ENVIRONNEMENT ET GIT
Travaille sur UNE branche dédiée (par exemple `v2-2-stockage`), un commit par étape (messages courts, impératifs, en anglais), pull request vers `main`, aperçu Vercel. Ne merge pas : Romain merge depuis GitHub après sauvegarde (§8.4). Ne pousse que ta branche. Ne touche pas à `main`.

## DOCUMENTATION À METTRE À JOUR EN FIN DE MISSION
- conception §12 (statut de P2-M14), §16 (journal), §13 (décisions : service choisi, modèle de données serveur), §14 (Q15 tranchée), §3/§4/§5/§11 si ce qui existe a changé.
- docs/conception-resume.md (état, données, carte du code, question Q15).
- `package.json` : monte `version` (2.2.0 à la livraison de V2.2, selon ce que Romain décide ; ici probablement 2.2.0-pre ou en attente de P2-M15).
- Range ce prompt dans `docs/prompts-et-consignes/` (numéro suivant) et ajoute-le à l'index du README du dossier.

## COMPTE RENDU FINAL (une ligne par vérification)
Ce qui est fait ; lint / test / build ; frozenBackup ; test d'isolation ; ce qui n'est pas vérifié ; ce que Romain doit regarder (y compris sur un second navigateur) ; la prochaine décision à prendre (début de P2-M15).
