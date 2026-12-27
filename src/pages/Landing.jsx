import { useEffect, useRef, useState } from 'react'
import { Icon } from '../icons'
import { calc, OBJ, ACT } from '../lib/nutrition'
import { FOODS } from '../lib/foods'
import { Logo, Num, Ring, MacroBars, Segmented, MACROS, fmt, FoodImg, photoOf } from '../ui'
import { RECIPES, MEAL_LABEL, MEAL_ORDER, GOALS } from '../lib/recipes'
import { RecipeCard, Stack } from './Recipes'
import { StatusBar } from '../phone'
import { PLANS, perDay, eur } from '../lib/plans'

/* ---------------- Aliments détourés qui flottent autour du titre ---------------- */
// x, y en % de la zone du hero ; s = largeur en px ; r = rotation ; z = profondeur de la parallaxe ; m = gardé sur mobile
const FLOAT = [
  ['Avocat', 9, 46, 220, -8, 1.2, 1], ['Fraises', 12, 6, 130, 12, .6, 0], ['Champignons', 9, 72, 150, 4, .9, 0], ['Noix', 22, 88, 130, -6, .5, 0],
  ['Orange', 88, 8, 150, 10, .7, 0], ['Pomme', 90, 46, 180, -4, 1.1, 1], ['Banane', 80, 84, 190, 18, .6, 0], ['Amandes', 95, 72, 120, 12, .8, 0],
]
function FoodFloat() {
  const ref = useRef()
  useEffect(() => {
    const el = ref.current; if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches || matchMedia('(hover: none)').matches) return
    let raf
    const mv = (e) => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { el.style.setProperty('--px', (e.clientX / innerWidth - 0.5).toFixed(3)); el.style.setProperty('--py', (e.clientY / innerHeight - 0.5).toFixed(3)) }) }
    addEventListener('pointermove', mv); return () => removeEventListener('pointermove', mv)
  }, [])
  return (
    <div className="floats" ref={ref} aria-hidden="true">
      {FLOAT.filter(([n]) => photoOf(n)?.cut).map(([n, x, y, s, r, z, m], i) => (
        <span key={n} className={'fl' + (m ? ' keep' : '')} style={{ left: x + '%', top: y + '%', width: s, '--r': r + 'deg', '--z': z, '--i': i }}>
          <img src={`/food/cut/${photoOf(n).f}.webp`} alt="" decoding="async" />
        </span>
      ))}
    </div>
  )
}

// Boucle des mini-démos : elles rejouent leur animation toutes les quelques secondes.
function useLoop(ms = 5200) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setOn(true); return }
    let t1 = setTimeout(() => setOn(true), 300)
    const t = setInterval(() => { setOn(false); t1 = setTimeout(() => setOn(true), 350) }, ms)
    return () => { clearInterval(t); clearTimeout(t1) }
  }, [ms])
  return on
}

// Inclinaison 3D qui suit la souris
function useTilt(max = 10) {
  const ref = useRef()
  useEffect(() => {
    const el = ref.current; if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches || matchMedia('(hover: none)').matches) return
    let raf
    const mv = (e) => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5
      cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { el.style.setProperty('--rx', (-y * max).toFixed(2) + 'deg'); el.style.setProperty('--ry', (x * max).toFixed(2) + 'deg') })
    }
    const lv = () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg') }
    el.addEventListener('pointermove', mv); el.addEventListener('pointerleave', lv)
    return () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerleave', lv) }
  }, [max])
  return ref
}

/* ---------------- Téléphone du hero ---------------- */
const PROFIL = { sexe: 'F', age: 32, taille: 165, activite: 1.375, objectif: 'deficit' }
const BASE = { p: 82, c: 70, l: 38 }
const POKE = RECIPES.find((r) => r.n === 'Poke bowl au thon')

