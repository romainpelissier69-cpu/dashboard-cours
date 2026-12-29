# Stockage en ligne et comptes : mise en place (V2.2, P2-M14)

Ce guide te fait créer le service en ligne (Supabase), le brancher au site, puis envoyer tes données sur ton compte.
Compte environ 30 minutes, sur le PC. Tu ne crées **aucun mot de passe pour l'app** : on se connecte avec un code reçu par e-mail.

```text
Ton navigateur (données utilisées, marche hors-ligne)
      │  « Envoyer mes données »            ▲  « Récupérer depuis mon compte »
      ▼                                     │
Ton compte en ligne (Supabase) : une copie de tes données, visible par toi seul
```

**Ce qui ne change pas** : l'app marche comme avant, avec tes données dans le navigateur. Le compte garde une copie.
Le **premier** échange se fait à la main (« Envoyer » ou « Récupérer ») ; ensuite, depuis P2-M15, la **synchronisation
automatique** prend le relais : voir [`10-synchronisation.md`](10-synchronisation.md).

> Les noms de menus de Supabase changent souvent. Si un intitulé ne correspond pas exactement, cherche le mot-clé
> indiqué entre guillemets ; en cas de doute, fais une capture et demande à Claude.

---

## 0. Avant tout : une sauvegarde

Sur https://dashboard-cours.vercel.app : **Paramètres → Exporter (JSON)**. Range le fichier dans
`Documents\dashboard-cours-donnees`.

## 1. Créer le compte Supabase (gratuit)

1. Va sur https://supabase.com → **Start your project** → connecte-toi avec ton compte **GitHub**.
2. Crée une organisation si on te le demande : nom libre, formule **Free**.

## 2. Créer deux projets

| Projet | Sert à | Pourquoi deux |
|---|---|---|
| `dashboard-cours` | **le vrai site** (tes vraies données) | — |
| `dashboard-cours-dev` | les **aperçus Vercel** et les essais sur le PC | pour qu'un essai n'écrive jamais dans ton vrai compte |

