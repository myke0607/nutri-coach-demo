// Formules Nutri-Sport. Les prix doivent correspondre aux liens de paiement Whop ci-dessous.
// Le prix par jour = prix mensuel / 30, arrondi au centime.
export const PLANS = [
  {
    id: 'recettes', n: 'Recettes', d: 'Pour cuisiner sans te poser de questions.', m: 8.9, vs: 'Moins qu’une baguette.',
    items: ['Les 669 recettes, prise de masse et perte de poids', 'Quantités ajustées au nombre de portions', 'Mode cuisine, une étape à la fois'],
  },
  {
    id: 'programme', n: 'Programme', d: 'Pour atteindre ton objectif chiffré.', m: 26.9, vs: 'Moins qu’un café au comptoir.',
    items: ['Tout ce qu’il y a dans Recettes', 'Tes calories et tes macros, recalculées à chaque pesée', 'Ta semaine de 7 jours, jusqu’à 6 repas', 'Ta liste de courses générée', 'Ta courbe de poids et tes photos avant et après', 'Le scan des produits du commerce'],
  },
  {
    id: 'coaching', n: 'Coaching Myfit', d: 'Pour avancer avec un coach.', m: 56.9, vs: 'Le prix d’un café, avec un coach en plus.',
    items: ['Tout ce qu’il y a dans Programme', 'Myfit suit ta fiche et ton quota du jour', 'Messages texte et vocaux avec Myfit', 'Ton programme ajusté avec lui'],
  },
]
// Liens de paiement Whop, un par formule (Whop > Checkout links > lien d'abonnement mensuel).
// Dans chaque lien Whop, régler « Redirect after checkout » sur :
//   https://nutri-coach-demo-chi.vercel.app/#/commencer?paye=1
// Tant qu'un lien est vide, le parcours crée le compte sans paiement : renseigner les trois liens avant d'ouvrir les inscriptions.
export const WHOP = {
  recettes: 'https://whop.com/nutri-sport/nutrition-coaching-with-recipes',
  programme: 'https://whop.com/nutri-sport/programme-a1',
  coaching: 'https://whop.com/nutri-sport/coaching-b7-5e72',
}

export const perDay = (m) => Math.round((m / 30) * 100) / 100
export const eur = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
export const planById = (id) => PLANS.find((p) => p.id === id)
