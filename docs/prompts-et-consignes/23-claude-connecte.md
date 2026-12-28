# Claude connecté à tes cours (V2.6, P2-M24) — 5 minutes, une seule fois

Avant : tu copiais le contexte dans Claude, puis tu recollais son bloc JSON dans l'app (Importer).
Maintenant : Claude **lit et modifie tes cours tout seul**, par un **connecteur**. Tu lui parles normalement
(« ajoute à la fiche Japon la phrase… »), il écrit directement sur ton compte en ligne, et l'app reçoit le changement
par la synchronisation (quelques secondes si elle est ouverte). Ça marche avec ton abonnement Claude, sans rien payer
de plus, sur l'ordinateur et sur l'iPhone.

Tout le côté serveur est déjà prêt (Claude l'a installé le 2026-12-02). Il te reste trois gestes.

## 1. Ajouter le connecteur dans Claude (sur le PC, 2 minutes)

1. Sur claude.ai : **Paramètres → Connecteurs** (selon la version : « Personnaliser → Connecteurs ») → **Ajouter un connecteur
   personnalisé** (« Add custom connector »).
2. Nom : `Dashboard Cours`. Adresse (à copier exactement) :

   ```text
   https://nbtmbkgocxxufkzuuyjo.supabase.co/functions/v1/claude-connector
   ```

   Ne remplis rien d'autre (pas d'identifiant ni de secret : Claude s'inscrit tout seul). Clique **Ajouter**.
3. Clique **Se connecter** (« Connect »). Une page du Dashboard Cours s'ouvre : saisis ton adresse e-mail, puis le **code**
   reçu par e-mail. La page te montre ce que Claude demande : vérifie qu'il est écrit « Réponse envoyée à : claude.ai », puis
   **Autoriser**. Tu reviens dans Claude : le connecteur est « connecté ».

Le connecteur ajouté sur le PC est aussi disponible dans l'app Claude de l'iPhone (même compte Claude).

## 2. Le brancher dans ton Projet « Cours - App » (1 minute)

1. Ouvre le Projet **Cours - App** → ses **instructions** → remplace tout par le nouveau bloc de
   [`01-consigne-projet-claude.md`](01-consigne-projet-claude.md) (il commence par « CONNECTEUR « Dashboard Cours » »).
2. Dans une conversation du Projet, bouton **+** (ou l'icône des outils) → **Connecteurs** → active **Dashboard Cours**.

## 3. Premier essai (2 minutes)

1. Dans le Projet : « **Lis mon contexte et dis-moi mes 2 prochains DS.** » Claude doit appeler `get_context` (il peut te
   demander d'autoriser l'outil : choisis « Toujours autoriser » pour la lecture) et te citer tes vrais DS.
2. « **Ajoute à la fiche X la phrase Y.** » (avec une vraie fiche). Claude annonce ce qu'il va écrire, puis écrit
   (`write_items` ; autorise-le, pour l'écriture tu peux garder « demander à chaque fois »).
3. Ouvre l'app (ou reviens dessus) : la fiche contient la phrase. **Paramètres → Claude connecté** montre la modification
   dans « Dernières modifications de Claude ».

Si quelque chose ne marche pas, copie le message d'erreur de Claude dans une session Claude Code : il saura quoi faire.

## Ce que Claude peut faire, et ne peut pas faire

- **Lire** : contexte, bilan d'activité (comme la carte « Demander conseil à Claude »), fiches, chapitres et leur cours,
  profils de profs, « Mon profil », échéances, copies et leur analyse, temps révisé.
- **Écrire** : créer ou modifier fiches, chapitres, échéances, devoirs, profils, analyses de copies… avec les mêmes règles
  que l'écran Importer (tes coches, statuts et niveaux sont gardés). Une écriture invalide est refusée avec un message clair,
  et rien n'est enregistré.
- **Voir les photos et PDF d'une copie**, seulement quand tu le lui demandes pour une copie précise.
- **Jamais** : supprimer quoi que ce soit (tu supprimes dans l'app), changer tes paramètres, toucher aux fichiers de tes
  copies, voir un autre compte. Les 5 versions précédentes de tes données restent sur le serveur, et l'app garde ses copies
  de sécurité : une erreur de Claude se rattrape.
- Le **compte de Romain seulement** : un autre compte qui essaierait reçoit un refus.

## Déconnecter Claude

App → **Paramètres → Claude connecté → Déconnecter Claude**. Son accès ne marche plus tout de suite ; tes données et
ses modifications passées restent. Pour le reconnecter : « Se connecter » sur le connecteur, dans Claude.

## En secours

Si le connecteur n'est pas disponible (autre compte Claude, panne) : la méthode d'avant marche toujours (Paramètres → Restaurer ou importer →
Copier le contexte, bloc JSON, Importer ; carte « Demander conseil à Claude »).

## À la fin du mois (début janvier 2027)

La **clé d'accès Supabase** que tu as donnée à Claude pour cette mission expire vers le 1er janvier 2027. Si aucune autre
mission ne s'en sert, supprime-la avant : supabase.com → ton avatar → **Account preferences → Access Tokens** → supprimer.
Le connecteur, lui, continue de marcher sans elle.

## Pour plus tard (Claude Code)

- Toute nouvelle **version des données** (`SCHEMA_VERSION`) impose de **redéployer le connecteur** dans les deux projets
  (`node scripts/deploy-connector.mjs <ref>`, conception §5.5) ; sinon Claude refuse d'écrire et le dit.
- Détails techniques : conception §5.6 (« Claude connecté »).
