# Synchronisation automatique (V2.2, P2-M15)

Depuis la V2.2, tes données passent **toutes seules** d'un appareil à l'autre : PC, Safari sur le téléphone, et plus tard
l'app installée sur l'iPhone (voir la partie 4 : le code par e-mail).
Prérequis : le stockage en ligne est en place ([`08-stockage-en-ligne.md`](08-stockage-en-ligne.md)) et tu as fait ton premier envoi.

```text
PC (données utilisées, marche hors-ligne)          Téléphone (idem)
      │  ▲   quelques secondes après chaque            │  ▲
      ▼  │   changement, à l'ouverture, au retour      ▼  │
Ton compte en ligne (Supabase) ◄──── sur l'app et au retour du réseau
```

## 1. Ce que tu vois

- En haut de l'écran sur le téléphone (en bas de la barre de gauche sur le PC), un petit **nuage** :

  | Affichage | Ce que ça veut dire |
  |---|---|
  | **À jour** | Ce navigateur et ton compte ont les mêmes données. |
  | **Synchro…** | Un changement part (3 secondes après ta dernière modification) ou arrive. |
  | **Hors-ligne** | Pas de réseau : tes changements restent ici et **partent tout seuls** au retour du réseau. |
  | **1 à régler** | Le même élément a été modifié sur deux appareils : à toi de choisir (partie 2). |
  | **À confirmer** | Tu as supprimé beaucoup de choses d'un coup (plus de 10 éléments) : rien n'est envoyé avant ta confirmation. |
  | **Reconnexion** | Ta connexion au compte a expiré : Paramètres → Compte en ligne. |
  | **En pause** | Tu as coupé la synchronisation automatique dans ce navigateur. |

- Toucher le nuage ouvre l'écran **Synchronisation** (état, bouton « Synchroniser maintenant », éléments à régler).
- Rien n'apparaît tant que le navigateur n'est pas relié à ton compte.

## 2. Quand le même élément a changé sur deux appareils

L'app fusionne toute seule ce qui ne se contredit pas :
- deux fiches **différentes** modifiées sur deux appareils : les deux changements sont gardés, sans question ;
- la **même** fiche, mais pas le même champ (le titre sur le PC, le contenu sur le téléphone) : les deux sont gardés ;
- un élément supprimé d'un côté et pas touché de l'autre : il reste supprimé (il ne « revient » pas).

Elle te demande de choisir seulement quand :
- le **même champ** a été modifié différemment (par exemple le contenu de la fiche « Japon » sur les deux appareils) ;
- un élément a été **supprimé** sur un appareil et **modifié** sur l'autre.

