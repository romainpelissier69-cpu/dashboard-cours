Mission M33 V4.4

# 39 — Prompt de la mission P2-M33 (V4.4, vivant et connecté)

> Prompt **prêt à lancer** une fois M32 dans `main`. Nouvelle session Claude Code, puis : `Mission M33 V4.4 : fais la mission 33 du dépôt`.
> Dernière des cinq missions de la V4. L'app devient vivante (arbre, saisons) et se relie au reste : Calendrier Apple, notifications, raccourci iPhone, Claude.

Premier geste : applique ce titre à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M33 V4.4 » et continue sans attendre.

Vérifie ensuite les préalables :
- M32 est dans `main` : `SCHEMA_VERSION` 18, collection `healthLogs`. Sinon, dis-le en une phrase et arrête-toi.
- `supabase/functions/apple-calendar` n'existe pas. Sinon une partie est faite : regarde §16 de la conception, dis où ça en est et reprends à la première étape manquante.

---

# RÉGLAGE DE LA SESSION
- **Modèle** : Opus 5.6. **Effort** : élevé (mots de passe chiffrés, accès externes, écriture dans un vrai calendrier).
- **Où** : PC. Le cloud convient pour les parties A et F, pas pour les réglages Supabase ni les essais sur iPhone.
- **Taille** : la plus grosse des cinq. Six parties **indépendantes**, chacune livrable seule. **Si la session s'allonge, livre A, F et C, note le reste en §16 et arrête-toi proprement** : mieux vaut trois parties finies que six à moitié.
- **Autonomie** : plan en une ligne puis enchaîne. Tu t'arrêtes pour Romain à deux moments seulement : la création des clés et secrets, et l'essai sur iPhone.
- **Mise en ligne** : aperçu essayé, projet Supabase **dev d'abord**, production ensuite, dans l'ordre de LIVRAISON.
- Romain n'est pas développeur et dicte à la voix : chaque geste à faire est un pas-à-pas court, un geste par ligne, avec le nom exact du bouton.