function HeroPhone() {
  const cal = calc(PROFIL, 68.1)
  const [added, setAdded] = useState(false)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setAdded((a) => !a), 3400); return () => clearInterval(t)
  }, [])
  const t = added ? { p: BASE.p + POKE.p, c: BASE.c + POKE.c, l: BASE.l + POKE.l } : BASE
  const K = t.p * 4 + t.c * 4 + t.l * 9
  return (
    <div className="hp-screen">
      <StatusBar />
      <div className="hp-top"><Logo small /></div>
      <p className="hp-date">Aujourd’hui</p>
      <p className="hp-hello">Ton programme</p>
      <div className="hp-card">
        <div className="hp-row"><Ring value={K} max={cal.k} size={118} stroke={11} /><MacroBars t={t} cal={cal} compact /></div>
      </div>
      <div className="hp-card hp-meal">
        <div className="hp-meal-h"><b>Déjeuner</b><small>{added ? POKE.k + ' kcal' : 'Vide'}</small></div>
        <div className={'hp-item' + (added ? ' on' : '')}><Stack r={POKE} size={30} /><span><b>{POKE.n}</b><small>1 portion · {POKE.t} min</small></span></div>
        <div className={'hp-add' + (added ? '' : ' pulse')}><Icon name="plate" size={14} />Je choisis une recette</div>
      </div>
      <div className="hp-tabs">{['flame', 'calendar', 'plate', 'scale', 'basket', 'voice'].map((i, k) => <span key={i} className={k === 2 ? 'on' : ''}><Icon name={i} size={18} /></span>)}</div>
      <i className="hp-home" aria-hidden="true" />
    </div>
  )
}

