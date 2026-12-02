# Le bilan du soir préparé par Claude (V2.6, P2-M25) — 5 minutes, une seule fois

Chaque soir de semaine à **19 h**, Claude lit tes données (cours du jour, devoirs, DS de la semaine, fiches à revoir,
temps révisé) et t'envoie **le bilan à compléter** : un court résumé et quelques questions. Tu réponds quand tu veux,
même depuis l'iPhone, même en une phrase dictée. Claude annonce ce qu'il va enregistrer, puis met à jour ton journal,
tes devoirs (faits ou nouveaux) et tes fiches cochées ; ton temps de révision seulement si tu le lui demandes.
Il ne **supprime jamais rien** : s'il voit un élément en trop, il te dit de le supprimer dans l'app.
Tout passe par ton abonnement Claude, sans rien payer de plus. Pendant les vacances (celles saisies dans l'app),
il répond juste « Vacances : rien à faire ce soir ».

Avant de commencer : le connecteur « Dashboard Cours » doit être ajouté dans Claude (c'est fait depuis le guide
[`23`](23-claude-connecte.md)). Le serveur est déjà à jour (Claude l'a redéployé le 2026-12-02).

## 1. Recoller la consigne du Projet (1 minute)

Ouvre [`01-consigne-projet-claude.md`](01-consigne-projet-claude.md), copie **tout le bloc** et colle-le à la place de
l'ancien dans les instructions de ton Projet « Cours - App ». La nouvelle partie s'appelle **BILAN DU SOIR**.

## 2. Créer la tâche planifiée du soir (sur le PC, 3 minutes)

1. Va sur **claude.ai/code/routines** (ou, dans l'app Claude du PC : onglet **Code** → **Planifié** → **Nouvelle tâche**).
   Les noms peuvent être en anglais : « Scheduled tasks », « New task ».
2. **Nom** : `Bilan du soir`.
3. **Dépôt** : `dashboard-cours` (branche `main`). Claude y relit la consigne ; il ne touche pas au code.
4. **Texte (prompt)** : copie le bloc « Texte de la tâche planifiée » de [`02-prompts-du-soir.md`](02-prompts-du-soir.md),
   partie 9.
5. **Horaire** : du lundi au vendredi à 19 h. Si l'écran propose seulement « tous les jours » ou « chaque semaine »,
   choisis **Personnalisé** (« Custom ») et colle :

   ```text
   CRON_TZ=Europe/Paris 0 19 * * 1-5
   ```

   (Sans la partie `CRON_TZ=Europe/Paris`, l'heure serait celle de Londres.) Le départ peut avoir quelques minutes de retard.
6. **Connecteurs** : garde **Dashboard Cours** coché (tu peux décocher les autres).
7. **Notifications** (souvent dans « Paramètres avancés ») : coche **Push** pour être prévenu sur l'iPhone
   (et e-mail si tu veux). Si tu ne trouves pas ce réglage, dis-le à Claude dans une prochaine session.
8. Enregistre, puis clique **Exécuter maintenant** (« Run now ») pour un premier essai.

Sur l'iPhone : l'app Claude doit avoir le droit d'envoyer des **notifications** (Réglages → Claude → Notifications).

## 3. Le premier soir : répondre, puis vérifier dans l'app

1. À la notification, ouvre la conversation (dans l'app Claude, partie **Code**) et réponds aux questions. Si Claude te
   demande la permission d'utiliser un outil du connecteur (par exemple `write_items`), accepte.
2. Claude t'annonce ce qu'il va enregistrer, puis te donne le résumé (« 1 bilan du soir ajouté, 1 événement mis à jour… »).
3. Dans l'app du Dashboard (quelques secondes, ou recharge la page) :
   - **Agenda → vue Jour → Bilan du soir** : ton texte de la journée ;
   - tes **devoirs** cochés « fait » ou ajoutés, à la bonne date ;
   - une fiche que tu as dit avoir révisée est **cochée** dans Aujourd'hui ou Planning ;
   - **Paramètres → Claude connecté** : la ligne « Bilan du soir du … » dans les dernières modifications.

Pour mettre la tâche en pause (vacances longues, examens) : ouvre-la et désactive-la ; réactive-la à la rentrée.

## Si les tâches planifiées ne marchent pas : le rappel de l'iPhone (secours)

1. App **Raccourcis** → **Automatisation** → **+** → **Heure de la journée** : 19:00, **Hebdomadaire**, du lundi au
   vendredi, **Exécuter immédiatement**.
2. Actions : **Copier dans le presse-papiers** avec le « Message de secours » de la partie 9 de
   [`02-prompts-du-soir.md`](02-prompts-du-soir.md), puis **Ouvrir l'app** → Claude.
3. À 19 h, Claude s'ouvre : ouvre ton Projet « Cours - App », nouvelle conversation, **colle** et envoie.

## Ce qui n'a pas pu être vérifié par Claude

- La documentation officielle ne dit pas clairement où se règlent les **notifications** d'une tâche planifiée (étape 2.7),
  ni si la conversation d'une tâche s'ouvre bien depuis l'app de l'iPhone : c'est ton premier essai qui le dira.
- Claude n'a pas pu essayer le nouvel outil avec tes vraies données (il ne s'en sert jamais pour tester) : il a été vérifié
  sur une copie de base de données avec deux comptes fictifs.
- Chaque bilan compte dans les limites de ton abonnement Claude, comme une conversation.
