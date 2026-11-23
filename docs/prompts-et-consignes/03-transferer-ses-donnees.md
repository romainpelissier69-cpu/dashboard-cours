# Transférer ses données (PC ↔ téléphone) et faire une sauvegarde

## Pourquoi le téléphone est vide

L'app n'a ni compte ni serveur : tes données sont enregistrées **dans le navigateur de l'appareil** où tu les as saisies.
Le téléphone ne voit donc pas ce qui est sur le PC. Pour l'y mettre, on **exporte un fichier** sur le PC
et on l'**importe** sur le téléphone. C'est rapide (2 minutes).

## Étape 0 : installer l'app sur le téléphone (une fois)

Sur iPhone, l'app installée sur l'écran d'accueil et le site ouvert dans Safari ont **chacun leurs propres données**.
Installe d'abord l'app, puis fais l'import **dans l'app installée** (celle que tu utiliseras tous les jours).

- **iPhone** : ouvre https://dashboard-cours.vercel.app dans **Safari** → bouton **Partager** → **Sur l'écran d'accueil**.
- **Android** : ouvre le site dans **Chrome** → menu **⋮** → **Installer l'application** (ou « Ajouter à l'écran d'accueil »).

L'app installée garde aussi mieux ses données : iPhone peut effacer celles d'un simple site non utilisé pendant plusieurs jours.
Pour vérifier : Paramètres → **Stockage** → « Protection contre l'effacement automatique : activée ».

## Étape 1 : exporter sur le PC

1. Sur le PC, ouvre le Dashboard Cours dans le **même navigateur que d'habitude** (celui où sont tes DS et tes compos).
2. Va dans **Paramètres** → carte **Sauvegarde** → **Exporter (JSON)**.
3. Un fichier `dashboard-AAAA-MM-JJ.json` arrive dans ton dossier **Téléchargements**.

Ce fichier contient tout : matières, fiches, DS et compos, emploi du temps, agenda, devoirs, bilans du soir, réglages.

## Étape 2 : envoyer le fichier sur le téléphone

Choisis le moyen le plus simple pour toi :

- **Mail à toi-même** avec le fichier en pièce jointe, puis sur le téléphone : ouvre la pièce jointe → **Enregistrer dans Fichiers**.
- **iCloud Drive** (app iCloud pour Windows) ou **Google Drive** : dépose le fichier sur le PC, il apparaît sur le téléphone.
- **WhatsApp / Messages à toi-même**, puis enregistre le document dans Fichiers.

Ce fichier contient tes données personnelles : ne l'envoie à personne d'autre.

## Étape 3 : importer sur le téléphone

1. Ouvre l'**app installée** sur le téléphone.
2. Menu → **Importer** (ou Paramètres → **Restaurer ou importer…**).
3. **Charger un fichier** → choisis `dashboard-AAAA-MM-JJ.json`.
4. Lis l'**aperçu** : tu dois voir tes matières, échéances, créneaux… en « ajout ».
5. **Appliquer l'import**, puis **Régénérer le planning**.

C'est fini : vérifie les écrans Aujourd'hui, Échéances et Agenda.

## Ensuite : garder les deux appareils à jour

Il n'y a pas de synchronisation automatique. Le plus simple :

- **Choisis un appareil principal** (conseil : le téléphone, puisque tu l'as toujours sur toi) et saisis tout dessus :
  imports du soir, bilan du soir, devoirs, statuts de révision.
- Quand tu veux retrouver tes données sur l'autre appareil, refais les étapes 1 à 3 **dans ce sens-là**
  (exporter depuis le principal, importer sur l'autre).

Ce qu'il faut savoir sur l'import d'une sauvegarde :

- Un élément qui existe des deux côtés (même identifiant) prend la version **du fichier**.
- Les **réglages** du planning sont remplacés par ceux du fichier.
- L'import **ne supprime rien** : un élément supprimé sur un appareil restera sur l'autre ; supprime-le à la main.
- Case **« Garder mes statuts de révision actuels »** dans l'aperçu :
  laisse-la cochée pour un import du chat Claude ;
  **décoche-la** quand tu importes une sauvegarde de ton appareil principal, pour récupérer ses statuts de révision.

## Sauvegarde régulière

Même avec un seul appareil, exporte une fois par semaine (Paramètres → **Exporter (JSON)**) et range le fichier
(iCloud Drive, Google Drive, mail). L'app te le rappelle quand ça fait longtemps. Si tu changes de téléphone ou vides le navigateur,
tu restaures ce fichier avec l'étape 3.
