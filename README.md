# Nutri-Sport

Site et app de Myfit : questionnaire d'inscription, programme nutrition, recettes, suivi, espace coach.

Front seul (Vite + React 18). Pas encore de base de données : tout vit en mémoire et se réinitialise au rechargement de la page. Voir « À faire avant d'ouvrir au public ».

## Lancer le site en local

```bash
npm install
npm run dev
```

Site en ligne : https://nutri-coach-demo-chi.vercel.app (compte Vercel de Myfit). Chaque push sur la branche `main` est déployé par Vercel.

## Travailler à deux

Myfit est propriétaire du dépôt GitHub et du projet Vercel. Max, qui a créé le site, garde un accès collaborateur pour faire les modifications demandées.

- Avant de commencer : `git pull`.
- Après chaque changement : `npm run build`, un commit court qui dit ce qui change, puis `git push`.
- Un changement à la fois, pour ne pas se marcher dessus.

## Les pages

| Adresse | Contenu |
|---|---|
| `#/` | Page d'accueil |
| `#/commencer` | Questionnaire d'inscription, résultat, formules, paiement |
| `#/commencer?code=XXXXXX` | Questionnaire avec un code d'accès offert déjà rempli |
| `#/client` | App de l'abonné (cadre de téléphone sur ordinateur) |
| `#/coach` | Espace de Myfit : élèves, fiches, messages, accès offerts. Aucun lien public n'y mène. |
| `#/coach/eleve/<id>` | Myfit ouvre l'app d'un élève, telle que l'élève la voit |
| `#/credits` | Crédits des photos (licences Wikimedia) |

## Réglages à connaître

### Paiement Whop

Fichier `src/lib/plans.js` :

- `PLANS` : nom, prix mensuel et contenu de chaque formule. Les prix doivent être les mêmes que sur Whop.
- `WHOP` : le lien de paiement Whop de chaque formule.

Dans chaque lien Whop, régler « Redirect after checkout » sur :

```
https://nutri-coach-demo-chi.vercel.app/#/commencer?paye=1
```

Au retour de Whop, le compte est créé et l'app s'ouvre. Tant qu'un lien est vide, l'inscription à cette formule se termine sans paiement.

### Accès offerts

Dans l'espace de Myfit, le bouton « J'offre un accès gratuit » crée un code de 6 caractères et un lien. La personne s'inscrit avec ce code sans passer par Whop. Chaque code sert pour une seule inscription.

### Voix du questionnaire

Les questions sont lues à voix haute. Sans fichiers audio, c'est la voix du navigateur qui les lit. Pour une voix ElevenLabs :

```bash
ELEVENLABS_API_KEY=... ELEVENLABS_VOICE_ID=... node scripts/voice.mjs
```

Le script crée les MP3 dans `public/voice/` et la liste `src/funnel/voice.json`.

### Textes

Les textes du questionnaire (questions, confirmations après chaque réponse, citation de Myfit) sont dans `src/funnel/script.js`.

## À faire avant d'ouvrir au public

1. **Base de données et comptes.** Aujourd'hui, un compte créé disparaît au rechargement de la page, et Myfit ne voit pas les élèves inscrits depuis un autre appareil. Il faut brancher une base de données avec de vrais comptes (Supabase, comme dans l'app d'origine Nutri Coach).
2. **Connexion admin.** L'espace `#/coach` est ouvert à quiconque connaît l'adresse.
3. **Vérification des paiements.** Le site ne vérifie pas auprès de Whop que le paiement a eu lieu : il fait confiance au retour `?paye=1`. Il faut un serveur qui reçoit les webhooks Whop (`payment.succeeded`) et active le compte.
4. **Prix** dans `src/lib/plans.js` : vérifier qu’ils sont les mêmes que sur Whop. Les trois liens Whop sont renseignés.
5. **Textes à valider par Myfit** : sa citation et la phrase « depuis trois ans » dans `src/funnel/script.js`.
6. **Mentions légales, confidentialité, contact** : obligatoires pour vendre un abonnement en France.
7. **Nom de domaine** : l'adresse Vercel contient encore « demo ».
