import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../icons'
import { QIcon, QDefs } from '../funnel/icons'
import { Q, OK, OBJECTIFS, AGES, ACTIVITES, FREINS, TEMPS, REPAS, EXCLUS, ESSAIS, LOAD, RESULT, PROOF, PRICING, DONE } from '../funnel/script'
import { speak, stop, onSpeaking, hasVoice } from '../funnel/voice'
import { sfx, setSfx } from '../funnel/sfx'
import { needs, matching, firstDay, projection, profile, ready } from '../funnel/plan'
import { PLANS, perDay, eur, planById, WHOP } from '../lib/plans'
import { TO_PROG } from '../lib/recipes'
import { useStore } from '../store'
import { Logo, Ring, MacroBars, Num, fmt } from '../ui'
import { Stack } from './Recipes'
import { IPhone } from '../phone'
import { Ruler, Carousel, StopSlider, SwipeDeck, DayBuilder, PhotoToggles, PH } from '../funnel/inputs'
import PHOTOS from '../lib/photos.json'

const QUESTIONS = ['prenom', 'objectif', 'proof', 'sexe', 'age', 'mesures', 'cible', 'activite', 'login', 'freins', 'temps', 'repas', 'exclus', 'essai']
const flowOf = (a) => [...QUESTIONS.filter((s) => !(s === 'cible' && a.objectif === 'maintien')), 'load', 'result', 'pricing', 'pay', 'done']
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const fdateLong = (d) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const kg = (n) => fmt(n, n % 1 ? 1 : 0) + ' kg'
const PICK_DELAY = 720, LEAVE = 300
// Durée de la confirmation : assez pour lire la phrase, jamais plus de 3 s
const okTime = (t) => (reduced() ? 1400 : Math.min(3000, 1500 + t.length * 22))

