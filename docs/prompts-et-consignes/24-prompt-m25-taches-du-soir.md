Mission M25 V2.6

Premier geste : applique ce titre à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M25 V2.6 » et continue sans attendre.

# RÉGLAGE DE LA SESSION
- Modèle : Sonnet 5.5. Effort : moyen (§12.1 : surtout des consignes et un réglage, peu de code). Passe à Opus 5.5 seulement si une étape touche à l'authentification du connecteur.
- Où : cloud (environnement par défaut de Romain : réseau ouvert, clé d'accès Supabase enregistrée comme secret réseau pour `api.supabase.com`, valable jusque vers le 1er janvier 2027). Playwright est installé : vérifie les écrans toi-même dans Chromium (390 px « iPhone 13 » et 1280 px, deux thèmes, mouvement réduit) ; données de test dans `localStorage` (`dashboard-cours:v1`, `{ state, version }`) ; jamais de données de test en production ni dans le vrai compte de Romain.
- **Autonomie** : le cadrage est fait (décisions ci-dessous). Plan en une ligne, puis enchaîne sans attendre d'« ok ». Une seule question courte, avec ta recommandation, seulement si tu es vraiment bloqué. Ce que seul Romain peut faire va dans un guide court, à la fin.
- **Merge** : comme pour M24, merge ta PR toi-même une fois lint, test, build et la construction Vercel verts, puis vérifie la production en lecture seule.

# CONTEXTE
- `main` contient la V2.6 avec **P2-M24 Claude connecté** (PR n° 19, version 2.6.0) : connecteur MCP `claude-connector` (Edge Function Supabase, code dans `src/features/connector`, déployé par `scripts/deploy-connector.mjs`), OAuth de Supabase Auth, page `#/connexion-claude`, carte « Claude connecté », journal `claude_changes` (script `003`). Vérifie-le d'abord ; sinon arrête-toi et dis-le à Romain en une phrase. Crée ta branche depuis `origin/main`.
- **Romain a ajouté le connecteur dans Claude le 2026-12-02 et l'essai a marché** (connexion OAuth, outils visibles depuis ses sessions). Note-le en §12 (P2-M24 : « reste » levé) et dans `docs/conception-resume.md`.
- Projets Supabase : **dev** `ftybdbmbukngjdhiphdj`, **production** `nbtmbkgocxxufkzuuyjo`. SQL par `POST https://api.supabase.com/v1/projects/<ref>/database/query` (le proxy ajoute la clé ; n'en écris ni n'en demande jamais). Le garde-fou de la session refuse de créer des comptes dans `auth.users` et de lire les clés secrètes : ne réessaie pas.
- Si tes outils de session montrent le connecteur « Dashboard - Cours », ce sont les **vraies données de Romain** : ne t'en sers pas pour tester, et n'écris jamais avec.
- Romain n'est pas développeur et dicte à la voix : explique simplement.

# À LIRE (dans cet ordre)
1. CLAUDE.md, puis docs/conception-resume.md.
2. docs/conception.md : §5.6 (partie « Claude connecté »), §6.3, §12 (P2-M24, P2-M25), §12.1, §13 (lignes du 2026-12-02).
3. Code : `src/features/connector/` (`connectorData.ts`, `connectorTools.ts`, leurs tests), `src/features/importer/coach.ts` (`buildActivityReport`), `src/features/agenda/homework.ts` (`homeworkDue`), `src/features/schedule/schedule.ts` (`slotOccurrences`, vacances, semaines paires), `src/features/revisions/revisions.ts`, `src/features/study/study.ts`.
4. Consignes : `docs/prompts-et-consignes/01-consigne-projet-claude.md`, `02-prompts-du-soir.md`, `23-claude-connecte.md`.
5. **Documentation externe, à vérifier en ligne** (elle change vite) : les **tâches planifiées** (« scheduled tasks ») de Claude. Questions : sont-elles disponibles pour un abonnement personnel, et où (claude.ai, app de bureau, Cowork, iPhone) ? Une tâche peut-elle utiliser un connecteur personnalisé et un Projet ? Comment Romain est-il prévenu (notification sur l'iPhone, e-mail) ? Peut-il répondre dans la même conversation ? Note ce que tu trouves, avec les adresses, en §13.

# OBJECTIF (ligne P2-M25 de §12)
Chaque soir de semaine, Claude prépare **le bilan du soir** à partir des données de Romain (cours du jour, devoirs, DS à venir, fiches à revoir, temps révisé) et **le prévient**. Romain répond quand il veut dans la conversation ; Claude met alors à jour les données par le connecteur. Tout cela avec son abonnement Claude, sans API payante et sans IA dans l'app.
Critères : le soir, Romain reçoit le bilan à compléter ; ses réponses mettent à jour fiches, devoirs, journal et temps ; rien n'est supprimé ; un élément qui devrait disparaître est seulement signalé, et Romain le supprime dans l'app ; aucune écriture sans annonce ; `frozenBackup.test.ts` vert.

# DÉCISIONS DÉJÀ PRISES (ajuste seulement si la documentation l'impose, et note-le en §13)
1. **Horaire** : du lundi au vendredi à **19 h 00 (Europe/Paris)**, hors vacances scolaires (`holidays` de l'app). Si la tâche ne peut pas lire les vacances avant de partir, elle part quand même et dit « vacances : rien à faire ce soir ».
2. **Où** :
   - De préférence, une **tâche planifiée de Claude** qui utilise le connecteur « Dashboard Cours » et la consigne du Projet « Cours - App ». Romain doit pouvoir y répondre depuis l’iPhone.
   - Si les tâches planifiées de Claude ne le permettent pas avec son abonnement, prends la solution la plus simple qui marche et explique-la dans le guide. Par exemple : un rappel « Raccourcis » de l'iPhone à 19 h qui ouvre le Projet avec un message prêt.
   - Interdit : un serveur qui appellerait une API payante, et une notification push depuis l'app (§1.3).
3. **Un outil de lecture en plus dans le connecteur** : `get_evening_review`, en fonction pure testée dans `connectorData.ts`, qui réutilise le code de l'app. Il donne :
   - les cours du jour (créneaux de l'emploi du temps, avec la parité des semaines et les vacances) ;
   - les devoirs pour demain et en retard (`homeworkDue`) ;
   - les DS et évaluations des 7 prochains jours, avec leur programme ;
   - les fiches et chapitres cochés aujourd'hui, et ceux du programme pas encore revus ;
   - le temps chronométré aujourd'hui ;
   - si le bilan du soir (`journal`) d'aujourd'hui existe déjà.
   Le tout finit par une **liste de questions courtes** à poser à Romain. Description en français, `readOnlyHint`, mêmes tests que les autres outils (PGlite, deux comptes).
4. **Écriture** : aucun nouvel outil, `write_items` suffit (journal, devoirs `events` avec `done`, statuts de fiches, temps sur demande explicite). **Aucun changement de `AppData`**, donc `SCHEMA_VERSION` 13 inchangée.
5. **Redéploiement** : redéploie le connecteur, dev puis production (`NODE_USE_ENV_PROXY=1 node scripts/deploy-connector.mjs <ref>`). Vérifie la découverte et le refus 401 sur les deux fonctions.
6. **Consignes** :
   - Ajoute à `01-consigne-projet-claude.md` une partie « Bilan du soir » : appeler `get_evening_review`, poser les questions, attendre les réponses, annoncer puis écrire. Si quelque chose devrait être supprimé, le signaler sans le faire. Ne jamais inventer.
   - Écris le texte exact de la tâche planifiée (ou du message prêt) dans `02-prompts-du-soir.md`.

# HORS PÉRIMÈTRE
Comptes des amis, suppression par Claude, IA dans l'app, API payante, notifications push de l'app, P2-M10 (notes et moyennes), modification des écrans existants.

# PLAN PAR ÉTAPES (un commit par étape, sans attendre d'« ok »)
Étape 1 : vérification en ligne des tâches planifiées de Claude (point 5 des lectures) et choix noté en §13 ; statut de P2-M24 mis à jour (essai de Romain réussi).
Étape 2 : `get_evening_review` et ses tests ; redéploiement dev, vérifications ; redéploiement production.
Étape 3 : consignes (01, 02), guide court `25-bilan-du-soir.md` pour Romain, documentation, `package.json` à 2.6.1, PR, Vercel vert, merge, vérification de la production en lecture seule.

# CE QUE SEUL ROMAIN FERA (guide `25-bilan-du-soir.md`, 5 minutes)
- Recoller la consigne du Projet.
- Créer la tâche planifiée du soir (ou le rappel de l'iPhone), avec le texte prêt à copier.
- Premier soir : répondre au bilan, puis vérifier dans l'app (journal, devoirs cochés).

# CRITÈRES ET VÉRIFICATIONS
- `npm run lint`, `npm run test`, `npm run build` : une ligne chacun ; JS initial surveillé (838 kB avec la V2.6).
- `get_evening_review` testé sur PGlite avec deux comptes : rien d'un autre compte, vacances, semaine paire ou impaire, jour sans cours.
- Aucun secret, aucune adresse e-mail, aucun identifiant de compte dans le dépôt.

# DOCUMENTATION EN FIN DE MISSION
§12 (P2-M24 et P2-M25), §5.6 et §6.3 (outil, bilan du soir), §13 (choix de la tâche planifiée, avec les sources), §16, docs/conception-resume.md ; index du README des prompts (24 et 25).

# COMPTE RENDU FINAL (une ligne par point)
Ce qui est fait ; lint / test / build ; frozenBackup ; tâche planifiée choisie et pourquoi ; redéploiements (dev, production) ; vérification navigateur ; ce qui n'est pas vérifié ; ce que Romain doit faire (5 minutes) ; merge et déploiement ; prochaine mission (P2-M10 cycle et suivi, `Mission M10 V2.7`, Sonnet 5.5, effort élevé).
