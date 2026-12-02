# Prompt de la mission P2-M24 (V2.6, Claude connecté à l'app)

> Prompt écrit par Claude le 2026-12-02 après le cadrage fait dans le chat avec Romain (réponses : clé d'accès Supabase donnée, écriture directe, photos des copies visibles par Claude sur demande). À coller tel quel dans une nouvelle session Claude Code (taper d'abord `/rename Mission M24 V2.6`). Résultat et décisions : conception §12, §13, §14 (Q18), §16.

Mission M24 V2.6

Premier geste : applique ce titre à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M24 V2.6 » et continue sans attendre.

# RÉGLAGE DE LA SESSION
- Modèle : Opus 5.5. Effort : élevé (§12.1 : authentification d'un accès externe en écriture). Jamais au-dessus.
- Où : cloud (environnement par défaut de Romain : réseau ouvert, clé Supabase enregistrée, voir CONTEXTE). Playwright est installé : vérifie toi-même les écrans dans Chromium à 390 px (« iPhone 13 » émulé) et à 1280 px, deux thèmes, mouvement réduit ; n'installe PAS `page.clock`. Données de test : `localStorage` rempli avant le chargement (`dashboard-cours:v1`, `{ state, version }`) ; jamais de données de test en production ni dans le vrai compte de Romain.
- **Autonomie** : Romain n'a pas le temps de tester ni de valider chaque étape. Le cadrage est **déjà fait** (décisions ci-dessous) : écris le plan en une ligne et enchaîne les étapes sans attendre son « ok ». Ne lui pose une question que si tu es vraiment bloqué (une seule, courte, avec ta recommandation). Tout ce que tu peux faire toi-même (SQL, réglages Supabase, déploiement, essais sur le projet dev), fais-le ; ce que seul Romain peut faire va dans un guide très court, à la fin.
- **Merge** : Romain a demandé que les missions soient mergées par Claude une fois terminées et vérifiées (lint, test, build verts, construction Vercel verte, essais faisables faits). Merge ta PR toi-même à la fin, puis vérifie le déploiement de production (lecture seule).

# CONTEXTE
- `main` contient la V2.5 complète (version 2.5.1, `SCHEMA_VERSION = 13`, `src/features/copies/`) et la PR n° 17 (Planning : semaine des compositions). Vérifie-le d'abord ; sinon arrête-toi et dis-le à Romain en une phrase. Crée ta branche depuis `origin/main`.
- **Accès Supabase** : une clé d'accès personnelle de Romain est enregistrée comme secret réseau de l'environnement pour `api.supabase.com` (API de gestion). Le proxy l'ajoute tout seul aux requêtes HTTPS vers cet hôte : n'écris jamais de clé, n'en demande pas. Aucune variable d'environnement ne la contient : pour un outil qui en exige une (CLI `supabase`), mets une valeur factice au bon format (« sbp_ » suivi de 40 zéros, à taper dans la commande, jamais dans un fichier du dépôt) : le proxy la remplace. La clé est limitée aux deux projets et expire vers le 1er janvier 2027 (30 jours).
  - Projets : **dev** `dashboard-cours-dev` = `ftybdbmbukngjdhiphdj` (aperçus Vercel, localhost) ; **production** `dashboard-cours` = `nbtmbkgocxxufkzuuyjo`. Région `eu-west-1`.
  - SQL : `POST https://api.supabase.com/v1/projects/<ref>/database/query` avec `{ "query": "…" }` (rôle `postgres`). Pour tester des règles sans laisser de trace : un bloc `do $$ … $$` qui prend un rôle (`set local role authenticated`, `request.jwt.claims`), fait ses essais puis finit par `raise exception 'RESULTS: …'` (tout est annulé). Fait ainsi le 2026-12-02 pour le script `002`, en dev et en production.
  - Le garde-fou de la session a **refusé** de lire les clés secrètes des projets (`api-keys?reveal=true`) : ne réessaie pas. Si un essai de bout en bout exige la clé `service_role` du projet **dev** (par exemple pour créer un compte de test), demande d'abord l'accord explicite de Romain en une phrase ; jamais celle de la production.
  - État au 2026-12-02 : scripts `001` et `002` installés dans les deux projets (bucket `copies` privé, règles vérifiées sur les vrais Postgres) ; Auth : inscriptions fermées, connexion par e-mail, `oauth_server_enabled = false`, `oauth_server_allow_dynamic_registration = false`, `site_url` du projet dev = `http://localhost:5173`.
- **Décisions de Romain au cadrage (2026-12-02)** : (1) Claude peut tout régler dans Supabase avec la clé ; (2) Claude **écrit directement** dans les données (pas de boîte de réception à valider) ; (3) Claude peut **regarder les photos et PDF d'une copie, sur demande**, en lecture seule.
- Romain n'est pas développeur et dicte à la voix : explique simplement.

# À LIRE (dans cet ordre)
1. CLAUDE.md, puis docs/conception-resume.md.
2. docs/conception.md : §1.3 et §13 (2026-11-18 « pas d'IA dans l'app », 2026-11-29 « Claude depuis l'extérieur »), §5.4, §5.5, §5.6 (serveur, règles, synchronisation, fusion, fichiers des copies), §6.2 et §6.3 (import, consigne, contexte, carte conseil), §12 (P2-M24, P2-M25), §12.1, §14 Q18.
3. Serveur : `docs/supabase/001-app-documents.sql`, `002-copies-storage.sql`, `src/features/account/` (`cloudBackend.ts`, `supabaseBackend.ts`, `cloudSync.ts`, `syncEngine.ts`, `merge.ts`, `rls.test.ts`, `storageRules.test.ts`), `src/test/pgliteSupabase.ts`.
4. Données et contrat : `src/lib/schemas.ts`, `src/store/migrations.ts`, `src/features/importer/` (`importFormat.ts`, `chatContext.ts`, `coach.ts`), `src/features/copies/` (`copies.ts`, `fileAccess.ts`), `docs/prompts-et-consignes/01-consigne-projet-claude.md`, `docs/examples/`.
5. Documentation externe, à vérifier en ligne (elle change vite) : connecteurs personnalisés de Claude (serveur MCP distant, connexion OAuth, ajout dans Paramètres → Connecteurs, usage dans un Projet et sur l'app iPhone) ; Supabase « OAuth 2.1 Server » (bêta, découverte, inscription dynamique des clients, page de consentement à fournir par l'app, révocation) et « Deploy MCP servers » sur les Edge Functions ; déploiement d'une Edge Function et de ses secrets par l'API de gestion.

# OBJECTIF (ligne P2-M24 de §12)
Claude (chat, Projet « Cours - App », sur ordinateur et iPhone) lit et modifie les données de Romain **sans import ni export**, par un **connecteur** authentifié, avec les limites de son abonnement Claude (aucune API payante, aucune IA dans l'app).
Critères : Claude modifie une fiche et le changement apparaît dans l'app (synchronisation) ; un accès révoqué ne marche plus ; aucun accès aux données d'un autre compte (test) ; aucun secret dans le dépôt ; une écriture invalide est refusée avec un message clair ; `frozenBackup.test.ts` vert.

# DÉCISIONS DÉJÀ PRISES (à appliquer ; ajuste un détail technique seulement si la documentation l'impose, et note-le en §13)
1. **Architecture** : un serveur **MCP distant** dans une **Edge Function** Supabase (`claude-connector`, dossier `supabase/functions/claude-connector/`), déployée dans chaque projet ; authentification par le **serveur OAuth 2.1 de Supabase Auth** (inscription dynamique des clients, pour que Claude s'inscrive seul) ; Romain ajoute dans Claude un **connecteur personnalisé** avec l'adresse de la fonction de production. Pas de clé fixe dans une adresse ou un en-tête.
2. **Consentement** : la page d'autorisation demandée par le serveur OAuth est une **page de l'app** (route hors de la coque, par exemple `/#/connexion-claude`, ou un chemin réel redirigé vers elle comme le `?code=` de la connexion par e-mail dans `main.tsx`) : nom du client, accès demandé en clair (« lire et modifier tes cours, voir les photos de tes copies »), boutons « Autoriser » et « Refuser » ; connexion par code e-mail si besoin. Réglages Auth (activation, inscription dynamique, chemin de la page, adresses autorisées) faits **par toi** avec l'API de gestion, dev puis production.
3. **Qui** : **le compte de Romain seulement** pour l'instant : liste d'identifiants autorisés dans un **secret de la fonction** (rempli avec l'id de son compte, lu dans `auth.users` du projet ; jamais écrit dans le dépôt) ; tout autre compte reçoit un refus clair. Chaque appel tourne **avec les droits de l'utilisateur** (son jeton, règles 001 et 002), jamais avec la clé `service_role`.
4. **Lecture** (outils MCP, noms en anglais, descriptions en français claires pour Claude) : le **contexte** (`buildChatContext`), le **bilan d'activité** de la carte conseil (`buildActivityReport`), la liste et le **contenu complet** d'un élément (fiche, chapitre, profil de prof, « Mon profil », copie avec son analyse), les échéances, le temps révisé. Le code de l'app est **réutilisé**, pas recopié à la main (lot partagé construit depuis `src/`, à toi de choisir la façon la plus simple pour Deno : import relatif si le déploiement le permet, sinon un fichier généré par le build ; pas de dépendance nouvelle sans nécessité, et alors seulement en la justifiant).
5. **Écriture directe** : un outil qui reçoit des éléments au **format d'import** (`dashboard-import` v1) : même schéma strict, mêmes règles qu'`applyImport` (création ou mise à jour par id, `keepProgress` actif, fichiers d'une copie gardés), `checkReferences` ; puis enregistrement par `save_document` avec la révision lue (nouvel essai si le compte a changé entre-temps). **Aucune suppression** par Claude (Romain supprime dans l'app). Le résultat dit à Claude ce qui a changé (« 1 fiche mise à jour, 1 échéance ajoutée ») ou pourquoi c'est refusé (messages de `formatImportIssues`). Document écrit par une version plus récente de l'app (`schema_version` > celle de la fonction) : écriture refusée avec « redéployer le connecteur ». L'app récupère le changement par la synchronisation automatique (fusion à trois voies, déjà en place) ; les 5 versions précédentes restent sur le serveur.
6. **Traçabilité** : une petite table `claude_changes` (script `003`, même modèle de règles : chaque compte lit seulement ses lignes, écrite par la fonction au nom de l'utilisateur) : date, résumé, révision avant et après ; carte **« Claude connecté »** dans Paramètres : état, 10 dernières modifications de Claude, bouton **« Déconnecter Claude »** qui révoque l'accès (à vérifier : un jeton révoqué ne marche plus).
7. **Photos des copies** : un outil qui renvoie à Claude les images d'une copie (miniature ou fichier réduit, lecture avec les droits de l'utilisateur dans le bucket `copies`), seulement quand Claude le demande pour une copie précise ; PDF : la meilleure solution que MCP et Claude permettent (contenu intégré si Claude le lit, sinon un message clair) ; jamais d'adresse publique.
8. **Consigne du Projet** (`01-consigne-projet-claude.md`) : quand le connecteur est là, Claude lit et écrit par lui (plus de bloc JSON à copier), annonce ce qu'il va écrire avant d'écrire, ne supprime jamais, n'invente ni note ni niveau ; le bloc JSON et « Demander conseil à Claude » restent en secours. Contexte et carte conseil inchangés dans l'app.
9. **Données** : pas de changement de `AppData` prévu (donc `SCHEMA_VERSION` 13 inchangée ; si tu dois en changer, règles §5.5). Ajoute à §5.5 : toute nouvelle `SCHEMA_VERSION` impose de redéployer le connecteur.

# HORS PÉRIMÈTRE
- Tâches planifiées du soir (P2-M25), comptes des amis, suppression par Claude, IA dans l'app, API payante, partage public de fichiers.
- Ne touche aux écrans existants que pour brancher la page de consentement et la carte « Claude connecté ».
- Si Romain signale un problème vu sur son iPhone, corrige-le d'abord, dans un commit séparé.

# PLAN PAR ÉTAPES (un commit par étape, sans attendre d'« ok »)
Étape 1 : logique partagée et outils (lecture, écriture, photos) en fonctions pures testées avec PGlite (deux comptes, écriture refusée pour un autre compte, conflit de révision, refus d'une écriture invalide, aucune suppression possible) ; script `003` et ses tests.
Étape 2 : Edge Function MCP + réglages OAuth + page de consentement + carte « Claude connecté » ; déploiement et réglages sur le projet **dev** ; essais de bout en bout faisables d'ici (découverte OAuth, refus sans jeton, outils avec un jeton de test si Romain a donné son accord pour la clé `service_role` du dev) ; écrans vérifiés dans Chromium.
Étape 3 : production (script `003`, réglages Auth, déploiement, secret de la liste autorisée) ; documentation ; consigne ; guide court pour Romain ; `package.json` à 2.6.0 ; PR, construction Vercel verte, merge, vérification de la production en lecture seule.

# CE QUE SEUL ROMAIN FERA (guide `23-claude-connecte.md`, 5 minutes, à la fin)
- Dans Claude (sur le PC) : Paramètres → Connecteurs → « Ajouter un connecteur personnalisé » → coller l'adresse de production → « Se connecter » → code e-mail → « Autoriser ».
- Activer ce connecteur dans le Projet « Cours - App » et remplacer les instructions du Projet par la nouvelle consigne.
- Premier essai : « Lis mon contexte et dis-moi mes 2 prochains DS », puis « Ajoute à la fiche X la phrase Y » et vérifier dans l'app. Comment déconnecter.
- À la fin du mois : supprimer la clé d'accès Supabase (page Access tokens) si plus aucune mission ne s'en sert.

# CRITÈRES ET VÉRIFICATIONS
- `npm run lint`, `npm run test`, `npm run build` : une ligne chacun. JS initial surveillé (835 kB avec la V2.5) : la page de consentement et la carte se chargent à la demande.
- Règles d'accès de `003` testées sur PGlite et vérifiées sur les vrais Postgres (transaction annulée) ; refus pour un autre compte et sans jeton testés sur la fonction déployée en dev.
- Aucun secret, aucune adresse e-mail, aucun identifiant de compte dans le dépôt.

# DOCUMENTATION EN FIN DE MISSION
- §12 (statut et commits de P2-M24), §3.2 (page de consentement, carte « Claude connecté »), §4 si une partie serveur s'ajoute, §5.5 (redéploiement à chaque version de données), §5.6 (connecteur, OAuth, règles, `claude_changes`), §6.3 (consigne, outils), §13 (décisions, y compris celles du cadrage du 2026-12-02), §14 (Q18 tranchée), §16, docs/conception-resume.md ; index du README des prompts (22 et 23).

# COMPTE RENDU FINAL (une ligne par point)
Ce qui est fait ; lint / test / build ; frozenBackup ; règles et refus testés ; réglages faits dans Supabase (dev, production) ; vérification navigateur ; ce qui n'est pas vérifié ; ce que Romain doit faire (5 minutes) ; merge et déploiement ; prochaine mission (P2-M25 tâches planifiées du soir, `Mission M25 V2.6`, Sonnet 5.5, effort moyen).