// Adresse e-mail : on dit simplement ce qu'il manque, sans parler d'erreur
const TYPO = { 'gmial.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gmail.con': 'gmail.com', 'hotmal.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'yahoo.con': 'yahoo.com', 'outlok.com': 'outlook.com', 'icloud.con': 'icloud.com' }
function emailHint(v) {
  const e = v.trim()
  if (!e) return 'Entre ton adresse e-mail pour retrouver ton programme.'
  if (/\s/.test(e)) return 'Retire l’espace dans ton adresse.'
  const at = e.split('@').length - 1
  if (at === 0) return 'Il manque le @, par exemple prenom@gmail.com.'
  if (at > 1) return 'Ton adresse contient deux @ : garde-en un seul.'
  const [u, d] = e.split('@')
  if (!u) return 'Ajoute ton identifiant avant le @.'
  if (!d) return 'Ajoute le domaine après le @, par exemple gmail.com.'
  if (!/\.[^.]{2,}$/.test(d)) return `Il manque la fin de l’adresse après ${d}, par exemple .com ou .fr.`
  if (TYPO[d.toLowerCase()]) return `Tu voulais peut-être dire ${u}@${TYPO[d.toLowerCase()]} ?`
  return ''
}

function linesFor(step, a) {
  if (Q[step]) return [{ id: 'q-' + step, text: Q[step].q(a) }]
  const S = { load: LOAD, result: RESULT, proof: PROOF, pricing: PRICING, done: DONE }[step]
  return S ? [{ id: step, text: S.say }] : []
}

/* ---------- Prénom mis en avant : écriture au feutre, en rouge ---------- */
const N = ({ n }) => <span className="fn">{n}</span>
function nm(t, n) {
  if (!n || typeof t !== 'string' || !t.includes(n)) return t
  return t.split(n).flatMap((x, k) => (k ? [<N key={k} n={n} />, x] : [x]))
}

/* ---------- Confirmation : visuel et rappel de la réponse ---------- */
const lbl = (list, v) => list.find((o) => o[0] === v)
const ico = (name, n) => <span className="tm-ic"><QIcon name={name} n={n} size={34} /></span>
function okMedia(k, a, n) {
  const sans = (x) => 'Sans ' + lbl(EXCLUS, x)[1].replace(/^(La |Le |Les )/, '').toLowerCase()
  switch (k) {
    case 'prenom': return { m: <span className="tm-ic tm-l">{a.prenom.trim()[0]?.toUpperCase()}</span>, l: 'Ton programme' }
    case 'objectif': { const o = lbl(OBJECTIFS, a.objectif); return { m: ico(o[3]), l: o[1] } }
    case 'sexe': return { m: ico(a.sexe === 'F' ? 'femme' : 'homme'), l: a.sexe === 'F' ? 'Une femme' : 'Un homme' }
    case 'age': { const o = lbl(AGES, a.age); return { m: <span className="tm-ic tm-n">{a.age === '55' ? '55+' : o[1].split(' ')[0] + '–' + o[1].split(' ')[2]}</span>, l: o[1] } }
    case 'mesures': return { m: ico('ruler'), l: `${a.taille} cm · ${kg(a.poids)}` }
    case 'cible': { const d = a.cible - a.poids; return { m: ico('target'), l: `Objectif ${kg(a.cible)} · ${d > 0 ? '+' : '−'}${kg(Math.abs(d))}` } }
    case 'activite': { const o = lbl(ACTIVITES, a.activite); return { m: ico(o[3]), l: o[0] === '1.2' ? 'Pas de sport pour l’instant' : o[1] + ' par semaine' } }
    case 'login': return { m: ico('profile'), l: a.email }
    case 'freins': {
      const f = FREINS.filter(([x]) => a.freins.includes(x))
      if (!f.length) return { m: ico('plateOk'), l: 'Aucun frein' }
      return { m: <span className="tm-stack">{f.slice(0, 3).map(([x, , , ic]) => <span key={x} className="tm-ic"><QIcon name={ic} size={26} /></span>)}</span>, l: f.length === 1 ? f[0][1] : `${f.length} points retenus` }
    }
    case 'temps': { const o = lbl(TEMPS, a.temps); return { m: ico(o[3]), l: o[1] } }
    case 'repas': return { m: ico(null, +a.repas), l: `${a.repas} repas par jour` }
    case 'exclus': {
      const x = a.exclus.filter((v) => v !== 'rien')
      if (!x.length) return { m: ico('plateOk'), l: 'Je mange de tout' }
      return { m: <span className="tm-stack">{x.slice(0, 3).map((v) => <span key={v} className="tm-ph"><img src={`/food/${PHOTOS[PH[v]].f}.webp`} alt="" /></span>)}</span>, l: x.length === 1 ? sans(x[0]) : x.map((v) => sans(v).replace('Sans ', '')).join(', ').replace(/^/, 'Sans ') }
    }
    case 'essai': { const o = lbl(ESSAIS, a.essai); return { m: ico(o[3]), l: o[1] } }
  }
  return { m: <span className="tm-ic"><Icon name="check" size={18} /></span>, l: '' }
}

/* ---------- Décor : aliments détourés derrière le verre ---------- */
// [aliment, x %, y %, largeur, rotation] sur ordinateur, puis sur téléphone (largeur 0 = masqué)
const BG = [
  ['pomme', [86, 8, 210, -8], [94, 2, 150]], ['avocat', [-6, 38, 260, 14], [0, 0, 0]], ['fraises', [90, 70, 190, 10], [100, 76, 150]],
  ['orange', [4, 86, 180, -12], [-6, 94, 170]], ['noix', [64, 96, 150, 6], [62, 102, 130]], ['banane', [30, -4, 220, -18], [0, 0, 0]],
]
function Backdrop({ i }) {
  return (
    <div className="f-bg" aria-hidden="true" style={{ '--s': i }}>
      {BG.map(([f, [x, y, w, r], [mx, my, mw]], k) => <img key={f} src={`/food/cut/${f}.webp`} alt="" className={mw ? '' : 'dk'} style={{ '--x': x + '%', '--y': y + '%', '--w': w + 'px', '--mx': mx + '%', '--my': my + '%', '--mw': mw + 'px', '--r': r + 'deg', '--k': k }} decoding="async" />)}
    </div>
  )
}

function Wave({ on }) { return <span className={'vwave' + (on ? ' on' : '')} aria-hidden="true"><i /><i /><i /><i /><i /></span> }

/* ---------- Réponses ---------- */
function Choice({ options, value, onPick, cols }) {
  return (
    <div className={'fopts' + (cols ? ' cols' : '')} role="radiogroup">
      {options.map(([v, t, s, ic, n]) => (
        <button type="button" key={v} role="radio" aria-checked={value === v} className={'opt glass' + (value === v ? ' on' : '')} onClick={() => onPick(v)}>
          {(ic || n) && <span className="opt-ic"><QIcon name={ic} n={n} size={34} /></span>}
          <span className="opt-t"><b>{t}</b>{s && <small>{s}</small>}</span>
          <span className="opt-ok" aria-hidden="true"><Icon name="check" size={16} /></span>
        </button>
      ))}
    </div>
  )
}
function Multi({ options, value, onChange, none, onNone }) {
  const tog = (v) => {
    if (v === none) { sfx.select(); onChange([v]); onNone?.(); return }
    const x = value.filter((y) => y !== none), had = x.includes(v)
    had ? sfx.untoggle() : sfx.toggle()
    onChange(had ? x.filter((y) => y !== v) : [...x, v])
  }
  return (
    <div className="fopts" role="group">
      {options.map(([v, t, , ic]) => (
        <button type="button" key={v} aria-pressed={value.includes(v)} className={'opt glass multi' + (value.includes(v) ? ' on' : '')} onClick={() => tog(v)}>
          <span className="opt-ic"><QIcon name={ic} size={34} /></span>
          <span className="opt-t"><b>{t}</b></span>
          <span className="tick" aria-hidden="true"><Icon name="check" size={16} /></span>
        </button>
      ))}
    </div>
  )
}
function Dial({ label, unit, value, min, max, step = 1, onChange }) {
  const id = 'd-' + label.replace(/\s/g, '')
  const clamp = (v) => Math.min(max, Math.max(min, Math.round(v / step) * step))
  const set = (v) => { if (v !== value) sfx.tick(); onChange(v) }
  return (
    <div className="dial glass">
      <label htmlFor={id}>{label}</label>
      <div className="dial-row">
        <button type="button" className="dial-b" aria-label={`${label} : moins`} onClick={() => set(clamp(value - step))}><Icon name="minus" size={22} /></button>
        <output className="dial-v num" htmlFor={id}>{fmt(value, value % 1 ? 1 : 0)}<small>{unit}</small></output>
        <button type="button" className="dial-b" aria-label={`${label} : plus`} onClick={() => set(clamp(value + step))}><Icon name="plus" size={22} /></button>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(+e.target.value)} style={{ '--p': ((value - min) / (max - min)) * 100 + '%' }} aria-valuetext={`${fmt(value, 1)} ${unit}`} />
    </div>
  )
}