# À LIRE, dans cet ordre
1. `CLAUDE.md`, `docs/conception-resume.md`.
2. **[`34-v4-reference.md`](34-v4-reference.md) en entier**.
3. `docs/conception.md` : §4.5, §5.6 (en entier), §6.3, §9.4, §11.
4. Code : `src/features/connector/*`, `supabase/functions/claude-connector/index.ts`, `scripts/deploy-connector.mjs`, `docs/supabase/001` à `003` et leurs tests PGlite, `src/features/account/*` (client, synchronisation), `vite.config.ts`, `src/lib/ics.ts`, `src/features/agenda/calendarExport.ts`, `src/features/search/*`, `src/features/today/*`, `src/ui/illustrations.tsx`, `src/ui/Appearance.tsx`.
5. **Documentation officielle, à consulter dans la session** (ces points changent, ne te fie pas à ta mémoire) : Supabase (planifier une fonction avec `pg_cron` et `pg_net`, Vault, secrets), WebKit et Apple (Web Push pour les apps de l'écran d'accueil), RFC 4791 et 6578 (CalDAV), RFC 8291 et 8292 (Web Push), Apple (mots de passe d'app, Raccourcis).

# RÈGLES DE SÉCURITÉ (elles priment sur tout le reste)
1. **Le mot de passe d'app Apple se tape une seule fois, par Romain, dans l'écran de l'app.** Jamais dans un chat, un fichier, un journal, une capture, un test, une adresse. Si Romain te le dicte ou le colle : ne l'utilise pas, dis de le révoquer sur le site d'Apple et d'en créer un autre.
2. Aucune clé dans le dépôt ni dans le JavaScript de l'app, sauf la clé **publique** VAPID et la clé publique Supabase.
3. Chaque table nouvelle : sécurité par ligne, droits retirés par défaut, **test PGlite avec deux comptes**, et un test « sans compte ».
4. Rien de privé (santé, argent, sommeil, sport, ressenti) dans une notification, le Calendrier Apple, une réponse de Claude ou un journal de serveur.
5. Les fonctions serveur n'écrivent dans leurs journaux ni contenu, ni jeton, ni mot de passe, ni en-tête d'autorisation.
6. Une panne d'un service extérieur ne bloque **jamais** l'app : elle marche hors ligne comme avant.
7. Réservé aux comptes autorisés (même liste que le connecteur), tant que Romain ne dit pas autre chose.

---

# PARTIE A — UNE APP VIVANTE

## A1. L'arbre
- L'illustration de M29 s'anime par ses groupes : les deux masses de feuillage oscillent de ± 1,5°, le tronc de ± 0,4°, cycles de 5 à 8 s décalés, `transform` seulement, `transform-origin` au pied de chaque branche. À peine visible : si on le remarque sans regarder l'arbre, c'est trop.
- Il suit la **saison** : printemps en fleurs, été plein, automne aux tons chauds de la palette avec trois feuilles qui tombent, hiver branches nues et un peu de neige.
- Un appui : il frémit 0,6 s. Rien d'autre.
- **Dessin** : quatre variantes de feuillage sur le **même** tronc, pour que la carte ne change ni de taille ni de cadrage. Traits de 1,5 à 2 px, formes pleines arrondies, trois tons d'une même couleur de la palette (clair, moyen, foncé). Passage d'une saison à l'autre : simple fondu à l'ouverture suivante, jamais sous les yeux.
- Lisible dans une palette sombre : le tronc garde 3:1 de contraste avec la carte. Relis-le en Graphite, Sauge, Bleu et dans une palette rose.
- **Toujours aucun XP ni niveau** : ce système viendra plus tard. N'invente ni règle ni chiffre.

## A2. Les particules
Sur **Aujourd'hui seulement**, derrière les cartes, jamais devant un texte.

| Période | Effet |
|---|---|
| Printemps (mars à mai) | pétales |
| Été (juin à août) | petites lumières, le soir seulement (après 20 h) |
| Automne (septembre à novembre) | feuilles |
| Hiver (décembre à février) | flocons |
| 24 et 25 décembre | flocons et étoiles |
| 31 décembre et 1er janvier | confettis fins, une seule salve à l'ouverture |
| 14 février | petits cœurs parmi les flocons |
| Pâques (dimanche et lundi, date calculée) | pétales et petits œufs |
| 14 juillet | trois feux d'artifice stylisés, une fois |
| 31 octobre | feuilles et chauves-souris |

- `ambience.ts`, pur et testé : `ambienceFor(date, time)`. Pâques par le calcul grégorien, vérifié sur dix années connues.
- 18 particules au plus sur ordinateur, 10 sur téléphone. Formes SVG originales, 8 à 16 px, opacité 0,15 à 0,45, couleurs de la palette. Chute 9 à 16 s, légère dérive. CSS `transform` et `opacity` uniquement.
- **Arrêt** : onglet caché, mouvement réduit, économie de données (`saveData`), feuille ou dialogue ouvert, et zone cours (jamais montées, test).
- **Finitions** : tailles, vitesses et départs variés mais **tirés d'une graine fixe** (la date), pour des captures stables. Les particules naissent au-dessus de l'écran et s'effacent sur les 80 derniers pixels, jamais de disparition nette ni de barre de défilement. Moitié moins dans une palette sombre, où elles ressortent plus. Elles entrent 1 s **après** la fin de l'animation d'ouverture, en fondu de 0,8 s.
- Un flocon n'est pas un astérisque et une feuille n'est pas un ovale : dessine deux ou trois formes par effet. Les fêtes restent sobres, sans texte ni personnage.
- `aria-hidden`, `pointer-events: none`. Mesure : pas plus de 2 % de processeur au repos sur le PC ; aucune image sautée au défilement.

## A3. Petites animations des cartes
- Sommeil : la lune monte le long de l'arc. Écran : la barre se remplit. Habitudes : fleurs de M30. Bannière : le décor suit l'heure (aube, jour, soir, nuit) en quatre variantes de la couleur de la palette, texte toujours lisible (contraste testé sur les quatre).
- Une seule fois à l'arrivée sur la page.
- **Bannière** : aube 5 h à 9 h (soleil bas, deux nuages), jour 9 h à 18 h (soleil haut), soir 18 h à 22 h (soleil couchant, collines), nuit 22 h à 5 h (lune, six étoiles dont deux scintillent en 4 s). Dessin à droite, un tiers de la largeur au plus, jamais sous le texte ; au téléphone, réduit de moitié et en bas à droite.
- **Pièces de ta vie** : au survol ou à l'appui, un seul détail bouge (la vapeur d'une tasse, un haltère, la lumière d'une fenêtre), 0,5 s.

## A4. Le réglage
Paramètres → Apparence → **« Ambiance »** : Complète (défaut), Légère (arbre et cartes, sans particules), Aucune. Case « Fêtes » à part. Bouton « Voir » qui joue une saison choisie pendant 5 s, dans un cadre de 160 px à l'intérieur de la carte de réglage (pas en plein écran). Clé d'appareil `dashboard-cours:ambiance`, hors des données. Si l'appareil demande moins de mouvement, une ligne le dit : « Ton appareil demande moins d'animations : elles sont coupées. »

---

# PARTIE B — LE CALENDRIER APPLE, DANS LES DEUX SENS

## B1. Ce qui est connu, ce qui est à vérifier
- iCloud parle **CalDAV** : adresse de départ `https://caldav.icloud.com`, identifiant Apple et **mot de passe d'app** (l'identification à deux facteurs doit être active). Le serveur réel du compte est un autre hôte (`pXX-caldav.icloud.com`) : **suis la découverte** (`current-user-principal`, puis `calendar-home-set`), n'écris jamais ce nom en dur.
- Changer le mot de passe du compte Apple révoque les mots de passe d'app : prévois « Ton accès Apple a expiré ».
- La lecture des seuls changements (`sync-collection`, RFC 6578) est décrite comme **partielle** chez iCloud selon les sources : essaie-la, et retombe sur la comparaison des `ETag` sur la fenêtre de dates. Aucun avertissement instantané d'Apple : on interroge.
- Un navigateur ne peut pas appeler iCloud directement (pas d'en-têtes CORS) : tout passe par une fonction serveur.

## B2. Architecture
- Fonction **`apple-calendar`** (code dans `src/features/appleCalendar/`, regroupé comme le connecteur ; généralise `deploy-connector.mjs` en `deploy-function.mjs <nom> <ref>` et garde l'ancien nom comme alias). Appelée par l'app **avec le jeton de l'utilisateur**. **Pas de clé de service, pas de tâche planifiée** : la synchronisation se fait quand l'app est ouverte, ce qui suffit pour ce qu'on y voit.
- Quand : à l'ouverture, au retour sur l'app, 5 s après un changement d'événement, puis toutes les 5 min tant que l'app est visible. Un seul appel à la fois.
- Script `docs/supabase/004-apple-calendar.sql` :
  - `calendar_links` : une ligne par compte : identifiant Apple, mot de passe **chiffré** (AES-GCM, clé `CALENDAR_ENCRYPTION_KEY` en secret de la fonction, vecteur unique par chiffrement, version de clé), adresse du calendrier choisi, jeton de synchronisation, dernière réussite, dernière erreur. L'app peut lire **l'état**, jamais la colonne chiffrée (vue ou droits par colonne).
  - `calendar_items` : correspondance `event_id` ↔ `uid` ↔ `href`, `etag`, empreinte du contenu des deux côtés, sens d'origine.
- Client CalDAV écrit à la main (`PROPFIND`, `REPORT`, `PUT` avec `If-Match` ou `If-None-Match: *`, `DELETE` avec `If-Match`), lecture XML sans dépendance dans Deno : un petit lecteur testé sur de vraies réponses rendues anonymes, tolérant aux préfixes d'espace de noms. Dépendance nouvelle : seulement avec l'accord de Romain.
- **Anti-détournement** : la fonction n'appelle que `caldav.icloud.com` et `*.icloud.com`, en HTTPS, redirections comprises, et refuse tout autre hôte.

## B3. Ce qui passe
| De l'app vers Apple | D'Apple vers l'app |
|---|---|
| rendez-vous, sorties, anniversaires, perso, échéances | tous les événements des calendriers choisis |
| tâches et devoirs : **non** par défaut (interrupteur) | — |
| bloc « Cours 8 h – 18 h » : **non** par défaut (interrupteur) | — |
| **jamais** : santé, sport, argent, sommeil, habitudes, ressenti, notes d'un événement | invitations refusées, calendriers d'abonnement : non |

- Un calendrier **à part**, « Dashboard », créé par l'app chez Apple, reçoit ce que l'app envoie. L'app **n'écrit et ne supprime que là**. Les autres calendriers choisis sont **en lecture seule** : l'app montre leurs événements avec une petite pomme dessinée pour l'app (pas le logo d'Apple) et « Modifier dans Calendrier ».
- « Dans les deux sens » concerne donc le calendrier « Dashboard » : créé, déplacé, renommé ou supprimé d'un côté, ça suit de l'autre. Explique-le à Romain en une phrase, et propose en fin de mission l'écriture dans un autre calendrier si le besoin existe.
- Événements venus d'Apple : `CalendarEvent` d'id `apple-<empreinte de l'uid>`, champ optionnel `source?: 'apple'` (`SCHEMA_VERSION` 19 avec sa migration, sa fusion, son import, son export). Exclus de l'export .ics. Fenêtre : 30 jours passés, 365 à venir.
- **Nouvel événement créé chez Apple dans « Dashboard »** : il entre en catégorie `autre`, modifiable ; l'app ne devine pas. **Échéance modifiée chez Apple** (date, heure, titre) : jamais appliquée seule, elle est **proposée** (« Ton DS de maths a changé de jour dans Calendrier : du 14 au 15 ? »), comme une suppression. Une échéance compte trop pour bouger sans un oui.
- **Claude ne lit pas** les événements venus des calendriers Apple en lecture seule (`source: 'apple'`) : ils peuvent parler de santé ou d'autres personnes. Refus en lecture et en écriture, exclus du contexte copié et des rapports, avec test. C'est un choix par défaut : dis-le à Romain dans le compte rendu.
- Un titre ou une note venu d'une invitation est du **texte affiché tel quel** : ni Markdown, ni lien actif, ni HTML. 200 caractères pour le titre ; les notes, participants et pièces jointes ne sont pas importés.
- Identifiant d'une occurrence dépliée : empreinte de l'`uid` **et** de sa date d'origine (`RECURRENCE-ID`), sinon deux semaines s'écraseraient.
- Répétitions : l'app connaît chaque semaine, mois, année avec fin. Une règle plus complexe (deux fois par semaine, exceptions) est **dépliée** en occurrences à la lecture, jamais réécrite chez Apple. Fuseaux : tout converti en heure de Paris ; événement d'une journée sans décalage d'un jour ; événements sur plusieurs jours (l'app n'a qu'une date : un élément par jour, dix au plus).

## B4. Conflits et suppressions
- Changé d'un seul côté : ce côté gagne. Changé des deux côtés : champ par champ ; même champ changé → **la version d'Apple reste, celle de l'app est proposée** dans l'écran Synchronisation (« Calendrier et app disent deux choses »). Jamais d'écrasement muet.
- Supprimé d'un côté, inchangé de l'autre : supprimé, avec « Annuler ». Supprimé d'un côté et modifié de l'autre : **on garde**.
- **Garde-fou** : si une synchronisation veut supprimer plus de 5 éléments, ou plus de 20 % des éléments, elle s'arrête et demande. Une réponse vide ou une erreur n'est **jamais** lue comme « tout est supprimé ».
- Deux appareils synchronisent en même temps : verrou court en base et `ETag` ; jamais de doublon.

## B5. L'écran
Paramètres → **« Calendrier Apple »** :
1. Non relié : ce que ça fait en deux phrases, puis le pas-à-pas : site du compte Apple, Connexion et sécurité, Mots de passe d'app, créer, nommer « Dashboard ». Vérifie ces libellés dans l'aide d'Apple le jour même. Deux champs : adresse du compte Apple, mot de passe d'app (`type="password"`, `autocomplete="off"`, tirets et espaces tolérés). « Le mot de passe est chiffré et ne sert qu'à ton calendrier. »
2. Choix des calendriers à lire, avec leurs couleurs et leur nombre d'événements.
3. **Aperçu avant la première écriture** : « 12 rendez-vous vont vers Apple, 34 viennent d'Apple. » et un bouton. Rien ne s'écrit avant.
4. Relié : dernière synchronisation, « Synchroniser maintenant », interrupteurs, « Déconnecter » (efface le mot de passe chiffré tout de suite ; demande si les événements venus d'Apple restent ; laisse le calendrier « Dashboard » en place et le dit).
5. **Dans l'agenda** : un événement d'Apple a la couleur neutre de son calendrier (choisie parmi les tokens, jamais le code couleur d'Apple en dur), la petite pomme de 12 px à droite et « Calendrier Apple » dans son nom accessible. Il ne se glisse pas, ne se coche pas ; son panneau dit « Pour le changer, ouvre Calendrier. » Un calendrier se masque d'un appui dans les filtres.
6. **Pendant la synchronisation** : la petite icône existante tourne ; aucun écran d'attente, aucun message quand tout va bien. « À jour à 17 h 42 » dans Paramètres seulement.
7. Erreurs en clair : mot de passe refusé, expiré, iCloud injoignable, trop de demandes (attente croissante).

---

# PARTIE C — LES NOTIFICATIONS QUAND L'APP EST FERMÉE

## C1. Limites réelles de l'iPhone (à dire à Romain)
- Seulement pour l'app **installée sur l'écran d'accueil** (iOS 16.4 ou plus), et la permission se demande **après un appui**. Un refus est définitif dans l'app : il faut passer par Réglages, donc explique avant de demander.
- Chaque envoi **doit** afficher une notification : pas d'envoi silencieux.
- L'heure est approximative (une minute ou deux).

## C2. Architecture
- L'app calcule **elle-même** ses rappels des 7 prochains jours et les dépose sur le serveur : le serveur ne lit jamais les données de l'app.
- Script `005-reminders.sql` :
  - `push_devices` : abonnement (adresse, clés), nom de l'appareil, `focus_until`.
  - `push_reminders` : `send_at`, `kind`, `title`, `body`, `url`, `sent_at`, id déterministe (`<date>-<genre>`), 60 lignes au plus par compte.
- L'app remplace les rappels à venir à l'ouverture et quand quelque chose change (coché → le rappel disparaît). Deux appareils : ids déterministes, donc un seul rappel, envoyé à tous les appareils choisis.
- Fonction `send-reminders`, appelée chaque minute par `pg_cron` et `pg_net`, clé d'appel dans Vault. C'est la **seule** fonction qui utilise la clé de service, et son code ne touche **que ces deux tables** (test qui lit le source). `pg_cron` compte en UTC : `send_at` est un instant absolu calculé depuis l'heure de Paris, changements d'heure testés.
- Marque la ligne envoyée **avant** l'envoi, dans la même requête (`for update skip locked`), pour ne jamais envoyer deux fois. Un rappel vieux de plus de 15 min n'est plus envoyé. Réponse 404 ou 410 : abonnement supprimé.
- Chiffrement Web Push écrit avec WebCrypto (`aes128gcm`, VAPID ES256), testé avec l'exemple de la RFC 8291. Pas de dépendance.
- Service worker : garde `generateSW` et ajoute `workbox.importScripts: ['push-sw.js']` (fichier dans `public/`). `push` affiche, `notificationclick` ouvre la bonne page (`./#/…`) en réutilisant la fenêtre ouverte. **Vérifie que l'annonce de mise à jour et le mode hors ligne marchent comme avant.**

## C3. Les rappels
Tous **désactivés au départ**, un interrupteur et une heure chacun, dans Paramètres → **« Rappels »** :

| Rappel | Heure proposée | Texte | Annulé si |
|---|---|---|---|
| Au réveil | 7 h (9 h le week-end) | « Bonjour. Trois habitudes pour commencer. » | fait |
| Au retour | 30 min après le dernier cours | « Un petit goûter ? » | fait |
| Le soir | 20 h 30 | « Une minute pour remplir ta journée. » | tout rempli |
| Au lit | 23 h | « Bientôt 23 h 30. » | nuit commencée |
| Rendez-vous | 30 min avant | « Dentiste à 17 h 30. » | déplacé, supprimé |
| Préparer demain | 21 h, veille de cours | « Ton sac pour demain ? » | sac prêt |
| Ta semaine d'argent | dimanche 18 h | « Deux nombres à noter. » | saisi |
| Médicaments | aux moments choisis | « Un rappel pour toi. » | pris |

- **Aucun nom de médicament, montant ou mesure** dans le texte : l'écran verrouillé se voit. Le serveur ne doit pas l'apprendre non plus : dans `push_reminders`, les rappels de médicaments et d'argent ont `kind: 'autre'`, un id sans le mot, et une `url` vers l'accueil (l'app ouvre ensuite la bonne feuille).
- **Présentation** : titre de 30 caractères au plus, corps de 80 au plus, icône de l'app, `tag` = l'id du rappel (un rappel remplace le même). Un appui ouvre directement la feuille à remplir, pas seulement l'accueil. Pas de pastille rouge permanente sur l'icône de l'app.
- **Écran « Rappels »** : en haut l'état (« Autorisés sur cet iPhone », « Refusés : Réglages, Notifications, Dashboard Cours », « Installe d'abord l'app sur l'écran d'accueil »), puis une ligne par rappel : nom, phrase courte, heure (champ de 16 px), interrupteur de 44 px. Un interrupteur général. Les lignes sont grisées, pas cachées, quand tout est coupé. En bas, la liste des appareils avec « Retirer ».
- 5 par jour au plus (les rendez-vous d'abord). Rien entre 23 h 30 et 6 h 30. Vacances : « Au retour » et « Préparer demain » se taisent.
- Jamais de reproche, jamais de relance du même rappel.
- **Focus cours** : tant que l'app est ouverte dans la zone cours, elle repousse `focus_until` de 10 min toutes les 5 min ; le serveur ne lui envoie rien pendant ce temps et n'envoie pas non plus après coup, sauf un rendez-vous encore à venir. L'app n'affiche elle-même aucun rappel.
- Bouton « M'envoyer un essai ».
- La tâche de Claude de 19 h (bilan du soir) existe déjà : rappelle à Romain d'en garder une seule des deux si ça fait double.

---

# PARTIE D — LES PAS ET LE POIDS, PAR UN RACCOURCI IPHONE (essai)
- Une app web ne peut pas lire Apple Santé. **Piste** : un raccourci iPhone lit les pas du jour et le dernier poids, et les envoie.
- **Limite à annoncer** : les données de santé semblent illisibles quand l'iPhone est **verrouillé** ; une automatisation à heure fixe peut donc échouer. Essaie plutôt un déclencheur qui suppose l'iPhone déverrouillé (ouverture d'une app, par exemple l'app elle-même ou une app utilisée chaque soir). C'est un **essai** : dis honnêtement s'il est fiable.
- Serveur : script `006-health-inbox.sql`, deux tables : `health_tokens` (empreinte du jeton, nom, dernier envoi, révoqué) et `health_inbox` (les envois en attente). Une fonction SQL `submit_health(token text, payload jsonb)`, `security definer`, appelable avec la clé publique : elle cherche l'empreinte SHA-256 du jeton, valide (`date` à 3 jours près, `steps` 0 à 100 000, `weightKg` 20 à 300), écrit dans `health_inbox` (30 lignes au plus par compte), répond `ok` ou une erreur courte. Jeton inconnu : même réponse et même délai qu'un jeton révoqué. Limite : 30 envois par jour.
- L'app, à l'ouverture, prend les lignes, les écrit dans `healthLogs` (`stepsSource: 'raccourci'`, une saisie à la main n'est jamais remplacée) et les efface du serveur.
- Écran : Santé → « Recevoir mes pas » : crée un jeton (montré **une fois**, bouton Copier), le révoque, montre le dernier envoi. Guide pas à pas du raccourci, action par action, noms français vérifiés sur l'iPhone de Romain.
- Si l'essai échoue après deux tentatives sérieuses : retire l'écran, garde la saisie à la main, écris pourquoi en §11.

---

# PARTIE E — CLAUDE ET LA RECHERCHE

## E1. Claude
- Nouvel outil **`update_day`** du connecteur : `{ date, done?: id[], undone?: id[], skipped?: id[], journal?, note? }`. Il ne touche qu'aux coches **à la main**, à 3 jours près, fusionne avec l'existant (n'écrase jamais une liste entière) et passe par le même contrôle de révision que `write_items`. Une habitude automatique est refusée avec la raison, sauf `cours`, qui se coche aussi à la main (règle de M30).
- `get_evening_review` ajoute : habitudes du jour pas encore cochées, tâches du jour et de demain, préparation du sac. Pour l'écran, le coucher et l'entraînement : « se coche seule dans l'app », **sans dire si c'est fait** (ce serait révéler une donnée privée).
- **Dicter sa journée** : Romain dit « j'ai fait mon lit, mes devoirs, et demain je dois appeler le dentiste » ; Claude coche deux habitudes, ajoute une tâche, et répète ce qui a été fait en une phrase. Si Romain parle de sommeil, de poids, d'argent ou d'humeur : « Ça, note-le dans l'app, je n'y ai pas accès. » Écris-le dans la consigne du Projet, avec trois exemples.
- `write_items` garde ses refus. Mets à jour la description de chaque outil, la consigne (`01`), les prompts du soir (`02`) et le bilan (`25`).

## E2. La recherche générale
- Nouveaux groupes : **À faire** (tâches), **Habitudes** (noms seulement), **Onglets et réglages** (« argent » → l'onglet, « ambiance » → le réglage ; synonymes : dodo, sous, muscu, thème).
- Toujours exclus : santé, argent, sommeil, écran, sport, ressenti, journal, notes, points faibles. Le nom de l'onglet peut sortir, jamais son contenu (test par valeur témoin).
- « + dentiste mardi 17 h » dans la recherche propose « Ajouter » avec la compréhension de M31.

---

# PARTIE F — VÉRIFIER LA SYNCHRONISATION
Une vraie relecture, pas une formalité :
1. Scénario automatisé, deux navigateurs et le faux Supabase, sur **toutes** les collections de la V4 : modification des deux côtés hors ligne, suppression contre modification, un appareil encore en version d'avant (il doit refuser proprement et demander de recharger, sans rien perdre), horloges décalées de 3 min.
2. Une journée type sur deux appareils (réveil sur le téléphone, soirée sur le PC, coucher sur le téléphone) : **zéro conflit affiché**.
3. Taille du document après un an simulé de V4 : chiffre-la. Au-delà de 1,5 million de caractères, propose un plan (résumé des vieilles journées), sans l'appliquer.
4. Rapidité : ouverture de l'app et envoi avec un an de données.
Corrige ce que tu trouves, un commit par défaut, un test par correction.

---

# CAS LIMITES (chacun avec son test)
- **Ambiance** : minuit passé app ouverte (la saison change à la prochaine ouverture) ; réglage changé pendant une chute ; 29 février ; Pâques en mars et en avril.
- **Calendrier** : événement déplacé d'un calendrier Apple à un autre ; « Dashboard » supprimé ou renommé chez Apple (demander avant de le recréer) ; coupure entre l'écriture chez Apple et l'écriture de la correspondance (retrouver l'événement par son `uid`, pas de doublon) ; réponse 412 (relire, puis refaire) ; 507 et 503 ; événement sans titre (« Sans titre ») ; fin avant le début ; événement qui passe minuit ; fuseau étranger ; compte Apple changé ; sauvegarde restaurée pendant que le calendrier est relié (aperçu obligatoire avant d'écrire).
- **Notifications** : permission retirée dans Réglages ; app réinstallée ; deux iPhone ; rappel supprimé à la minute de l'envoi ; app hors ligne trois jours (les rappels déjà déposés partent, puis plus rien après 7 jours) ; nuit du changement d'heure.
- **Raccourci** : deux envois le même jour ; pas à zéro ; jeton révoqué ; date d'hier après minuit.

# HORS PÉRIMÈTRE
XP et niveaux ; Rappels et Notes d'Apple ; Google Agenda ; écriture dans les calendriers Apple autres que « Dashboard » ; app de l'App Store ; résumé des vieilles journées ; ouverture des données privées à Claude.

# DÉMARCHE (un commit par étape, chaque partie livrable seule)
1. **A** : ambiance, arbre, particules, réglage.
2. **F** : tests de synchronisation et corrections.
3. **C** : tables, fonction, service worker, réglages, essai.
4. **B** : table, chiffrement, client CalDAV en **lecture**, aperçu, puis écriture, puis conflits et garde-fou. L'écriture n'est activée qu'après l'essai de Romain sur un calendrier vide.
5. **E** : outil, consignes, recherche.
6. **D** : essai du raccourci.
7. Relecture, `/security-review` sur la branche, documentation, version 4.4.0.

# CRITÈRES D'ACCEPTATION
1. Aucune particule, aucun rappel dans Focus cours ; tout s'arrête en mouvement réduit.
2. Un secret cherché dans le dépôt, le JavaScript construit, les journaux et les réponses des fonctions : introuvable. Le mot de passe Apple ne peut être relu par personne, Romain compris.
3. Deux comptes : aucune ligne de l'un n'est visible par l'autre, dans les six nouvelles tables (tests).
4. Un rendez-vous créé dans l'app apparaît chez Apple, et l'inverse ; déplacé, il suit ; supprimé, il suit ; jamais de doublon après dix synchronisations de suite.
5. Réponse vide, coupée ou en erreur d'Apple : **rien n'est supprimé** (tests).
6. L'app n'écrit et ne supprime jamais hors du calendrier « Dashboard » (test sur chaque requête émise).
7. Un rappel n'arrive pas si la chose est faite, n'arrive jamais deux fois, et ne montre rien de privé.
8. Hors ligne, et avec Supabase ou iCloud en panne, l'app s'ouvre et marche.
9. Dicter sa journée à Claude coche et ajoute juste ; une donnée privée est refusée.
10. Les scénarios de la partie F passent.
11. Anciennes sauvegardes acceptées ; sauvegarde figée verte.

# CONTRÔLES
- **Tests** : saisons et Pâques ; chiffrement (aller-retour, texte modifié refusé, mauvaise clé) ; lecture XML et iCalendar (fuseaux, journée entière, répétitions, lignes repliées) ; matrice des conflits B4 en entier ; garde-fou ; rappels (heures d'été et d'hiver, plafond, annulation, focus) ; PGlite pour les scripts 004 à 006 ; connecteur ; recherche.
- **Captures** : Aujourd'hui dans les quatre saisons et trois fêtes, clair et sombre ; réglages Ambiance, Rappels, Calendrier Apple dans chaque état.
- **Avec Romain, sur l'iPhone** : permission, notification app fermée, appui dessus ; rendez-vous dans les deux sens ; raccourci. Note le résultat de chacun.

# LIVRAISON
Référence §14, avec en plus, dans cet ordre, **dev puis production** :
1. Romain exporte une sauvegarde.
2. Scripts SQL 004 à 006 dans l'éditeur SQL de Supabase (Romain colle, tu donnes le texte exact et ce qui doit s'afficher).
3. Clés : une commande **locale** les crée et les pose en secrets de la fonction sans les afficher ; rien dans le chat. Clé publique VAPID dans les variables de Vercel. La clé de chiffrement est sauvegardée par Romain dans son gestionnaire de mots de passe.
4. Fonctions déployées, puis contrôle : sans jeton, toutes répondent 401.
5. Merge, connecteur redéployé, planification activée **en dernier**.
6. Appareils rechargés, consigne recollée.
Marche arrière écrite d'avance pour chaque partie (désactiver la planification, déconnecter le calendrier, révoquer le jeton).

# DOCUMENTATION
Conception §4.5, §5.1, §5.6 (nouvelles tables, fonctions et la **seule** clé de service), §6.3, §9.4, §11 (limites iPhone et iCloud), §12, §13, §16 ; résumé ; `CLAUDE.md` ; guides pour Romain : calendrier Apple, rappels, raccourci ; README ; `.env.example` (noms seulement).

# COMPTE RENDU
Par partie : fait, essayé en vrai ou non, limites. Où tout couper. Choix par défaut appliqués. Lint, tests, build, relecture de sécurité. Demande une sauvegarde. Puis la suite possible hors V4.4 : XP et arbre qui grandit, Objectifs, Journal, Maison, Soin de soi, économies, Voyage : demande à Romain lequel en premier.
