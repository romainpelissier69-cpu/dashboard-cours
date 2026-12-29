# Premier remplissage de tes données

À faire **une seule fois**, directement sur le site de production (https://dashboard-cours.vercel.app),
dans l'appareil principal (conseil : l'app installée sur le téléphone, voir [`03-transferer-ses-donnees.md`](03-transferer-ses-donnees.md)).
Jamais en local ni sur un aperçu Vercel : leurs données sont séparées et seraient perdues.

## Raccourci : tu as déjà tes données

- **Elles sont dans le navigateur du PC** : PC → Paramètres → **Exporter (JSON)**, puis importe ce fichier sur le téléphone
  ([`03-transferer-ses-donnees.md`](03-transferer-ses-donnees.md)). Ensuite, complète seulement ce qui manque (étapes 1 et 4 à 6).
- **Tu as gardé le fichier d'import préparé le 18 novembre** (dossier `dashboard-cours-donnees` du PC, matières, emploi du temps
  et DS) : il est toujours valide. Importe-le, puis fais les étapes 1, 5 et 6.

## L'ordre

1. **Paramètres**
   - Planning de révision : début et fin de journée, temps maximal par jour (semaine et week-end), séances minimale et maximale.
   - Calendrier scolaire : ajoute les vacances de ta zone pour l'année ; vérifie la semaine paire ou impaire
     (bouton « Cette semaine est… » si ton lycée compte autrement).
2. **Matières**, coefficients et profs (écran Matières, ou un import préparé par Claude).
3. **Emploi du temps** : les créneaux fixes de chaque semaine (cours, sport, trajets), dans l'Agenda ou par import.
4. **DS et compositions** déjà annoncés (écran Échéances, ou import).
5. **Fiches** déjà écrites (import préparé par Claude, ou écran Matières → la matière → Nouvelle fiche).
6. **Sauvegarde tout de suite** : Paramètres → **Exporter (JSON)**, range le fichier (iCloud Drive, mail…),
   puis ouvre **Planning** : tes 2 prochains DS et leurs fiches à cocher s'y affichent (choisis d'abord le programme de chaque DS dans Échéances).

## Ce qu'il faut donner à Claude (à cocher)

- [ ] Matières avec leur coefficient et le nom du prof
- [ ] Emploi du temps : une photo nette, plus les semaines A / B s'il y en a
- [ ] Activités fixes : sport, trajets (jours et heures)
- [ ] Dates des vacances de ta zone
- [ ] DS et compositions connus : matière, date, heure, durée, ce qui tombe
- [ ] Fiches existantes : texte, photos ou PDF

## Prompt à coller dans ton Projet Claude

Commence une conversation dans ton Projet (la consigne de [`01-consigne-projet-claude.md`](01-consigne-projet-claude.md)
doit être à jour), colle le contexte de l'app (Paramètres → Restaurer ou importer → **Copier le contexte**), puis :

```text
[COLLE ICI LE CONTEXTE COPIÉ DANS L'APP]

Premier remplissage de mon Dashboard Cours. À partir de la photo de mon emploi du temps et des infos ci-dessous,
prépare UN bloc json avec :
- "subjects" : mes matières (couleurs bien distinctes) ;
- "busySlots" : tous mes cours de la semaine (un créneau par cours, heures consécutives fusionnées),
  mon sport et mes trajets ("schoolDaysOnly": true pour les trajets) ;
- "holidays" : mes vacances ;
- "deadlines" : mes DS et compositions connus ("ficheIds": [] s'ils portent sur toute la matière).
Si un horaire de la photo est illisible ou ambigu, demande-moi avant de répondre au lieu de deviner.
Avant le bloc, liste en 5 lignes au plus ce que tu as supposé.

Matières, coefficients, profs : [À COMPLÉTER]
Semaines A / B : [À COMPLÉTER ou « aucune »]
Sport et trajets : [À COMPLÉTER]
Vacances (zone [A/B/C]) : [À COMPLÉTER]
DS et compositions : [À COMPLÉTER]

[AJOUTE LA PHOTO DE TON EMPLOI DU TEMPS]
```

Ensuite : App → **Paramètres → Restaurer ou importer** → colle la réponse → vérifie l'aperçu → **Appliquer l'import**.
Pour les fiches existantes, utilise le prompt n° 7 de [`02-prompts-du-soir.md`](02-prompts-du-soir.md), une matière à la fois.