/* ---------- Aperçu en direct (ordinateur) ---------- */
function Live({ a }) {
  const cal = needs(a)
  const day = cal && a.repas ? firstDay(a, cal.k) : []
  const n = a.exclus.length ? matching(a).all.length : null
  const obj = OBJECTIFS.find((o) => o[0] === a.objectif)
  return (
    <div className="f-phone" aria-hidden="true">
      <div className="hp">
        <IPhone screenClass="live">
          <div className="hp-top"><Logo small /><span className="av">{(a.prenom || '?')[0].toUpperCase()}</span></div>
          <p className="hp-date">Ton programme</p>
          <p className="hp-hello">Bonjour{a.prenom && <> <N n={a.prenom} /></>}</p>
          {obj && <span className="pill red lv-pill">{obj[1]}</span>}
          <div className="hp-card">
            {cal ? <div className="hp-row"><Ring value={cal.k} max={cal.k} size={112} stroke={10} caption="kcal par jour" /><MacroBars t={{ p: cal.p, c: cal.c, l: cal.l }} cal={cal} compact /></div>
              : <div className="lv-wait"><span className="ring-ph" /><p>Tes calories apparaissent ici dès que j’ai ton profil.</p></div>}
          </div>
          {day.length === 0 && <div className="hp-card lv-ghost"><b>Ta journée</b>{[0, 1, 2, 3].map((k) => <div key={k}><i /><span><i /><i /></span></div>)}</div>}
          {day.length > 0 && <div className="hp-card lv-day">{day.slice(0, 4).map((d) => <div key={d.slot} className="lv-meal"><Stack r={d.r} size={24} /><span><small>{d.label}</small><b>{d.r.n}</b></span></div>)}</div>}
          {n !== null && <p className="lv-n"><b className="num">{n}</b> recettes pour toi</p>}
        </IPhone>
      </div>
    </div>
  )
}

/* ---------- Analyse ---------- */
function Loading({ a, onDone }) {
  const act = ACTIVITES.find((x) => x[0] === a.activite)
  const steps = ['Je calcule ton métabolisme de base', `J’ajoute ton activité : ${act ? act[1].toLowerCase() : 'ton rythme'}`, 'Je fixe tes protéines à 2 g par kilo', 'Je trie les 669 recettes selon tes goûts', `Je remplis ta première journée de ${a.repas} repas`]
  const [k, setK] = useState(0)
  useEffect(() => {
    if (k >= steps.length) { const t = setTimeout(onDone, 600); return () => clearTimeout(t) }
    const t = setTimeout(() => { setK(k + 1); sfx.tick() }, reduced() ? 250 : 720); return () => clearTimeout(t)
  }, [k])
  const pct = Math.round((k / steps.length) * 100)
  return (
    <div className="f-load">
      <div className="load-ring" style={{ '--p': pct }}><b className="num">{pct}<small>%</small></b></div>
      <h1 tabIndex={-1} className="f-q c"><N n={a.prenom} />, je prépare ton programme.</h1>
      <ol className="load-list glass" aria-live="polite">{steps.map((s, i) => <li key={s} className={i < k ? 'ok' : i === k ? 'cur' : ''}><span className="ld-ic">{i < k ? <Icon name="check" size={15} /> : <i />}</span>{s}</li>)}</ol>
    </div>
  )
}

