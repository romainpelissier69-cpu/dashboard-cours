# Mon profil et mes copies : mise en place et essai (V2.5, P2-M23)

Ce guide t'explique comment préparer Supabase pour les photos et PDF de tes copies, puis quoi essayer sur ton iPhone.
Compte 10 minutes pour la partie Supabase (sur le PC), 15 minutes pour l'essai sur l'iPhone.

```text
Ton navigateur : titres, notes, analyses, « Mon profil »  ──(synchronisation, comme le reste)──▶  ton compte
Tes photos et PDF  ──(envoyés une fois, directement)──▶  espace de fichiers privé « copies » de ton compte
```

**Ce qui ne change pas** : le texte (titre, note, analyse, points forts et faibles) vit dans tes données, comme
les fiches, et se synchronise tout seul. Les **fichiers**, eux, ne sont **jamais** dans le navigateur ni dans une
sauvegarde JSON : ils vont dans l'espace de fichiers de Supabase, rangés dans **ton** dossier, visibles par toi seul.

> Les noms de menus de Supabase changent souvent. Si un intitulé ne correspond pas exactement, cherche le mot-clé
> indiqué entre guillemets ; en cas de doute, fais une capture et demande à Claude.

---

## 1. Préparer Supabase : d'abord le projet **dev**

1. Ouvre le projet **`dashboard-cours-dev`** → menu de gauche **SQL Editor** → **New query**.
2. Ouvre sur GitHub le fichier [`docs/supabase/002-copies-storage.sql`](../supabase/002-copies-storage.sql) (sur la
   branche de la PR tant qu'elle n'est pas mergée), bouton **Copy raw file**, colle tout dans l'éditeur.
3. **Run**. Résultat attendu : « Success. No rows returned ».
4. Vérifie : menu **Storage** → un espace (« bucket ») nommé **`copies`** existe, avec l'étiquette **Private**
   (pas « Public »). En cliquant dessus → réglages : taille maximale **10 MB**, types `image/jpeg`, `image/png`,
   `application/pdf`.

Ce script crée un espace de fichiers **privé** (aucun lien public possible) et trois règles : chaque compte peut
**lire**, **ajouter** et **supprimer** des fichiers **seulement dans son propre dossier**. Personne ne peut modifier
un fichier sur place. Il peut être relancé sans risque.

> Si Supabase répond « must be owner of table objects » : écris à Claude avec une capture (les droits de l'éditeur
> SQL ont pu changer) ; on passera par l'écran **Storage → Policies**.

## 2. Essayer sur l'aperçu Vercel (projet dev, aucune vraie donnée en jeu)

L'aperçu a une autre adresse que le vrai site : ses données sont vides au départ.
1. Ouvre l'aperçu de la PR (lien « Visit Preview » de Vercel dans la PR) **sur ton iPhone**.
2. Paramètres → **Importer** ta dernière sauvegarde JSON (ou ajoute juste une matière).
3. Paramètres → **Compte en ligne** → connecte-toi avec ton compte du projet **dev**.
4. Fais les essais de la partie 4.

## 3. Le projet de **production** (à faire dès que possible : la mission est déjà mergée)

La mission a été mergée le 2026-12-01 sans essai, à ta demande. Il reste **une seule chose indispensable** :
refaire la partie 1 dans le projet **`dashboard-cours`** (le vrai). Tant que ce n'est pas fait, l'app affiche
« Photos et PDF pas encore activés sur le serveur (script 002 du guide 21) » quand tu envoies un fichier ; la copie
(titre, note, analyse) est enregistrée quand même, et rien d'autre ne casse. Le projet dev et l'essai de la partie 2
sont facultatifs.

## 4. Ce qu'il faut vérifier sur l'iPhone

Page d'une matière → carte du prof, onglets **« Prof »** et **« Mon profil »**, puis carte **« Copies et sujets »**
(filtres Tout, Copies, Sujets).

1. **Mon profil** : ajoute deux points forts et deux points faibles, enregistre. Ils restent après fermeture de l'app.
2. **Ajouter une copie avec l'appareil photo** : « Ajouter » → « Prendre une photo » → photographie une feuille
   → titre, date, note (par exemple 14,5 sur 20) → Enregistrer. La miniature apparaît dans la liste.
3. **Ajouter depuis la photothèque** et **un PDF** (« Choisir un fichier » → Fichiers, par exemple un document
   numérisé avec l'app Notes). Le message des limites est affiché **avant** de choisir.
4. **Plein écran** : ouvre une copie → touche une miniature (ou « Plein écran ») : les pages s'affichent en grand,
   l'une sous l'autre ; pince pour zoomer ; un PDF s'ouvre dans la visionneuse de l'iPhone (« Ouvrir le PDF »).
5. **Copie de référence anonymisée** (dans l'onglet « Prof ») : cache le nom (pouce, recadrage dans Photos ou
   feutre) **avant** la photo. L'app demande de cocher « J'ai masqué le nom de l'élève » avant l'envoi : elle ne
   peut pas lire l'image, c'est toi qui vérifies.
6. **Deuxième appareil** (PC) : la copie, sa note et ses photos y apparaissent après la synchronisation.
7. **Supprimer** une copie : elle disparaît ; ses fichiers sont effacés du serveur environ une minute plus tard
   (le temps de pouvoir « Annuler »). Vérifiable dans Supabase → Storage → `copies` → ton dossier.
8. **Sans réseau** (mode avion) : le texte se modifie toujours ; les photos affichent « Hors ligne ».

## Limites à connaître

- **Par fichier** : photos réduites automatiquement (environ 0,1 à 0,5 Mo, 2 048 pixels de côté au plus, la
  position GPS cachée dans la photo disparaît) ; PDF de **10 Mo au plus** ; **20 fichiers** au plus par copie.
- **Formule gratuite de Supabase** : **1 Go** de fichiers pour tout le projet (toi et tes amis), soit environ
  2 000 photos ; **5 Go** de téléchargements par mois. Paramètres → Stockage affiche la place prise par tes fichiers.
- **Sans compte connecté**, ou si le script n'a pas été exécuté : le texte de la copie marche, l'envoi de fichiers
  est désactivé avec une explication.
- **Restaurer une vieille sauvegarde** ne ramène pas les fichiers d'une copie supprimée depuis : ils ne sont
  jamais dans la sauvegarde.
- **Supprimer le compte d'un ami** dans Supabase ne supprime pas ses fichiers (Supabase interdit de les effacer par
  une commande SQL) : avant, ouvre **Storage → `copies`**, sélectionne son dossier (son identifiant) et supprime-le.
- Une copie supprimée sur un appareil pendant qu'elle est modifiée sur l'autre devient un **conflit** (écran
  Synchronisation) : ses fichiers ne sont effacés qu'une fois le conflit réglé.
