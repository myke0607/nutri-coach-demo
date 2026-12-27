import { useEffect, useState } from 'react'
import { StoreProvider, useStore } from './store'
import Landing from './pages/Landing'
import ClientApp from './pages/ClientApp'
import CoachDash from './pages/CoachDash'
import Credits from './pages/Credits'
import Funnel from './pages/Funnel'
import { Recovery } from './pages/Password'

// Seules les URL en « #/… » changent de vue ; les ancres internes (#tarifs…) gardent la vue courante.
// #/coach/eleve/<id> : Myfit ouvre l'espace d'un élève depuis son espace admin
const VIEW = '#/coach/eleve/'
const route = (prev = 'landing') => { const h = location.hash; if (h && !h.startsWith('#/')) return prev; return h.startsWith('#/commencer') ? 'funnel' : h.startsWith('#/client') ? 'client' : h.startsWith(VIEW) ? 'view' : h.startsWith('#/coach') ? 'coach' : h.startsWith('#/credits') ? 'credits' : 'landing' }

// Le lien « mot de passe oublié » passe avant toutes les pages
const Pages = ({ children }) => (useStore().recovery ? <Recovery /> : children)

export default function App() {
  const [r, setR] = useState(() => route())
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const h = () => {
      setHash(location.hash)
      setR((p) => { const n = route(p); if (p !== n) window.scrollTo(0, 0); return n })
      // Ancres internes de la landing (#fonctionnalites…) : défilement doux
      if (!location.hash.startsWith('#/') && location.hash.length > 1) document.querySelector(location.hash)?.scrollIntoView({ behavior: 'smooth' })
    }
    addEventListener('hashchange', h); return () => removeEventListener('hashchange', h)
  }, [])
  useEffect(() => { document.title = { landing: 'Nutri-Sport · Tes calories, tes recettes, ton programme', client: 'Nutri-Sport · Mon app', coach: 'Nutri-Sport · Espace de Myfit', view: 'Nutri-Sport · Espace élève, vue Myfit', credits: 'Nutri-Sport · Crédits photos', funnel: 'Nutri-Sport · Ton programme en deux minutes' }[r] }, [r])
  return (
    <StoreProvider>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); const m = document.getElementById('main'); m?.setAttribute('tabindex', '-1'); m?.focus() }}>Aller au contenu</a>
      <Pages>
      {r === 'landing' && <Landing />}
      {r === 'client' && <ClientApp />}
      {r === 'coach' && <CoachDash />}
      {r === 'view' && <ClientApp key={hash} viewAs={decodeURIComponent(hash.slice(VIEW.length))} />}
      {r === 'credits' && <Credits />}
      {r === 'funnel' && <Funnel />}
      </Pages>
    </StoreProvider>
  )
}