/* ---------- Résultat ---------- */
function Curve({ a, pr }) {
  const W = 520, H = 170, pad = 28, n = Math.min(pr.weeks, 52)
  const pts = Array.from({ length: n + 1 }, (_, i) => [i, a.poids + (a.cible - a.poids) * (1 - Math.pow(1 - i / n, 1.35))])
  const lo = Math.min(a.poids, a.cible) - 1, hi = Math.max(a.poids, a.cible) + 1
  const X = (i) => pad + (i / n) * (W - pad * 2), Y = (v) => pad / 2 + (1 - (v - lo) / (hi - lo)) * (H - pad * 1.6)
  const d = pts.map(([i, v], k) => (k ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' ')
  return (
    <svg className="curve" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`De ${kg(a.poids)} aujourd’hui à ${kg(a.cible)} vers le ${fdateLong(pr.end)}`}>
      <path d={`${d} L${X(n)} ${H - pad / 2} L${X(0)} ${H - pad / 2}Z`} className="curve-a" />
      <path d={d} className="curve-l" pathLength="1" />
      <circle cx={X(0)} cy={Y(a.poids)} r="5" className="curve-p0" /><circle cx={X(n)} cy={Y(a.cible)} r="6" className="curve-p1" />
      <text x={X(0)} y={Y(a.poids) - 12} className="curve-t">{kg(a.poids)}</text>
      <text x={X(n)} y={Y(a.cible) - 14} textAnchor="end" className="curve-t b">{kg(a.cible)}</text>
      <text x={X(0)} y={H - 2} className="curve-x">Aujourd’hui</text>
      <text x={X(n)} y={H - 2} textAnchor="end" className="curve-x">{pr.end.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</text>
    </svg>
  )
}
function Result({ a, cal, day }) {
  const pr = projection(a, cal), total = day.reduce((s, d) => s + d.k, 0)
  const said = FREINS.filter(([k]) => a.freins.includes(k))
  const { all } = matching(a)
  return (
    <div className="f-res">
      <h1 tabIndex={-1} className="f-q big"><N n={a.prenom} />, voici ton programme.</h1>
      <div className="res-grid">
        <section className="res-box glass">
          <h2 className="res-h">Tes chiffres du jour</h2>
          <div className="res-k"><Ring value={cal.k} max={cal.k} size={150} stroke={13} caption="kcal par jour" /><MacroBars t={{ p: cal.p, c: cal.c, l: cal.l }} cal={cal} /></div>
          <p className="mu small">Ton maintien est de {fmt(cal.maintien)} kcal. {a.objectif === 'perte' ? 'Tu manges 20 % en dessous pour puiser dans tes réserves.' : a.objectif === 'masse' ? 'Tu manges 12 % au-dessus pour construire du muscle.' : 'Tu manges à ton maintien.'}</p>
        </section>
        <section className="res-box glass">
          {pr ? <>
            <h2 className="res-h">{kg(a.cible)} vers le {fdateLong(pr.end)}</h2>
            <Curve a={a} pr={pr} />
            <p className="mu small">Estimation au rythme de {fmt(pr.perWeek, 1)} kg par semaine, si tu suis ton quota. Elle se recalcule à chaque pesée.</p>
          </> : <>
            <h2 className="res-h">Ton cap : garder {kg(a.poids)}</h2>
            <p className="res-big num"><Num v={all.length} /> <small>recettes à ton maintien</small></p>
            <p className="mu small">Tes calories se recalculent à chaque pesée : si ton poids bouge, ton quota suit.</p>
          </>}
        </section>
        {said.length > 0 && <section className="res-box glass wide">
          <h2 className="res-h">Ce que tu m’as dit, ce que ton programme fait</h2>
          <ul className="said">{said.map(([k, t, ans, ic]) => <li key={k}><span className="opt-ic"><QIcon name={ic} size={32} /></span><div><b>« {t} »</b><span>{ans}</span></div></li>)}</ul>
        </section>}
        <section className="res-box glass wide">
          <div className="res-h2"><h2 className="res-h">Ta première journée</h2><span className="pill">{fmt(total)} kcal sur {fmt(cal.k)}</span></div>
          <ul className="res-day">{day.map((d) => (
            <li key={d.slot}><Stack r={d.r} size={40} /><span className="grow"><small>{d.label}</small><b>{d.r.n}</b><em>{d.por === 1 ? '1 portion' : fmt(d.por, d.por % 1 ? 1 : 0) + ' portions'} · {d.r.t} min</em></span><b className="num">{fmt(d.k)} kcal</b></li>
          ))}</ul>
        </section>
      </div>
    </div>
  )
}

/* ---------- Preuve ---------- */
function Proof({ a }) {
  return (
    <div className="f-proof">
      <h1 tabIndex={-1} className="f-q">Tu ne te lances pas seul, <N n={a.prenom} />.</h1>
      <p className="f-sub">{PROOF.goal[a.objectif]}</p>
      <div className="pf-stats">
        <div className="pf-stat glass"><b className="num">669</b><p>recettes pour la prise de masse et la perte de poids</p></div>
        <div className="pf-stat glass"><b className="num">6</b><p>repas par jour, le rythme de Myfit en prise de masse</p></div>
      </div>
      <figure className="pf-quote glass">
        <img src="/myfit-full.webp" alt="Myfit, coach nutrition et sport" width="800" height="1200" />
        <div>
          <span className="pf-mark" aria-hidden="true"><svg width="30" height="23" viewBox="0 0 34 26"><path d="M0 26V15.6C0 6.8 4.6 1.6 13.4 0l1.4 4.2C9.6 5.6 7.4 8.8 7.2 13H14v13Zm19 0V15.6C19 6.8 23.6 1.6 32.4 0l1.4 4.2c-5.2 1.4-7.4 4.6-7.6 8.8H33v13Z" /></svg></span>
          <blockquote><N n={a.prenom} />, {PROOF.quote.charAt(0).toLowerCase() + PROOF.quote.slice(1)}</blockquote>
          <figcaption><b>Myfit</b><span>Coach nutrition et sport, créateur de Nutri-Sport</span></figcaption>
        </div>
      </figure>
    </div>
  )
}

/* ---------- Formules ---------- */
/* Code d'accès offert par Myfit : inscription sans paiement */
const giftCode = () => (location.hash.match(/[?&]code=([A-Za-z0-9]+)/)?.[1] || '').toUpperCase()
// Le code est vérifié dans la base : il marche depuis n'importe quel appareil
function useGift(v) {
  const { giftStatus } = useStore()
  const c = v.replace(/\s/g, '').toUpperCase()
  const [res, setRes] = useState({ c: '', st: null })
  useEffect(() => {
    if (c.length !== 6) return
    let live = true
    giftStatus(c).then((st) => live && setRes({ c, st: st || 'none' }))
    return () => { live = false }
  }, [c])
  if (!c) return { hint: '' }
  if (c.length < 6) return { hint: `Le code fait 6 caractères : il en manque ${6 - c.length}.` }
  if (c.length > 6) return { hint: 'Le code fait 6 caractères : retire ceux en trop.' }
  if (res.c !== c) return { hint: 'Je vérifie ce code…' }
  if (res.st === 'none') return { hint: 'Ce code ne correspond à aucun accès offert. Vérifie-le dans le message de Myfit.' }
  if (res.st.used) return { hint: 'Ce code a déjà servi pour une inscription. Demande un nouveau code à Myfit.' }
  return { g: { code: c, plan: res.st.plan } }
}
function GiftBox({ onGift }) {
  const [open, setOpen] = useState(() => !!giftCode()), [v, setV] = useState(giftCode)
  const { g, hint } = useGift(v)
  if (!open) return <button type="button" className="gift-open glass" onClick={() => { sfx.toggle(); setOpen(true) }}><Icon name="key" size={18} /><span>J’ai un code d’accès offert par Myfit</span><Icon name="arrow" size={16} /></button>
  return (
    <form className={'gift-box glass' + (g ? ' ok' : '')} onSubmit={(e) => { e.preventDefault(); if (g) onGift(g) }}>
      <label className="lg-f"><span>Code d’accès offert</span><input value={v} onChange={(e) => setV(e.target.value.toUpperCase())} placeholder="6 caractères" maxLength={8} autoCapitalize="characters" autoComplete="off" spellCheck={false} autoFocus={!giftCode()} /></label>
      {g ? <><p className="gift-ok"><Icon name="check" size={16} /><span>Accès offert par Myfit : formule <b>{planById(g.plan).n}</b>, gratuite.</span></p><button className="btn lg block">J’active mon accès offert<Icon name="arrow" size={20} /></button></>
        : <p className="lg-hint" aria-live="polite">{hint && <><Icon name="arrow" size={16} />{hint}</>}</p>}
    </form>
  )
}

function Pricing({ a, onPick, onGift }) {
  const linked = !!giftCode() // arrivé par le lien d'un accès offert : le code passe avant les prix
  const rec = a.essai === 'coach' || a.freins.includes('lache') ? 'coaching' : 'programme'
  const why = rec === 'coaching' ? (a.essai === 'coach' ? 'Tu as déjà été suivi : Myfit reprend ce rôle.' : 'Tu lâches souvent après quelques semaines : Myfit te relance.') : 'Tes calories, ta semaine et ta liste de courses, prêtes chaque jour.'
  return (
    <div className="f-price">
      <h1 tabIndex={-1} className="f-q big">{linked ? <>Ton accès offert, <N n={a.prenom} />.</> : <>Choisis ta formule, <N n={a.prenom} />.</>}</h1>
      <p className="f-sub">{linked ? 'Myfit t’offre ton accès : active-le ci-dessous, sans paiement.' : 'Sans engagement : tu arrêtes quand tu veux, depuis ton profil.'}</p>
      {linked && <GiftBox onGift={onGift} />}
      <div className="fp-grid">{PLANS.map((p) => {
        const on = p.id === rec
        return (
          <div key={p.id} className={'fp glass' + (on ? ' rec' : '')}>
            {on && <span className="plan-tag">Recommandée pour toi</span>}
            <h2>{p.n}</h2>
            <p className="mu">{on ? why : p.d}</p>
            <p className="fp-day"><b className="num">{fmt(perDay(p.m), 2)}&nbsp;€</b><span>par jour</span></p>
            <p className="fp-vs">{p.vs}</p>
            <p className="fp-m">Soit {eur(p.m)} par mois</p>
            <ul>{p.items.map((x) => <li key={x}><Icon name="check" size={16} />{x}</li>)}</ul>
            <button type="button" className={'btn lg block' + (on ? '' : ' ghost')} onClick={() => onPick(p.id)}>Je choisis {p.n}</button>
          </div>
        )
      })}</div>
      {!linked && <GiftBox onGift={onGift} />}
    </div>
  )
}

function Pay({ a, plan, setPlan, email, setEmail, pwd, setPwd, gift, onDone, help }) {
  const p = planById(plan), whop = !gift && WHOP[plan]
  return (
    <form id="f-pay" className="f-pay" onSubmit={(e) => { e.preventDefault(); onDone() }}>
      <h1 tabIndex={-1} className="f-q">Dernière étape, <N n={a.prenom} />.</h1>
      <div className="pay-sum glass">
        <div><small className="mu">Ta formule</small><b>{p.n}</b></div>
        {gift ? <div className="r"><b className="num">0 € <small>offert par Myfit</small></b><small className="mu"><s>{eur(p.m)} par mois</s></small></div> : <div className="r"><b className="num">{fmt(perDay(p.m), 2)} € <small>par jour</small></b><small className="mu">{eur(p.m)} par mois</small></div>}
      </div>
      {!gift && <div className="pay-switch glass" role="radiogroup" aria-label="Formule">{PLANS.map((x) => <button key={x.id} type="button" role="radio" aria-checked={plan === x.id} className={plan === x.id ? 'on' : ''} onClick={() => { sfx.toggle(); setPlan(x.id) }}>{x.n}</button>)}</div>}
      {help ? <div className="login glass">
        <p className="lg-hint" role="status"><Icon name="arrow" size={16} />{help}</p>
        <label className="lg-f"><span>Adresse e-mail</span><input type="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="lg-f"><span>Mot de passe</span><input type="password" autoComplete="current-password" value={pwd} onChange={(e) => setPwd(e.target.value)} /></label>
      </div> : <p className="pay-acc glass"><Icon name="check" size={16} />Ton compte : <b>{email}</b></p>}
      <ul className="pay-list">
        <li><Icon name="check" size={16} />Ta première journée est déjà prête.</li>
        {gift ? <li><Icon name="check" size={16} />Aucun paiement, aucune carte bancaire : ton accès est offert par Myfit.</li> : <><li><Icon name="check" size={16} />Tu changes de formule quand tu veux.</li>
        <li><Icon name="check" size={16} />Sans engagement : tu arrêtes en deux clics.</li></>}
      </ul>
      {whop ? <p className="pay-whop"><Icon name="lock" size={16} />Paiement sécurisé par Whop. Tu reviens ici automatiquement une fois le paiement validé.</p>
        : null}
    </form>
  )
}

/* Barre « mon programme » sur téléphone : le produit se remplit pendant les questions */
function LiveChip({ a, cal }) {
  if (!cal) return null
  const n = a.exclus.length ? matching(a).all.length : null
  return (
    <div className="f-chip glass" aria-live="polite">
      <Ring value={cal.k} max={cal.k} size={40} stroke={5} caption="" />
      <span><b className="num"><Num v={cal.k} /></b> kcal par jour</span>
      <span className="mu">{cal.p} g de protéines{n !== null ? ` · ${n} recettes` : a.repas ? ` · ${a.repas} repas` : ''}</span>
    </div>
  )
}

/* ---------- Parcours ---------- */
const START = { prenom: '', objectif: '', sexe: '', age: '', taille: 170, poids: 70, cible: null, activite: '', freins: [], temps: '', repas: '', exclus: [], essai: '' }

export default function Funnel() {
  const { subscribe, markPaid, me, ready: loaded } = useStore()
  const [a, setA] = useState(START)
  const [i, setI] = useState(0), [dir, setDir] = useState(1), [leave, setLeave] = useState(0)
  const [sound, setSound] = useState(true)
  const [talk, setTalk] = useState(false)
  const [plan, setPlan] = useState('programme')
  const [gift, setGift] = useState(null) // code d'accès offert validé : pas de paiement
  const [email, setEmail] = useState(''), [pwd, setPwd] = useState(''), [help, setHelp] = useState(''), [sending, setSending] = useState(false)
  const busy = useRef(false)
  const [toast, setToast] = useState(null)
  const flow = useMemo(() => flowOf(a), [a.objectif])
  const hint = emailHint(email), emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) && !/\s/.test(email.trim())
  const [shown, setShown] = useState(false)
  const step = flow[i]
  const qn = QUESTIONS.filter((s) => flow.includes(s)), qi = qn.indexOf(step)
  const up = (p) => setA((x) => ({ ...x, ...p }))
  const cal = ready(a) ? needs(a) : null
  const day = useMemo(() => (cal && a.repas ? firstDay(a, cal.k) : []), [cal?.k, a.repas, a.exclus, a.temps, a.freins])

  useEffect(() => onSpeaking(setTalk), [])
  useEffect(() => () => stop(), [])
  useEffect(() => {
    document.querySelector('.f-main h1')?.focus({ preventScroll: true }); window.scrollTo(0, 0)
    if (sound && hasVoice()) speak(linesFor(step, a)); else stop()
    if (step === 'done') sfx.success()
  }, [step])

  // Passage d'un écran à l'autre : sortie animée, puis entrée
  const go = (d) => {
    sfx[d > 0 ? 'next' : 'back']()
    const run = () => { setLeave(0); setDir(d); setI((k) => Math.min(flow.length - 1, Math.max(0, k + d))); busy.current = false }
    if (reduced()) run(); else { setLeave(d); setTimeout(run, LEAVE) }
  }
  const next = () => go(1)
  const back = () => { if (!busy.current) { busy.current = true; go(-1) } }
  // Une réponse choisie : petit son, case cochée, puis question suivante
  // Réponse validée : une phrase qui conforte le choix s'affiche en bas, puis question suivante
  const affirm = (k, patch = {}) => {
    if (busy.current) return
    busy.current = true
    const na = { ...a, ...patch }; up(patch)
    const nn = na.exclus.length ? matching(na).all.length : null, text = OK[k]?.(na, nn)
    if (!text) { setTimeout(next, reduced() ? 150 : PICK_DELAY); return }
    const ms = okTime(text)
    setTimeout(() => { setToast({ text, ms, id: Date.now(), ...okMedia(k, { ...na, email: email.trim() }, nn) }); sfx.toggle(); if (sound && hasVoice()) speak([{ id: 'ok', text }]) }, reduced() ? 0 : 260)
    setTimeout(() => { next(); setTimeout(() => setToast(null), LEAVE + 200) }, ms)
  }
  const pick = (k) => (v) => { if (!busy.current) { sfx.select(); affirm(k, { [k]: v }) } }
  const toggleSound = () => { const v = !sound; setSound(v); setSfx(v); if (!v) stop(); else { sfx.toggle(); speak(linesFor(step, a)) } }

  const opts = { objectif: OBJECTIFS, sexe: [['F'], ['H']], age: AGES, temps: TEMPS, essai: ESSAIS }[step]
  useEffect(() => {
    if (!opts) return
    const h = (e) => { if (e.target.tagName === 'INPUT' || e.altKey || e.ctrlKey || e.metaKey) return; const n = +e.key; if (n >= 1 && n <= opts.length) pick(step)(opts[n - 1][0]) }
    addEventListener('keydown', h); return () => removeEventListener('keydown', h)
  }, [step])

  // Paiement Whop : le compte est créé avant le paiement, puis Whop renvoie sur #/commencer?paye=1
  // Les réponses restent dans ce navigateur le temps du paiement, pour l'écran de bienvenue.
  const KEY = 'ns-funnel-whop'
  const back1 = useRef(/[?&]paye=1/.test(location.hash))
  useEffect(() => {
    if (!back1.current || !loaded) return
    back1.current = false
    history.replaceState(null, '', '#/commencer')
    if (!me) return
    let s = null
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); localStorage.removeItem(KEY) } catch { /* stockage indisponible */ }
    markPaid().then(() => {
      if (!s) { location.hash = '#/client'; return }
      setA(s.a); setPlan(s.plan); setEmail(s.email); setI(flowOf(s.a).indexOf('done'))
    })
  }, [loaded, me])

  // Fin du questionnaire : création du compte avec les réponses, puis paiement Whop si la formule en a un
  const pay = async () => {
    if (sending) return
    if (help && (!email.trim() || !pwd)) return setHelp('Entre ton adresse e-mail et ton mot de passe.')
    setSending(true)
    const entries = day.map((d) => ({ meal: TO_PROG[d.r.m], food: d.r.n, grams: 100 * d.por, p: d.r.p, c: d.r.c, l: d.r.l, rid: d.r.id, por: d.por }))
    const welcome = (gift?.plan || plan) === 'coaching' ? `Bonjour ${a.prenom.trim()}, ici Myfit. J’ai bien reçu ta fiche : ${fmt(cal.k)} kcal par jour, ${a.repas} repas. Ta journée est prête dans Programme. Écris-moi ici si une recette ne te va pas.` : null
    const r = await subscribe({ ...profile(a), prenom: a.prenom.trim(), tranche_age: a.age, cible: a.cible, freins: a.freins, temps: a.temps, repas: a.repas, exclus: a.exclus.filter((x) => x !== 'rien'), essai: a.essai, plan, email: email.trim(), password: pwd, gift: gift?.code }, entries, welcome)
    if (r.hint) { setSending(false); return setHelp(r.hint) }
    setHelp('')
    const url = !gift && WHOP[plan]
    if (!url) { setSending(false); return next() }
    try { localStorage.setItem(KEY, JSON.stringify({ a, plan, email: email.trim(), ts: Date.now() })) } catch { /* stockage indisponible */ }
    sfx.success(); location.href = url
  }

  const H = (t) => <h1 tabIndex={-1} className="f-q">{nm(t, a.prenom.trim())}</h1>
  const Sub = ({ k }) => (Q[k]?.sub ? <p className="f-sub">{Q[k].sub}</p> : null)
  const delta = a.cible != null ? a.cible - a.poids : 0
  const cibleOk = a.objectif === 'masse' ? delta > 0 : delta < 0
  const nMatch = a.exclus.length ? matching(a).all.length : null
  const Btn = ({ children, ok = true, onClick = next, icon = 'arrow', type = 'button', form }) => <button type={type} form={form} className="btn lg f-cta" disabled={!ok} onClick={type === 'submit' ? undefined : onClick}>{children}<Icon name={icon} size={20} /></button>

  let body, action = null
  switch (step) {
    case 'prenom':
      body = (
        <form id="f-name" onSubmit={(e) => { e.preventDefault(); if (a.prenom.trim()) affirm('prenom', { prenom: a.prenom.trim() }) }}>
          {H(Q.prenom.q(a))}<Sub k="prenom" />
          <label className="sr" htmlFor="f-prenom">Ton prénom</label>
          <div className="f-field glass"><input id="f-prenom" className="f-input" autoComplete="given-name" autoCapitalize="words" enterKeyHint="next" maxLength={30} value={a.prenom} onChange={(e) => up({ prenom: e.target.value.replace(/^\s+/, '') })} placeholder="Ton prénom" autoFocus /></div>
          <p className="by"><img src="/myfit.jpg" alt="" width="36" height="36" /><span>Questionnaire conçu par <b>Myfit</b>. Deux minutes, et tu sais quoi manger.</span></p>
        </form>
      )
      action = <Btn type="submit" form="f-name" ok={!!a.prenom.trim()}>Je continue</Btn>
      break
    case 'objectif': body = <>{H(Q.objectif.q(a))}<Sub k="objectif" /><Choice options={OBJECTIFS} value={a.objectif} onPick={pick('objectif')} /></>; break
    case 'sexe': body = <>{H(Q.sexe.q(a))}<Sub k="sexe" /><Choice cols options={[['F', 'Une femme', '', 'femme'], ['H', 'Un homme', '', 'homme']]} value={a.sexe} onPick={pick('sexe')} /></>; break
    case 'age': body = <>{H(Q.age.q(a))}<Sub k="age" /><Carousel label="Tranche d’âge" options={AGES.map(([v, t]) => [v, t.replace(' ans', '').replace(' et plus', '+').replace(' à ', '–'), v === '55' ? 'ans et plus' : 'ans'])} value={a.age} onPick={pick('age')} /></>; break
    case 'mesures':
      body = <>{H(Q.mesures.q(a))}<Sub k="mesures" /><div className="dials"><Ruler label="Taille" unit="cm" value={a.taille} min={140} max={210} onChange={(v) => up({ taille: v })} /><Ruler label="Poids" unit="kg" value={a.poids} min={40} max={180} step={0.5} onChange={(v) => up({ poids: v })} /></div></>
      action = <Btn onClick={() => affirm('mesures', a.cible == null || a.objectif === 'maintien' ? { cible: a.objectif === 'masse' ? a.poids + 4 : a.objectif === 'perte' ? Math.round(a.poids * 0.92) : null } : {})}>Je continue</Btn>
      break
    case 'cible':
      body = (
        <>{H(Q.cible.q(a))}<Sub k="cible" />
          <div className="dials one"><Ruler label="Poids visé" unit="kg" value={a.cible ?? a.poids} min={40} max={180} step={0.5} onChange={(v) => up({ cible: v })} /></div>
          <p className={'f-delta' + (cibleOk ? '' : ' err')} aria-live="polite">{cibleOk ? <>Soit <b className="num">{kg(Math.abs(delta))}</b> à {a.objectif === 'masse' ? 'prendre' : 'perdre'}.</> : a.objectif === 'masse' ? 'Pour une prise de muscle, vise un poids au-dessus de ton poids actuel.' : 'Pour perdre du gras, vise un poids en dessous de ton poids actuel.'}</p>
        </>
      )
      action = <Btn ok={cibleOk} onClick={() => affirm('cible')}>Je continue</Btn>
      break
    case 'activite':
      body = <>{H(Q.activite.q(a))}<Sub k="activite" /><StopSlider label="Séances par semaine" stops={ACTIVITES.map((x, k) => [...x, ['0', '1–2', '3–4', '5+'][k]])} value={a.activite || '1.375'} onChange={(v) => up({ activite: v })} /></>
      action = <Btn onClick={() => affirm('activite', { activite: a.activite || '1.375' })}>Je continue</Btn>
      break
    case 'login':
      body = (
        <form id="f-login" onSubmit={(e) => { e.preventDefault(); const typo = hint.startsWith('Tu voulais'); if (emailOk && pwd.length >= 6 && (!typo || shown)) { sfx.success(); affirm('login') } setShown(true) }} noValidate>
          {H(Q.login.q(a))}<Sub k="login" />
          <div className="login glass">
            <label className="lg-f"><span>Adresse e-mail</span><input type="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => email && setShown(true)} placeholder="prenom@exemple.fr" aria-describedby="lg-hint" /></label>
            <label className="lg-f"><span>Mot de passe</span><input type="password" autoComplete="new-password" value={pwd} onChange={(e) => setPwd(e.target.value)} placeholder="Ton mot de passe" aria-describedby="lg-hint" /></label>
          </div>
          <p id="lg-hint" className="lg-hint" aria-live="polite">{shown && (hint || pwd.length < 6) ? <>{hint.startsWith('Tu voulais') ? <button type="button" className="lg-fix" onClick={() => { sfx.toggle(); setEmail(hint.replace(/^Tu voulais peut-être dire | \?$/g, '')) }}>{hint}</button> : <><Icon name="arrow" size={16} />{hint || (pwd ? 'Ajoute encore quelques caractères : il en faut au moins 6.' : 'Choisis un mot de passe d’au moins 6 caractères pour protéger ton compte.')}</>}</> : ''}</p>
        </form>
      )
      action = <Btn type="submit" form="f-login">Je crée mon compte</Btn>
      break
    case 'freins':
      body = <>{H(Q.freins.q(a))}<Sub k="freins" /><SwipeDeck items={FREINS} onDone={(v) => affirm('freins', { freins: v })} /></>
      break
    case 'temps': body = <>{H(Q.temps.q(a))}<Sub k="temps" /><Choice options={TEMPS} value={a.temps} onPick={pick('temps')} /></>; break
    case 'repas':
      body = <>{H(Q.repas.q(a))}<Sub k="repas" /><DayBuilder n={+(a.repas || 4)} onChange={(v) => up({ repas: String(v) })} /></>
      action = <Btn onClick={() => affirm('repas', { repas: a.repas || '4' })}>Je garde {a.repas || 4} repas</Btn>
      break
    case 'exclus':
      body = (
        <>{H(Q.exclus.q(a))}<Sub k="exclus" />
          <PhotoToggles options={EXCLUS} value={a.exclus} none="rien" onChange={(v) => up({ exclus: v })} onNone={() => affirm('exclus', { exclus: ['rien'] })} />
          <p className="f-delta" aria-live="polite">{nMatch !== null ? <><b className="num">{nMatch}</b> recettes te correspondent.</> : ' '}</p>
        </>
      )
      action = <Btn ok={a.exclus.length > 0} onClick={() => affirm('exclus')}>Je continue</Btn>
      break
    case 'essai': body = <>{H(Q.essai.q(a))}<Sub k="essai" /><Choice options={ESSAIS} value={a.essai} onPick={pick('essai')} /></>; break
    case 'load': body = <Loading a={a} onDone={next} />; break
    case 'result': body = <Result a={a} cal={cal} day={day} />; action = <Btn>Je débloque mon programme</Btn>; break
    case 'proof': body = <Proof a={a} />; action = <Btn>Je construis mon programme</Btn>; break
    case 'pricing': body = <Pricing a={a} onPick={(p) => { sfx.select(); setGift(null); setPlan(p); next() }} onGift={(g) => { sfx.success(); setGift(g); setPlan(g.plan); next() }} />; break
    case 'pay': body = <Pay a={a} plan={plan} setPlan={setPlan} email={email} setEmail={setEmail} pwd={pwd} setPwd={setPwd} gift={gift} onDone={pay} help={help} />; action = <Btn type="submit" form="f-pay" ok={!sending} icon={!gift && WHOP[plan] ? 'lock' : 'check'}>{gift ? 'J’active mon accès offert' : WHOP[plan] ? `Je paie ma formule ${planById(plan).n}` : `Je démarre ma formule ${planById(plan).n}`}</Btn>; break
    case 'done':
      body = (
        <div className="f-done">
          <span className="done-ic"><Icon name="check" size={38} /></span>
          <h1 tabIndex={-1} className="f-q big c">Bienvenue, <N n={a.prenom} />.</h1>
          <p className="f-sub c">Ta formule {planById(plan).n} est active{gift ? ', offerte par Myfit' : ''}. Ta première journée est déjà dans ton programme{plan === 'coaching' ? ', et Myfit t’a laissé un message' : ''}.</p>
        </div>
      )
      action = <a className="btn lg f-cta" href="#/client">J’ouvre mon app<Icon name="arrow" size={20} /></a>
      break
  }

  const wide = ['load', 'result', 'pricing', 'pay', 'done'].includes(step)
  const pct = qi >= 0 ? (qi + 1) / qn.length : 1
  return (
    <div className={'funnel' + (wide ? ' wide' : '') + (toast ? ' toasting' : '') + ' st-' + step}>
      <QDefs />
      <Backdrop i={i} />
      <header className="f-top">
        <div className="f-top-in glass">
          {i > 0 && !['done', 'load'].includes(step) ? <button type="button" className="f-ib" onClick={back} aria-label="Écran précédent"><Icon name="back" size={22} /></button> : <a href="#/" className="f-ib" aria-label="Je quitte et reviens à l’accueil"><Icon name="x" size={20} /></a>}
          <div className="f-prog" role="progressbar" aria-label="Avancement" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)}><i style={{ width: pct * 100 + '%' }} /></div>
          <button type="button" className={'f-ib f-sound' + (sound ? ' on' : '')} aria-pressed={sound} aria-label="Son et voix" onClick={toggleSound}>
            {sound ? (talk ? <Wave on /> : <Icon name="speaker" size={20} />) : <Icon name="mute" size={20} />}
          </button>
        </div>
      </header>
      <main id="main" className="f-main">
        <div className={'f-body' + (wide ? '' : ' split')}>
          <div className="f-col">
            {!wide && <LiveChip a={a} cal={cal} />}
            <div className={'f-step ' + (dir > 0 ? 'fwd' : 'bwd') + (leave ? (leave > 0 ? ' out-l' : ' out-r') : '')} key={step}>{body}</div>
            {action && <div className="f-actions"><div className="f-actions-in">{action}</div></div>}
          </div>
          {!wide && <Live a={a} />}
        </div>
      </main>
      <div className="f-toast-wrap" role="status" aria-live="polite">
        {toast && <div className="f-toast glass" key={toast.id} style={{ '--ms': toast.ms + 'ms' }}><span className="f-toast-m">{toast.m}<span className="tm-ok"><Icon name="check" size={11} /></span></span><div className="f-toast-t">{toast.l && <b>{toast.l}</b>}<p>{nm(toast.text, a.prenom.trim())}</p></div><i aria-hidden="true" /></div>}
      </div>
    </div>
  )
}
