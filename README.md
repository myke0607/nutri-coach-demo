# Nutri-Sport

Site et app de Myfit : questionnaire d'inscription, programme nutrition, recettes, suivi, espace coach.

Vite + React 18, avec Supabase pour les comptes et les données (élèves, programmes, pesées, messages, photos, accès offerts). Voir « Mise en place Supabase » et « À faire avant d'ouvrir au public ».

## Lancer le site en local

```bash
npm install
npm run dev
```

Le site lit l'adresse et la clé publique de Supabase dans un fichier `.env.local` (jamais commité) :

```
VITE_SUPABASE_URL=https://sveaxqgsdstqrppmbxta.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...
```

Dans Vercel, ces deux variables sont déjà réglées (Settings > Environment Variables).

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
| `#/client` | App de l'abonné (cadre de téléphone sur ordinateur). Sans connexion : e-mail et mot de passe. |
| `#/client?code=XXXXXX` | Élève ajouté par Myfit : il crée son compte avec ce code |
| `#/coach` | Espace de Myfit : élèves, fiches, messages, accès offerts. Demande la connexion d'un compte qui a le rôle coach. |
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

Le compte est créé à la fin du questionnaire, juste avant le paiement. Au retour de Whop (`?paye=1`), la formule est marquée payée et l'app s'ouvre. Un compte dont le paiement n'est pas revenu voit un écran « Je finalise mon paiement ». Tant qu'un lien est vide, l'inscription à cette formule se termine sans paiement.

La vérification du paiement par webhook Whop reste à faire : voir « À faire avant d'ouvrir au public ».

### Accès offerts

Dans l'espace de Myfit, le bouton « J'offre un accès gratuit » crée un code de 6 caractères et un lien. La personne s'inscrit avec ce code sans passer par Whop, depuis n'importe quel appareil : les codes sont enregistrés dans Supabase (table `gifts` : code, formule, pour qui, élève qui l'a utilisé). Chaque code sert pour une seule inscription.

### App sur l'écran d'accueil

Le site s'installe comme une app, avec le logo Nutri-Sport (`public/icon-*.png`, `public/apple-touch-icon.png`, `public/manifest.webmanifest`). L'app s'ouvre sur la page d'où elle a été ajoutée : les élèves l'ajoutent depuis `#/client`, Myfit depuis `#/coach`.

- iPhone (Safari) : bouton Partager, puis « Sur l'écran d'accueil ».
- Android (Chrome) : menu, puis « Installer l'application » ou « Ajouter à l'écran d'accueil ».

### Voix du questionnaire

Les questions sont lues à voix haute. Sans fichiers audio, c'est la voix du navigateur qui les lit. Pour une voix ElevenLabs :

```bash
ELEVENLABS_API_KEY=... ELEVENLABS_VOICE_ID=... node scripts/voice.mjs
```

Le script crée les MP3 dans `public/voice/` et la liste `src/funnel/voice.json`.

### Textes

Les textes du questionnaire (questions, confirmations après chaque réponse, citation de Myfit) sont dans `src/funnel/script.js`.

## Mise en place Supabase

À faire une fois, dans le projet Supabase de Myfit.

1. **Schéma.** Supabase > SQL Editor > New query : coller tout le fichier `supabase/schema.sql`, puis Run. Il crée les tables (profils, élèves avec les réponses du questionnaire et la formule, pesées, programme, messages, photos, accès offerts), les règles d'accès (RLS) et les deux espaces de stockage privés `photos` et `voice`. Il remplace l'ancien schéma Nutri Coach et peut être relancé sans risque, mais chaque exécution vide les tables.
2. **Compte de Myfit.** Authentication > Users > Add user > Create new user : e-mail et mot de passe de Myfit.
3. **Rôle coach.** Dans le SQL Editor, avec l'e-mail de Myfit :

```sql
update profiles set role = 'coach' where email = 'MAIL_DE_MYFIT';
```

4. **Réglages Auth** (déjà faits) : Authentication > Sign In / Providers > Email : « Confirm email » désactivé. La longueur minimale du mot de passe est de 6 caractères chez Supabase : le questionnaire le dit à l'inscription.

5. **E-mails « mot de passe oublié »** :
   - Authentication > URL Configuration : « Site URL » = `https://nutri-coach-demo-chi.vercel.app`, et la même adresse suivie de `/**` dans « Redirect URLs ». À changer avec le nom de domaine.
   - Authentication > Emails > SMTP Settings : brancher un service d'envoi. Sans lui, Supabase n'envoie qu'aux membres de l'équipe du projet, et quelques e-mails par heure.
   - Authentication > Emails > Templates > Reset Password : traduire l'e-mail en français, en gardant `{{ .ConfirmationURL }}` comme adresse du lien.

Myfit ouvre ensuite son espace sur `#/coach` avec cet e-mail et ce mot de passe.

## À faire avant d'ouvrir au public

1. **Vérification des paiements.** Le site ne vérifie pas auprès de Whop que le paiement a eu lieu : il fait confiance au retour `?paye=1`, qui remplit la date de paiement de l'élève. Il faut un serveur (par exemple une fonction Vercel ou Supabase Edge Function) qui reçoit les webhooks Whop (`payment.succeeded`, fin d'abonnement) et met à jour `paye_le` dans la table `clients` avec la clé secrète Supabase.
2. **Prix** dans `src/lib/plans.js` : vérifier qu’ils sont les mêmes que sur Whop. Les trois liens Whop sont renseignés.
3. **Textes à valider par Myfit** : sa citation et la phrase « depuis trois ans » dans `src/funnel/script.js`.
4. **Mentions légales, confidentialité, contact** : obligatoires pour vendre un abonnement en France.
5. **Nom de domaine** : l'adresse Vercel contient encore « demo ».
6. **Mot de passe oublié** : le lien est sur les pages de connexion. Il reste les réglages Supabase ci-dessus (étape 5) pour que les e-mails arrivent chez les élèves.