/* ---------------- Calculateur : la vraie conversion de la page ---------------- */
const SHARE = [['pd', 0.25], ['de', 0.35], ['co', 0.15], ['di', 0.25]]
function dayPlan(g, K) {
  return SHARE.map(([m, sh]) => RECIPES.filter((r) => r.g === g && r.m === m).reduce((best, r) => (Math.abs(r.k - K * sh) < Math.abs(best.k - K * sh) ? r : best)))
}
function Calculator() {
  const [f, setF] = useState({ sexe: 'H', age: 27, taille: 178, poids: 74, activite: 1.55, objectif: 'surplus' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'number' || k === 'activite' ? +e.target.value : e.target.value })
  const ok = f.age >= 14 && f.age <= 90 && f.taille >= 120 && f.taille <= 230 && f.poids >= 35 && f.poids <= 250
  const cal = ok ? calc(f, f.poids) : null
  const plan = cal ? dayPlan(f.objectif === 'surplus' ? 'masse' : 'perte', cal.k) : []
  const sum = plan.reduce((a, r) => a + r.k, 0)
  return (
    <div className="calc">
      <form className="calc-f" onSubmit={(e) => e.preventDefault()} aria-label="Calcul de tes besoins">
        <div className="fld"><span>Tu es</span><Segmented label="Sexe" value={f.sexe} onChange={(v) => setF({ ...f, sexe: v })} options={[['H', 'Un homme'], ['F', 'Une femme']]} /></div>
        <div className="calc-3">
          <label className="fld"><span>Âge</span><input type="number" inputMode="numeric" value={f.age} onChange={set('age')} /></label>
          <label className="fld"><span>Taille (cm)</span><input type="number" inputMode="numeric" value={f.taille} onChange={set('taille')} /></label>
          <label className="fld"><span>Poids (kg)</span><input type="number" inputMode="decimal" step="0.1" value={f.poids} onChange={set('poids')} /></label>
        </div>
        <label className="fld"><span>Ton activité</span><select value={f.activite} onChange={set('activite')}>{ACT.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
        <div className="fld"><span>Ton objectif</span><Segmented label="Objectif" value={f.objectif} onChange={(v) => setF({ ...f, objectif: v })} options={[['deficit', 'Perdre du poids'], ['maintien', 'Maintenir'], ['surplus', 'Prendre du muscle']]} /></div>
      </form>
      <div className="calc-r" aria-live="polite">
        {!cal ? <p className="mu">Vérifie ton âge, ta taille et ton poids pour voir tes besoins.</p> : <>
          <p className="calc-l">Tes besoins par jour</p>
          <div className="calc-k"><b className="num"><Num v={cal.k} /></b><span>kcal</span></div>
          <div className="calc-m">{MACROS.map(([k, n, col]) => <div key={k} style={{ '--c': col }}><span>{n}</span><b className="num"><Num v={cal[k]} /> g</b></div>)}</div>
          <p className="calc-l">Une journée type pour toi</p>
          <ul className="calc-plan">{plan.map((r) => <li key={r.id}><Stack r={r} size={34} /><span><small>{MEAL_LABEL[r.m]}</small><b>{r.n}</b></span><em className="num">{r.k}</em></li>)}</ul>
          <p className="mu small">{fmt(sum)} kcal sur {fmt(cal.k)}. Les collations complètent le reste dans l’app.</p>
          <a className="btn lg block" href="#/commencer">Je crée mon programme avec ces chiffres</a>
        </>}
      </div>
    </div>
  )
}

/* ---------------- Étapes (mini-démos vivantes) ---------------- */
function StepCalc() {
  const [o, setO] = useState('deficit'), cal = calc({ ...PROFIL, objectif: o }, 68)
  return (
    <div className="mini">
      <Segmented label="Objectif" value={o} onChange={setO} options={OBJ} size="sm" />
      <div className="mini-k"><b className="num"><Num v={cal.k} /></b><span>kcal / jour</span></div>
      <div className="stack">{MACROS.map(([k, , col]) => <i key={k} style={{ flexGrow: cal[k] * (k === 'l' ? 9 : 4), background: col }} />)}</div>
      <div className="mini-macros">{MACROS.map(([k, n, col]) => <span key={k} style={{ '--c': col }}>{n}<b>{cal[k]} g</b></span>)}</div>
    </div>
  )
}
const PORRIDGE = RECIPES.find((r) => r.n === 'Porridge banane et beurre de cacahuète')
function StepRecipe({ on }) {
  const [por, setPor] = useState(1)
  useEffect(() => { if (!on) return; setPor(1); const t = setTimeout(() => setPor(2), 1400); return () => clearTimeout(t) }, [on])
  return (
    <div className="mini">
      <div className="mini-rec"><Stack r={PORRIDGE} size={40} /><span><b>{PORRIDGE.n}</b><small>{PORRIDGE.t} min · {PORRIDGE.s.length} étapes</small></span></div>
      <div className="mini-por"><span>{por} portion{por > 1 ? 's' : ''}</span><b className="num"><Num v={PORRIDGE.k * por} /> kcal</b></div>
      <ul className="mini-ing">{PORRIDGE.i.slice(0, 4).map((x) => { const m = x.split('|')[0].match(/^([\d.]+)\s*(g|ml)?\s+(.*)$/); return <li key={x}><span>{m[3]}</span><b className="num">{+m[1] * por}{m[2] ? ' ' + m[2] : ''}</b></li> })}</ul>
    </div>
  )
}
function StepProg({ on }) {
  const items = [['Flocons d’avoine', '50 g', 178], ['Skyr nature', '150 g', 93], ['Myrtilles', '80 g', 43]]
  return (
    <div className="mini">
      <div className="mini-meal"><b>Petit-déjeuner</b><small>314 kcal</small></div>
      {items.map(([f, g, k], i) => <div key={f} className={'mini-item' + (on ? ' on' : '')} style={{ transitionDelay: 150 + i * 160 + 'ms' }}><FoodImg n={f} size={34} /><span className="grow">{f}</span><small>{g} · {k} kcal</small></div>)}
      <div className="mini-bar"><span>Quota du jour</span><i><b style={{ width: on ? '92%' : '0%' }} /></i><small>92 %</small></div>
    </div>
  )
}
function StepSuivi({ on }) {
  const pts = [70.4, 70.7, 69.8, 69.9, 69.4, 69.3, 68.4, 68.1]
  const d = pts.map((v, i) => `${i ? 'L' : 'M'}${(i / 7) * 280 + 10} ${((71 - v) / 3.2) * 100 + 14}`).join(' ')
  return (
    <div className="mini">
      <div className="mini-kpi"><span>Depuis le début</span><b className="num down">−2,3 kg</b></div>
      <svg viewBox="0 0 300 130" className={'mini-chart' + (on ? ' on' : '')} aria-hidden="true"><path d={d} pathLength="1" /><circle cx="290" cy={((71 - 68.1) / 3.2) * 100 + 14} r="5" /></svg>
      <div className={'mini-msg' + (on ? ' on' : '')}><img src="/myfit.jpg" alt="" width="28" height="28" /><span>Belle semaine. On garde le même programme.</span></div>
    </div>
  )
}
const STEPS = [
  ['Tu réponds à six questions', 'Sexe, âge, taille, poids, activité, objectif. Nutri-Sport calcule tes calories et tes macros avec la formule de Mifflin-St Jeor, puis les recalcule à chaque pesée.', StepCalc],
  ['Tu choisis des recettes qui te plaisent', 'Chaque recette donne ses quantités pour une portion. Tu passes à deux portions, tout se recalcule : ingrédients, calories, macros.', StepRecipe],
  ['Ta semaine se remplit repas par repas', 'Ajoute une recette ou un aliment à un repas et ton quota du jour avance en direct. Ta liste de courses se construit en même temps.', StepProg],
  ['Tu vois ce qui change sur la balance', 'Ta courbe de poids, tes photos avant et après, et avec la formule Coaching, les réponses de Myfit.', StepSuivi],
]
function Step({ t, d, C, i }) {
  const on = useLoop(5200 + i * 400)
  return (
    <li className="row">
      <div className="row-txt"><h3>{t}</h3><p>{d}</p></div>
      <div className="row-demo"><C on={on} /></div>
    </li>
  )
}

/* ---------------- Aperçu des recettes ---------------- */
function RecipeShow() {
  const [g, setG] = useState('masse'), [m, setM] = useState('de')
  const list = RECIPES.filter((r) => r.g === g && r.m === m).slice(0, 6)
  const open = () => { location.hash = '#/commencer' }
  return (
    <>
      <div className="rs-ctl">
        <Segmented label="Objectif" value={g} onChange={setG} options={GOALS} />
        <div className="chips" role="group" aria-label="Repas">{MEAL_ORDER.map((k) => <button type="button" key={k} className={'chip' + (m === k ? ' on' : '')} aria-pressed={m === k} onClick={() => setM(k)}>{MEAL_LABEL[k]}</button>)}</div>
      </div>
      <div className="rs-grid">{list.map((r) => <RecipeCard key={r.id} r={r} onOpen={open} />)}</div>
      <div className="c-center"><a className="btn ghost lg" href="#/commencer">Je découvre mes recettes</a></div>
    </>
  )
}

/* ---------------- Formules ---------------- */
const FAQ = [
  ['Je débute en musculation, c’est fait pour moi ?', 'Oui. Myfit a créé Nutri-Sport pour les débutants et pour tous ceux qui ne savent pas comment gérer leur alimentation. Tu réponds à quelques questions et l’app te dit quoi manger, en grammes.'],
  ['D’où viennent mes calories et mes macros ?', 'De la formule de Mifflin-St Jeor, multipliée par ton niveau d’activité. Perte de poids : −20 %. Prise de muscle : +12 %. Protéines 2 g par kilo, lipides 0,9 g par kilo, glucides pour le reste. Tout se recalcule à chaque pesée.'],
  ['Je dois tout peser ?', 'Au début, une balance de cuisine t’aide à caler les portions. Après quelques semaines, tu reconnais les quantités à l’œil, et les recettes restent là pour vérifier.'],
  ['Une recette ne me plaît pas, je fais comment ?', 'Tu en prends une autre du même repas. Il y en a 669, classées par objectif et par repas, avec leurs calories et leurs macros.'],
  ['Je suis déjà dans l’accompagnement de Myfit.', 'La formule Coaching est incluse dans ton accompagnement. Entre le code d’accès que Myfit t’a envoyé et tu retrouves ton espace.'],
  ['Nutri-Sport remplace un diététicien ?', 'Non. Les valeurs nutritionnelles sont indicatives et calculées pour une portion. Si tu as un problème de santé ou un doute, demande conseil à un diététicien ou à ton médecin.'],
]

export default function Landing() {
  const tilt = useTilt(9)
  const foods = [...FOODS].sort((a, b) => b.p - a.p)
  const top = (f) => [['de protéines', f.p], ['de glucides', f.c], ['de lipides', f.l]].sort((a, b) => b[1] - a[1])[0]
  return (
    <div className="cover">
      <header className="c-nav">
        <div className="wrap c-nav-in">
          <a href="#/" aria-label="Nutri-Sport, accueil"><Logo /></a>
          <nav className="c-links" aria-label="Principal"><a href="#etapes">Comment ça marche</a><a href="#recettes">Recettes</a><a href="#formules">Formules</a><a href="#questions">Questions</a></nav>
          <div className="c-cta">
            <a className="btn ghost sm" href="#/client"><span className="long">J’ai déjà un compte</span><span className="short">Mon compte</span></a>
            <a className="btn sm" href="#/commencer"><span className="long">Je crée mon programme</span><span className="short">Je commence</span></a>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="c-hero">
          <FoodFloat />
          <div className="c-hero-txt wrap">
            <h1 className="rise" style={{ '--d': '0ms' }}>Tu sais quoi manger pour ton objectif, <span>au gramme près.</span></h1>
            <p className="c-sub rise" style={{ '--d': '100ms' }}>Nutri-Sport calcule tes calories et tes macros, te propose 669 recettes pour la prise de masse ou la perte de poids et remplit ta semaine repas par repas.</p>
            <div className="c-ctas rise" style={{ '--d': '180ms' }}>
              <a className="btn lg" href="#/commencer">Je crée mon programme</a>
              <a className="btn ghost lg" href="#calcul">Je calcule mes besoins</a>
            </div>
            <p className="by rise" style={{ '--d': '240ms' }}><img src="/myfit.jpg" alt="" width="40" height="40" /><span>Créé par <b>Myfit</b>, coach nutrition et sport, pour les élèves de son accompagnement. Désormais ouvert à tous.</span></p>
          </div>
          <div className="c-stage rise" style={{ '--d': '300ms' }}>
            <div className="hp" ref={tilt}>
              <div className="hp-body">
                <i className="hp-btn act" /><i className="hp-btn vup" /><i className="hp-btn vdn" /><i className="hp-btn pwr" />
                <div className="hp-bezel"><div className="hp-notch" /><HeroPhone /></div>
              </div>
              <div className="notif n1"><span className="n-ic"><Icon name="scale" size={16} /></span><div><b>Pesée enregistrée</b><small>68,1 kg, soit 0,2 kg de moins</small></div></div>
              <div className="notif n2"><img className="n-av" src="/myfit.jpg" alt="" width="36" height="36" /><div><b>Myfit t’a répondu</b><small>Oui, même grammage. Ajoute 5 g d’huile.</small></div></div>
            </div>
          </div>
        </section>

        <div className="marquee" aria-label="Aliments référencés">
          <div className="mq-track">{[0, 1].map((k) => <ul key={k} aria-hidden={k === 1}>{foods.map((f) => { const [lab, v] = top(f); return <li key={f.n}><FoodImg n={f.n} size={64} /><span><b>{f.n}</b>{fmt(v)} g {lab}</span></li> })}</ul>)}</div>
        </div>

        <section id="calcul" className="c-sec wrap">
          <h2 className="c-title">Tu t’entraînes dur, mais ton assiette improvise ?</h2>
          <p className="c-lead">Sans cible chiffrée, tu manges trop peu les jours d’entraînement et tu tournes avec les trois mêmes plats. Entre tes infos : tu vois tout de suite combien manger et à quoi ressemble ta journée.</p>
          <Calculator />
        </section>

        <section id="etapes" className="c-sec wrap">
          <h2 className="c-title">De la première question à ta première pesée, tout se passe dans l’app.</h2>
          <ol className="rows">{STEPS.map(([t, d, C], i) => <Step key={t} i={i} t={t} d={d} C={C} />)}</ol>
        </section>

        <section id="recettes" className="c-sec wrap">
          <h2 className="c-title">669 recettes pour la prise de masse ou la perte de poids.</h2>
          <p className="c-lead">Petit-déjeuner, collations, déjeuner, dîner. Chaque recette affiche ses calories, ses macros et sa préparation étape par étape.</p>
          <RecipeShow />
        </section>

        <section className="c-coach">
          <div className="wrap myfit">
            <img className="myfit-ph" src="/myfit-full.webp" alt="Myfit, coach nutrition et sport, sur un ponton au coucher du soleil" width="800" height="1200" loading="lazy" />
            <div className="myfit-t">
              <h2 className="c-title light">Bonjour, je suis Myfit.</h2>
              <p>Je m’entraîne en musculation depuis trois ans, cinq fois par semaine, et je suis en prise de masse avec six repas par jour. Je sais à quel point bien manger peut sembler compliqué au début.</p>
              <p>J’ai d’abord créé Nutri-Sport pour mes élèves, ceux qui suivent mon accompagnement. Aujourd’hui, je l’ouvre à tous ceux qui veulent savoir quoi manger pour leur objectif.</p>
              <p>Avec la formule Coaching, je vois ta fiche : ta courbe de poids, ton quota du jour, tes messages. Je te réponds et on ajuste ton programme ensemble.</p>
            </div>
          </div>
        </section>

        <section id="formules" className="c-sec wrap">
          <h2 className="c-title">Choisis ta formule.</h2>
          <p className="c-lead">Sans engagement : tu arrêtes quand tu veux. Tu découvres ta formule recommandée à la fin du questionnaire.</p>
          <div className="plans">{PLANS.map((p) => {
            const rec = p.id === 'programme'
            return (
              <div key={p.id} className={'plan' + (rec ? ' rec' : '')}>
                {rec && <span className="plan-tag">Recommandée</span>}
                <h3>{p.n}</h3><p className="mu">{p.d}</p>
                <p className="fp-day"><b className="num">{fmt(perDay(p.m), 2)}&nbsp;€</b><span>par jour</span></p>
                <p className="fp-vs">{p.vs}</p>
                <p className="fp-m">Soit {eur(p.m)} par mois</p>
                <ul>{p.items.map((x) => <li key={x}><Icon name="check" size={16} />{x}</li>)}</ul>
                <a className={'btn block' + (rec ? '' : ' ghost')} href="#/commencer">Je commence par mon programme</a>
              </div>
            )
          })}</div>
          <p className="plans-note"><img src="/myfit.jpg" alt="" width="32" height="32" />Myfit t’a offert un accès ? Entre ton code à la fin du questionnaire : aucun paiement ne te sera demandé.</p>
        </section>

        <section id="questions" className="c-sec wrap narrow">
          <h2 className="c-title">Questions fréquentes</h2>
          <div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}<span className="faq-ic"><Icon name="plus" size={18} /></span></summary><p>{a}</p></details>)}</div>
        </section>

        <section className="c-final">
          <div className="wrap">
            <h2>Deux minutes de questions, et ta première journée de repas est prête.</h2>
            <div className="c-ctas"><a className="btn lg light" href="#/commencer">Je crée mon programme</a></div>
          </div>
        </section>
      </main>

      <footer className="c-foot wrap">
        <Logo small /><span className="mu small">Nutri-Sport, par Myfit. Valeurs nutritionnelles indicatives, calculées pour une portion.</span>
        <nav aria-label="Pied de page"><a href="#/credits">Crédits photos</a></nav>
      </footer>
    </div>
  )
}