Sur l'écran **Synchronisation**, chaque élément montre les deux versions, l'une sous l'autre :
- **Garder cette version** sous la version que tu veux ;
- pour une fiche ou un chapitre : **Garder les deux** (la version de l'autre appareil devient une copie « (autre appareil) ») ;
- en attendant ton choix, le reste continue de se synchroniser, et chaque appareil garde sa version de l'élément.

## 3. Ce que l'app fait pour ne rien perdre

- Avant qu'une synchronisation modifie les données d'un navigateur, l'app en garde une **copie** :
  **Paramètres → Stockage → Copie avant synchronisation**, plus les **10 dernières copies** datées. Pour revenir en
  arrière : télécharge une copie, puis **Paramètres → Restaurer ou importer → Charger un fichier**.
- Le serveur garde les **5 versions précédentes** de ton compte.
- Un navigateur **vide** n'envoie jamais rien sur ton compte.
- L'interrupteur **Paramètres → Compte en ligne → Synchronisation automatique** coupe tout dans ce navigateur : tu reviens
  aux boutons « Envoyer » et « Récupérer » de la V2.2 du début.
- « Annuler » (Ctrl+Z) ne remonte pas avant une synchronisation qui a apporté des changements : sinon il effacerait ceux
  de l'autre appareil.
- Deux onglets ouverts sur le même navigateur : un seul synchronise à la fois, l'autre relit les données.
- Si un navigateur avait des données et n'a **jamais** été relié à ton compte, la carte « Compte en ligne » propose
  **Fusionner les deux (recommandé)** : rien n'est supprimé, chaque différence t'est présentée.

## 4. Recevoir un code à 6 chiffres (Brevo, gratuit) — pour l'app installée sur l'iPhone

Pourquoi : l'app installée sur l'écran d'accueil de l'iPhone n'est pas Safari. Le **lien** de l'e-mail s'ouvre dans
Safari et ne la connecte pas ; il faut le **code**. Or le service d'e-mail gratuit de Supabase refuse les modèles
d'e-mail personnalisés. La solution : faire envoyer les e-mails par **Brevo** (gratuit, environ 300 e-mails par jour).
Compte 15 minutes, sur le PC. Aucun code à changer dans l'app : elle sait déjà lire un code.

> Les menus de Brevo et de Supabase changent souvent : cherche le mot-clé entre guillemets ; en cas de doute, fais une
> capture et demande à Claude. Ne colle **jamais** la clé SMTP dans un chat ou dans le dépôt.

1. **Compte Brevo** : https://www.brevo.com → « Sign up free » (formule **Free**).
2. **Expéditeur** : « Senders, domains & dedicated IPs » → **Senders** → « Add a sender » : ton adresse e-mail, nom
   « Dashboard Cours ». Valide le lien reçu par e-mail.
3. **Clé SMTP** : menu de ton profil → « **SMTP & API** » → onglet **SMTP** → « Generate a new SMTP key ». Garde la page
   ouverte : tu y lis le **serveur** (`smtp-relay.brevo.com`), le **port** (587), l'**identifiant** (« Login ») et la **clé**.
4. **Supabase**, dans les **deux** projets (`dashboard-cours` puis `dashboard-cours-dev`) :
   **Authentication → Emails → SMTP Settings** → « **Enable custom SMTP** » :

   | Champ | Valeur |
   |---|---|
   | Sender email | l'adresse validée au point 2 |
   | Sender name | `Dashboard Cours` |
   | Host | `smtp-relay.brevo.com` |
   | Port | `587` |
   | Username | le « Login » de Brevo |
   | Password | la clé SMTP de Brevo |

   **Save**.
5. **Le modèle avec le code** : refais le point 4 de [`08-stockage-en-ligne.md`](08-stockage-en-ligne.md) (*Emails →
   Templates → Magic Link*, sujet et contenu avec `{{ .Token }}`). Avec Brevo branché, Supabase doit l'accepter.
6. **Essai** : sur l'aperçu, Paramètres → Compte en ligne → « Recevoir un code ». L'e-mail doit contenir **un code à
   6 chiffres** (regarde les indésirables la première fois). Saisis-le : « Connecté avec … ».

Si l'e-mail arrive dans les indésirables ou n'arrive pas : envoyer depuis une adresse iCloud ou Gmail via un autre
service est parfois mal vu par les boîtes de réception (je ne peux pas le vérifier d'ici). Dis-le à Claude : on regardera
les journaux de Brevo (« Transactional → Logs ») ensemble.

## 5. Essayer avant le merge (aperçu, projet dev)

1. **Sauvegarde** depuis le vrai site : Paramètres → Exporter (JSON).
2. Ouvre le lien **Preview** de la PR sur le **PC** : Paramètres → Compte en ligne → connecte-toi → si le compte dev est vide,
   importe ta sauvegarde puis « Envoyer mes données vers mon compte » ; sinon « Récupérer ».
3. Même lien sur le **téléphone** (Safari) : connecte-toi (lien de l'e-mail ouvert dans Safari, ou code si Brevo est branché),
   « Récupérer depuis mon compte ». Le nuage affiche « À jour ».
4. **Deux fiches différentes** : modifie une fiche sur le PC et une autre sur le téléphone. Attends 5 secondes, puis
   reviens sur l'autre appareil (ou touche « Synchroniser maintenant ») : les deux changements sont partout.
5. **La même fiche** : modifie le contenu de la même fiche sur les deux appareils (le second après que le premier affiche
   « À jour »). Le second affiche « 1 à régler » : ouvre-le, lis les deux versions, choisis.
6. **Hors-ligne** : mode avion sur le téléphone, modifie une fiche (« Hors-ligne » s'affiche), puis remets le réseau :
   le changement arrive sur le PC.
7. **Suppression** : supprime une fiche sur le PC ; elle ne doit pas revenir depuis le téléphone.

Si tout est bon : nouvelle sauvegarde depuis le vrai site, puis merge.