Pour chacun : **New project** →
- **Name** : `dashboard-cours` (puis `dashboard-cours-dev`) ;
- **Database password** : clique sur **Generate a password**, copie-le dans ton gestionnaire de mots de passe
  (il ne sert qu'à toi, dans Supabase ; **ne le mets jamais** dans le dépôt ni dans un message) ;
- **Region** : **West EU (Paris)** (ou Frankfurt) : tes données restent en Europe ;
- **Create new project**, puis attends 1 à 2 minutes.

## 3. Créer la table et les règles de sécurité (dans les deux projets)

1. Menu de gauche : **SQL Editor** → **New query**.
2. Ouvre sur GitHub le fichier [`docs/supabase/001-app-documents.sql`](../supabase/001-app-documents.sql), bouton
   **Copy raw file**, colle tout dans l'éditeur.
3. **Run**. Résultat attendu : « Success. No rows returned ».

Ce script crée une seule table (une ligne par compte), interdit à un compte de lire ou d'écrire celle d'un autre,
interdit tout accès sans connexion, et garde sur le serveur les **5 versions précédentes** de tes données.
Il peut être relancé sans risque.

## 4. Régler la connexion par e-mail (dans les deux projets)

Menu **Authentication** :

1. **Inscriptions fermées** : cherche « **Allow new users to sign up** » (souvent dans *Sign In / Providers*) et
   **désactive-le**. Ainsi, seules les personnes que tu ajoutes peuvent se connecter.
2. **E-mail activé** : dans *Sign In / Providers* → **Email** doit être activé (c'est le cas par défaut).
3. **Adresses autorisées** : *URL Configuration* :

   | Réglage | `dashboard-cours` | `dashboard-cours-dev` |
   |---|---|---|
   | **Site URL** | `https://dashboard-cours.vercel.app` | `http://localhost:5173` |
   | **Redirect URLs** (bouton *Add URL*, une par ligne) | `https://dashboard-cours.vercel.app/**` | `http://localhost:5173/**`<br>`http://localhost:4173/**`<br>`https://dashboard-cours-*.vercel.app/**` |

4. **E-mail avec un code** : *Emails* → *Templates* → **Magic Link** (« Magic link »). Remplace le sujet et le contenu par :

   - **Subject** : `Ton code de connexion : {{ .Token }}`
   - **Body** (source / HTML) :

     ```html
     <h2>Connexion au Dashboard Cours</h2>
     <p>Ton code : <strong style="font-size: 24px; letter-spacing: 4px">{{ .Token }}</strong></p>
     <p>Saisis-le dans l'app (Paramètres → Compte en ligne). Il expire au bout d'une heure.</p>
     <p>Ou bien, <a href="{{ .ConfirmationURL }}">clique ici pour te connecter</a> :
        ce lien ne marche que dans le navigateur où tu as demandé le code.</p>
     <p>Tu n'as rien demandé ? Ignore cet e-mail.</p>
     ```

   **Save**. Pourquoi un code : sur iPhone, l'app installée sur l'écran d'accueil n'est pas le même « navigateur » que
   Safari ; le lien ouvert depuis Mail ne la connecterait pas. Le code marche partout.

   **Si Supabase refuse de modifier le modèle** (constaté le 2026-11-29 : le service d'e-mail gratuit semble bloquer les
   modèles personnalisés) : saute ce point. L'e-mail contiendra seulement un **lien** : sur le PC, ouvre-le **dans le même
   navigateur** que celui où tu as demandé l'e-mail. Le point 3 (adresses autorisées) devient alors **obligatoire**.
   Le code (utile pour l'iPhone) viendra avec un service d'e-mail gratuit (Brevo) : guide dans
   [`10-synchronisation.md`](10-synchronisation.md), partie 4.

## 5. T'ajouter comme utilisateur (dans les deux projets)

**Authentication → Users → Add user → Create new user** :
- **Email** : ton adresse ;
- si un mot de passe est demandé : génère-en un long au hasard (il ne servira jamais) ;
- coche **Auto Confirm User** ; **Create user**.

Plus tard, pour un ami : la même chose avec son adresse, dans le projet `dashboard-cours`. Il aura son propre espace,
totalement séparé du tien.

## 6. Brancher le site (Vercel)

1. Dans Supabase, pour chaque projet : **Project Settings → API Keys** (ou « API ») et note :
   - **Project URL** (`https://xxxx.supabase.co`) ;
   - la clé **publishable** (`sb_publishable_…`) ou, à défaut, la clé **anon public**.
   ⚠ **Jamais** la clé `service_role` ou `secret` : elle donne tous les droits.
   La clé publique, elle, est faite pour être dans le site : sans connexion et sans les règles du point 3, elle ne donne accès à rien.
2. Vercel → projet **dashboard-cours** → **Settings → Environment Variables**, ajoute deux variables :

   | Nom | Environnement **Production** | Environnements **Preview** et **Development** |
   |---|---|---|
   | `VITE_SUPABASE_URL` | Project URL de `dashboard-cours` | Project URL de `dashboard-cours-dev` |
   | `VITE_SUPABASE_ANON_KEY` | clé publique de `dashboard-cours` | clé publique de `dashboard-cours-dev` |

3. Pour que l'aperçu de la PR les prenne : **Deployments** → le dernier déploiement *Preview* de la branche
   `v2-2-stockage` → **⋯ → Redeploy**.
4. Sur le PC (facultatif, pour les essais en local) : copie `.env.example` en `.env.local` à la racine du dépôt et mets-y
   les valeurs de `dashboard-cours-dev`. `.env.local` n'est jamais envoyé sur GitHub.

## 7. Essayer sur l'aperçu (projet dev, aucune vraie donnée en jeu)

1. Ouvre le lien **Preview** de la PR → **Paramètres → Compte en ligne**.
2. Saisis ton adresse → **Recevoir un code** → saisis le code de l'e-mail → **Se connecter**.
3. **Paramètres → Restaurer ou importer** : charge ta sauvegarde de l'étape 0 (l'aperçu a son propre stockage, vide).
4. **Paramètres → Compte en ligne → Envoyer mes données vers mon compte**. Attendu : « Données envoyées et vérifiées ».
5. **Deuxième navigateur** (Edge si tu utilises Chrome, ou une fenêtre de navigation privée) : ouvre le même lien Preview,
   connecte-toi, **Récupérer depuis mon compte**. Attendu : tes matières, fiches et échéances apparaissent.
6. **Second compte** : ajoute une autre de tes adresses dans `dashboard-cours-dev` (étape 5), connecte-toi avec elle dans le
   deuxième navigateur : le compte doit être **vide**, et l'app doit refuser d'y envoyer les données reliées à ton compte.
7. Sur le téléphone : ouvre le lien Preview et refais l'étape 5 ; vérifie que tout se lit à la largeur du téléphone.

Si tout est bon, tu peux merger la PR (après une nouvelle sauvegarde depuis le vrai site, comme d'habitude).

## 8. Après le merge : le premier envoi de tes vraies données

1. Sur https://dashboard-cours.vercel.app (recharge si « Nouvelle version disponible ») → **Paramètres → Compte en ligne**.
2. Connecte-toi (code par e-mail).
3. « Ton compte est vide » → **Envoyer mes données vers mon compte**. L'app propose d'abord de **télécharger une
   sauvegarde** : accepte. Attendu : « Données envoyées et vérifiées ».
4. Sur un autre ordinateur ou navigateur : ouvre le site, connecte-toi, **Récupérer depuis mon compte**.

## Ce que l'app fait pour ne rien perdre

- **Le premier échange est manuel** : tu choisis d'envoyer ou de récupérer. Ensuite la synchronisation est automatique
  (et peut être coupée) : voir [`10-synchronisation.md`](10-synchronisation.md).
- **Avant de remplacer les données du navigateur** par celles du compte, l'app en garde une copie
  (**Paramètres → Stockage → Copie avant synchronisation**, téléchargeable puis réimportable).
- **Avant de remplacer les données du compte**, le serveur garde la version précédente (les 5 dernières).
- Si le compte a changé depuis que tu l'as regardé (envoi depuis un autre navigateur), l'envoi est **refusé** et l'app
  te montre les différences : « Garder les données de ce navigateur » ou « Prendre les données du compte ».
- Les données d'un navigateur reliées à **ton** compte ne peuvent pas être envoyées sur le compte **d'un ami** connecté
  sur le même navigateur.
- Sans réseau, l'app marche comme avant ; la carte affiche « Pas de connexion au serveur ».

## Limites à connaître

- **Formule gratuite** : un projet **sans aucune activité pendant une semaine** environ est mis en pause par Supabase.
  L'app continue de marcher en local ; pour relancer le projet : tableau de bord Supabase → **Restore project**.
- **E-mails** : le service d'envoi par défaut de Supabase envoie **peu d'e-mails par heure** et peut ne les envoyer
  qu'aux membres de ton organisation Supabase. Pour toi seul, ça suffit. Pour le code à 6 chiffres et pour des amis,
  branche Brevo (gratuit) : [`10-synchronisation.md`](10-synchronisation.md), partie 4.
- **Vie privée** : tes données sont chez Supabase (entreprise américaine), dans la région Europe que tu as choisie.
  Les règles du point 3 empêchent les autres comptes de les voir ; elles ne sont pas chiffrées de bout en bout.

## Revenir en arrière

- Supprimer les deux variables dans Vercel et redéployer : la carte affiche « pas encore activé » et l'app redevient
  100 % locale. Tes données locales ne sont jamais touchées par ce retour.
- Tes données en ligne restent récupérables depuis Supabase (*Table Editor → app_documents*) tant que le projet existe.
