# Nutri-Sport : consignes pour Claude

Projet de Myfit (coach nutrition et sport). Lire d'abord `README.md` : pages, réglages, liste « À faire avant d'ouvrir au public ».

## Travail à deux

Myfit et Max modifient ce dépôt chacun avec son Claude. Toujours `git pull` avant de toucher au code. Ne jamais forcer un push (`--force`) ni réécrire l'historique de `main`.

## Technique

- Vite + React 18. Routage par hash dans `src/App.jsx` : `#/`, `#/commencer`, `#/client`, `#/coach`, `#/coach/eleve/<id>`, `#/credits`.
- Données : Supabase, via `src/store.jsx` (contexte React, même API pour l'app élève et l'espace coach). Schéma, fonctions et RLS : `supabase/schema.sql`. Variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans `.env.local` (jamais commité) et dans Vercel. Seule dépendance ajoutée : `@supabase/supabase-js`.
- Calculs nutrition : `src/lib/nutrition.js` (Mifflin-St Jeor ; déficit ×0,8, surplus ×1,12 ; protéines 2 g/kg, lipides 0,9 g/kg). Aliments : `src/lib/foods.js`. 669 recettes : `src/lib/recipes.js`.
- Questionnaire : `src/pages/Funnel.jsx` ; textes dans `src/funnel/script.js` ; types de saisie (réglette, carrousel, curseur, cartes à glisser, journée type, photos) dans `src/funnel/inputs.jsx` ; icônes dessinées à la main dans `src/funnel/icons.jsx` ; sons Web Audio dans `src/funnel/sfx.js` ; voix dans `src/funnel/voice.js`.
- Formules, prix et liens Whop : `src/lib/plans.js`.
- Vérifier chaque changement avec `npm run build`, puis visuellement sur mobile (390 px) et ordinateur (1440 px).

## Règles de texte

- Français, tutoiement, ton amical mais professionnel : « Bonjour », jamais « Salut ».
- Boutons à la première personne : « Je continue », « Je crée mon compte ».
- Le prénom de l'utilisateur s'affiche avec la classe `fn` (police Permanent Marker, rouge).
- Aucun chiffre, avis ou témoignage inventé. Aucune mention « démo ».
- Messages de formulaire sans ton d'erreur : dire ce qui manque et comment le corriger (« Il manque le @, par exemple prenom@gmail.com »).
- Connexion : adresse e-mail et mot de passe, rien d'autre (pas de code de vérification, pas de confirmation, pas de règle de mot de passe).

## Règles de design

- Polices : Barlow Condensed (titres) et Inter (texte), plus Permanent Marker pour le prénom seulement.
- Aucun emoji ; icônes SVG dessinées à la main.
- Contraste d'au moins 4,5:1, focus visible, zones tactiles d'au moins 44 px, mobile d'abord.
- Questionnaire : effet verre (classe `glass`), transitions entre questions, passage automatique après un choix, confirmation en bas d'écran après chaque réponse (`OK` dans `script.js`).
