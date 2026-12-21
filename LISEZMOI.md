# Le chemin du Serpent

Une question Dragon Ball par jour, sur un chemin du Serpent façon Duolingo.

## Tester sur ton iPhone

Ouvre le lien de l'appli dans Safari en ajoutant `?joueur=test` à la fin, par exemple
`https://TON-COMPTE.github.io/chemin-du-serpent/?joueur=test`.

- Un badge « Test » apparaît en haut : tes réponses sont gardées à part et ne comptent pas dans son score.
- Appuie sur le badge pour effacer tes réponses de test et recommencer.
- Pour simuler un jour précis (vérifier le déblocage par date) : ajoute `?jour=2027-01-05`. Pour arrêter : `?jour=non`.
- Pour repasser en joueur normal sur ce téléphone : `?joueur=lui`.

## Passer au déblocage jour par jour

Dans `js/config.js`, remplace `UNLOCK_MODE: 'suite'` par `UNLOCK_MODE: 'date'`.
Chaque question s'ouvre alors à minuit le jour de sa colonne Date ; les jours manqués restent rattrapables.

## Modifier les questions

1. Modifie `questions.json` (une ligne par question, dans l'ordre des colonnes de la feuille :
   N°, Date, Question, Bonne réponse, 3 mauvais choix, Univers, Difficulté, Anecdote, Source).
2. Lance `node tools/build-data.mjs` : il régénère `js/data.js`, où les réponses sont brouillées.
3. Dans `sw.js`, change `VERSION` (par exemple `serpent-v2`) pour que les téléphones prennent la nouvelle version.

`questions.json` n'est pas mis en ligne (voir `.gitignore`), pour qu'on ne puisse pas y lire les réponses.

## Ajouter ou retirer une musique

1. Dépose le fichier (MP3 de préférence, moins de 3 Mo) dans le dossier `musiques`, ou retire-le.
2. Lance `node tools/list-music.mjs` : la liste des musiques est mise à jour.
3. Change `VERSION` dans `sw.js`, puis mets en ligne.

À chaque ouverture, l'appli choisit une musique au hasard. Quand elle se termine, elle en prend une autre.
La musique démarre au premier toucher sur l'écran : les téléphones ne jouent aucun son avant.
N'utilise que des musiques libres de droits : l'appli est publique.

## Notifications

- Chaque jour à 8 h (heure de Paris), une notification annonce la question du jour. À 20 h, un rappel part seulement s'il n'a pas encore répondu.
- Il les active avec la carte « Une notification chaque jour ? » sur le chemin, ou plus tard en bas de l'historique.
- Sur Android, ça marche directement dans Chrome. Sur iPhone, il faut d'abord ajouter l'appli à l'écran d'accueil.
- En mode test, le badge Test propose « Recevoir une notification de test ».
- Pour les recevoir sur ton iPhone : ouvre `test.html` dans Safari (https://saikasouls.github.io/chemin-du-serpent/test.html), ajoute-la à l'écran d'accueil depuis cette page, ouvre l'appli depuis l'icône « Serpent test », puis active les notifications. L'icône rouvre toujours `test.html`, qui remet le téléphone en mode test avant d'ouvrir l'appli.
- L'envoi est fait par Supabase : la fonction `daily-push` (dossier `supabase/functions`), lancée toutes les heures par la tâche planifiée `question-du-jour`. Les clés secrètes sont dans le coffre (Vault) de Supabase, jamais dans ce dossier.
- Si tu changes les dates ou les thèmes des questions, lance aussi `node tools/build-days.mjs` (il refait `supabase/functions/daily-push/days.ts`), puis redéploie la fonction `daily-push`.

## Transformation et Invocation

- Chaque bonne réponse donne de l'énergie : 1 si facile, 2 si moyenne, 3 si difficile (893 possibles sur l'année).
- Menu **Transformation** : son avatar se transforme à chaque palier. La liste ne montre que les formes atteintes ; la suivante, floue, attend au bout de la barre d'énergie.
- Paliers et images : (`FORMS` dans `js/config.js`, images `img/lui-0.jpg` à `img/lui-8.jpg`). L'Ultra Instinct maîtrisé demande 800, soit environ 90 % de bonnes réponses.
- Menu **Invocation** : il échange ses points contre des boules de cristal (8 points la boule, `BALL_PRICE`). Avec les 7, il invoque Shenron et écrit un vœu. Dépenser ne fait pas baisser son énergie.
- Le vœu est gardé en ligne (table `dragon`) et ton téléphone en mode test reçoit une notification, si les notifications y sont activées.
- À sa première visite de chaque menu, ton avatar le lui présente (textes `INTRO_TRANSFORMATION` et `INTRO_INVOCATION` dans `js/config.js`). Le bouton « Revoir l'explication » la rejoue.
- Pour marquer un vœu « exaucé » : badge **Test**, liste **Ses vœux**, bouton **Marquer exaucé**. Il le voit alors dans sa liste de vœux.

## Où sont gardées ses réponses

Dans la base Supabase « Quiz DBZ », table `answers` (une ligne par question jouée).
Les réponses sont aussi gardées sur son téléphone et renvoyées dès qu'il retrouve du réseau.
Une réponse envoyée ne peut ni être modifiée ni effacée depuis l'appli.

## L'installer comme une appli

- Android (Chrome) : ouvrir le lien, menu ⋮, « Ajouter à l'écran d'accueil ».
- iPhone (Safari) : bouton Partager, « Sur l'écran d'accueil ».
