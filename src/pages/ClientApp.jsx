import { useMemo, useState } from 'react'
import { Icon } from '../icons'
import { calc, DAYS, MEALS, ACT, OBJ, nz } from '../lib/nutrition'
import { FOODS } from '../lib/foods'
import { useStore, TODAY, iso } from '../store'
import { planById, WHOP } from '../lib/plans'
import { CoachLogin } from './CoachDash'
import { Forgot, Shell } from './Password'
import Recettes, { Stack } from './Recipes'
import { RECIPES, ingredient, ingPhoto } from '../lib/recipes'
import { Quota, Chart, Chat, Photos, FoodPick, Segmented, Logo, Num, Ring, MacroBars, tot, kcal, fmt, fdate, mealName, Skel, useBoot, initials, FoodImg, photoOf } from '../ui'

const TABS = [['menu', 'flame', 'Accueil'], ['prog', 'calendar', 'Programme'], ['rec', 'plate', 'Recettes'], ['suivi', 'scale', 'Suivi'], ['cour', 'basket', 'Courses'], ['msg', 'voice', 'Myfit']]

function Field({ label, children }) { return <label className="fld"><span>{label}</span>{children}</label> }

function Menu({ c, cal, last, entries, go, coach }) {
  const { updateClient, signOut } = useStore()
  const upd = (p) => updateClient(c.id, p)
  const today = entries.filter((x) => x.weekday === TODAY)
  return (
    <>
      <div className="hello">
        <p className="mu small">{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>Bonjour <span className="fn">{c.prenom}</span></h1>
      </div>
      <Quota cal={cal} e={today} title="Quota du jour" size={140} />
      <div className="row-btns"><button type="button" className="btn ghost grow" onClick={() => go('prog')}><Icon name="calendar" size={18} />Mon programme</button><button type="button" className="btn ghost grow" onClick={() => go('rec')}><Icon name="plate" size={18} />Les recettes</button></div>
      <section className="card">
        <div className="card-h"><h3>Ton objectif</h3><span className="pill">{OBJ.find((o) => o[0] === c.objectif)[1]}</span></div>
        <div className="obj-k"><b className="num"><Num v={cal.k} /></b><span>kcal / jour</span></div>
        <dl className="kv3">
          <div><dt>Protéines</dt><dd><Num v={cal.p} /> g</dd></div>
          <div><dt>Glucides</dt><dd><Num v={cal.c} /> g</dd></div>
          <div><dt>Lipides</dt><dd><Num v={cal.l} /> g</dd></div>
        </dl>
        <p className="mu small">Maintien {fmt(cal.maintien)} kcal. Calculé avec ton dernier poids ({fmt(last, 1)} kg) : il se met à jour à chaque pesée.</p>
      </section>
      <section className="card">
        <div className="card-h"><h3>Mon profil</h3></div>
        <div className="form2">
          <Field label="Prénom"><input defaultValue={c.prenom} onBlur={(e) => e.target.value.trim() && upd({ prenom: e.target.value.trim() })} /></Field>
          <Field label="Nom"><input defaultValue={c.nom} onBlur={(e) => upd({ nom: e.target.value.trim() })} /></Field>
          <Field label="Âge"><input type="number" inputMode="numeric" defaultValue={c.age} onBlur={(e) => +e.target.value && upd({ age: +e.target.value })} /></Field>
          <Field label="Taille (cm)"><input type="number" inputMode="numeric" defaultValue={c.taille} onBlur={(e) => +e.target.value && upd({ taille: +e.target.value })} /></Field>
          <Field label="Poids (kg)"><button type="button" className="ro" onClick={() => go('suivi')}>{fmt(last, 1)}<small>Modifier dans Suivi</small></button></Field>
          <Field label="Sexe"><select value={c.sexe} onChange={(e) => upd({ sexe: e.target.value })}><option value="H">Homme</option><option value="F">Femme</option></select></Field>
        </div>
        <Field label="Activité"><select value={c.activite} onChange={(e) => upd({ activite: +e.target.value })}>{ACT.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></Field>
        <div className="fld"><span id="lbl-obj">Objectif</span><Segmented label="Objectif" value={c.objectif} onChange={(v) => upd({ objectif: v })} options={OBJ} /></div>
      </section>
      {!coach && <button type="button" className="btn ghost block" onClick={signOut}>Je me déconnecte</button>}
    </>
  )
}

function Programme({ c, cal, entries, go }) {
  const { addEntry, delEntry } = useStore()
  const [day, setDay] = useState(TODAY), [open, setOpen] = useState(null)
  const de = entries.filter((x) => x.weekday === day)
  const t = tot(de), K = kcal(t)
  const monday = new Date(); monday.setDate(monday.getDate() - TODAY)
  return (
    <>
      <h1 className="pg-t">Mon programme</h1>
      <div className="row-btns"><button type="button" className="btn ghost sm" onClick={() => go('rec')}><Icon name="plate" size={16} />Je choisis une recette</button><button type="button" className="btn ghost sm" onClick={() => go('scan')}><Icon name="barcode" size={16} />Je scanne un produit</button></div>
      <div className="days" role="tablist" aria-label="Jour">
        {DAYS.map((d, i) => { const dt = new Date(monday); dt.setDate(monday.getDate() + i); return <button key={d} role="tab" aria-selected={i === day} aria-label={d} className={(i === day ? 'on' : '') + (i === TODAY ? ' today' : '')} onClick={() => { setDay(i); setOpen(null) }}><small>{d.slice(0, 3)}</small><b className="num">{dt.getDate()}</b></button> })}
      </div>
      <section className="card day-sum" aria-live="polite">
        <Ring value={K} max={cal.k} size={92} stroke={9} />
        <div className="grow"><p className="day-t">{DAYS[day]}{day === TODAY && <span className="pill red sm">Aujourd’hui</span>}</p><MacroBars t={t} cal={cal} compact /></div>
      </section>
      {MEALS.map(([k, n]) => {
        const items = de.filter((x) => x.meal === k), mk = Math.round(kcal(tot(items)))
        return (
          <section className="card meal" key={k}>
            <div className="card-h"><h3>{n}</h3><span className="mu small">{mk ? fmt(mk) + ' kcal' : 'Vide'}</span></div>
            {items.length > 0 && <ul className="items">{items.map((x) => <li key={x.id}>{x.rid ? <Stack r={RECIPES.find((r) => r.id === x.rid)} size={40} /> : <FoodImg n={x.food} size={40} />}<div><b>{x.food}</b><small>{x.rid ? `${x.por} portion${x.por > 1 ? 's' : ''}` : `${x.grams} g`} · {Math.round((x.p * 4 + x.c * 4 + x.l * 9) * x.grams / 100)} kcal</small></div><button type="button" className="icon-btn sm" aria-label={'Retirer ' + x.food} onClick={() => delEntry(c.id, x.id)}><Icon name="x" size={16} /></button></li>)}</ul>}
            {open === k ? <FoodPick onCancel={() => setOpen(null)} onAdd={(f, g) => { addEntry(c.id, { weekday: day, meal: k, food: f.n, grams: g, p: f.p, c: f.c, l: f.l }); setOpen(null) }} />
              : <button type="button" className="add-line" onClick={() => setOpen(k)}><Icon name="plus" size={16} />J’ajoute un aliment</button>}
          </section>
        )
      })}
    </>
  )
}

function Suivi({ c, w, cal }) {
  const { addWeight, delWeight } = useStore()
  const [nw, setNw] = useState({ day: iso(new Date()), kg: '' })
  const last = w.length ? +w[w.length - 1].kg : c.poids, first = w.length ? +w[0].kg : c.poids, d = last - first
  const submit = (e) => { e.preventDefault(); const kg = parseFloat(String(nw.kg).replace(',', '.')); if (!(kg > 20 && kg < 300)) return; addWeight(c.id, nw.day, kg); setNw({ ...nw, kg: '' }) }
  const rev = [...w].reverse()
  return (
    <>
      <h1 className="pg-t">Mon suivi</h1>
      <div className="kpis2">
        <div className="kpi"><small>Poids actuel</small><b className="num"><Num v={last} d={1} /> <span>kg</span></b></div>
        <div className="kpi"><small>Depuis le début</small><b className={'num ' + (d < 0 ? 'down' : d > 0 ? 'up' : '')}>{d > 0 ? '+' : d < 0 ? '−' : ''}<Num v={Math.abs(d)} d={1} /> <span>kg</span></b></div>
      </div>
      <section className="card">
        <div className="card-h"><h3>Courbe de poids</h3><span className="mu small">{w.length} pesées</span></div>
        <Chart w={w} height={240} />
        <form className="w-form" onSubmit={submit}>
          <label className="field full"><span className="sr">Date</span><input type="date" value={nw.day} max={iso(new Date())} onChange={(e) => setNw({ ...nw, day: e.target.value })} /></label>
          <label className="field grams flex"><span className="sr">Poids en kg</span><input type="number" step="0.1" inputMode="decimal" placeholder="Poids" value={nw.kg} onChange={(e) => setNw({ ...nw, kg: e.target.value })} /><em>kg</em></label>
          <button className="btn sm" disabled={!nw.kg}><Icon name="plus" size={16} />J’ajoute</button>
        </form>
        <p className="mu small">Ton objectif se recalcule : {fmt(cal.k)} kcal / jour.</p>
      </section>
      <section className="card">
        <div className="card-h"><h3>Historique</h3></div>
        <ul className="hist">{rev.map((x, i) => { const p = rev[i + 1], dd = p ? x.kg - p.kg : null; return <li key={x.id}><span>{fdate(x.day, { weekday: 'short', day: 'numeric', month: 'short' })}</span><b className="num">{fmt(x.kg, 1)} kg</b><span className={'delta ' + (dd < 0 ? 'down' : dd > 0 ? 'up' : '')}>{dd === null ? '–' : (dd > 0 ? '+' : dd < 0 ? '−' : '') + fmt(Math.abs(dd), 1)}</span><button type="button" className="icon-btn sm" aria-label={'Supprimer la pesée du ' + fdate(x.day)} onClick={() => delWeight(c.id, x.id)}><Icon name="trash" size={16} /></button></li> })}</ul>
      </section>
      <section className="card"><div className="card-h"><h3>Photos avant / après</h3></div><Photos cid={c.id} edit /></section>
    </>
  )
}

// Même ingrédient écrit de deux façons (apostrophe droite ou typographique) : une seule ligne
const key = (l) => { const t = l.replace(/'/g, '’'); return t[0].toUpperCase() + t.slice(1) }

function Courses({ entries }) {
  const [q, setQ] = useState(''), [done, setDone] = useState({})
  const list = useMemo(() => { const m = {}; entries.forEach((x) => { if (x.rid) { RECIPES.find((r) => r.id === x.rid)?.i.forEach((t) => { if (t.startsWith('- ')) return; const g = ingredient(t, x.por), mm = g.q.match(/^([\d,]+)\s*(g|ml)$/), k = key(g.label); if (mm) m[k] = (m[k] || 0) + parseFloat(mm[1].replace(',', '.')); else m[k] = m[k] || 0 }) } else m[key(x.food)] = (m[key(x.food)] || 0) + x.grams }); return Object.entries(m).sort((a, b) => a[0].localeCompare(b[0], 'fr')) }, [entries])
  const n = list.filter(([f]) => done[f]).length
  return (
    <>
      <h1 className="pg-t">Mes courses</h1>
      <section className="card">
        <div className="card-h"><h3>Liste de la semaine</h3><span className="pill">{n} / {list.length}</span></div>
        <p className="mu small">Générée depuis ton programme des 7 jours.</p>
        {list.length === 0 ? <div className="empty"><Icon name="basket" size={22} /><p>Ton programme est vide.</p></div> :
          <ul className="shop">{list.map(([f, g]) => <li key={f}><label className={done[f] ? 'done' : ''}><input type="checkbox" checked={!!done[f]} onChange={() => setDone({ ...done, [f]: !done[f] })} /><span className="box"><Icon name="check" size={14} /></span><FoodImg n={photoOf(f) ? f : ingPhoto(f)} size={36} /><span className="grow">{f}</span><b>{g === 0 ? '' : g >= 1000 ? fmt(g / 1000, 1) + ' kg' : Math.round(g) + ' g'}</b></label></li>)}</ul>}
      </section>
      <section className="card">
        <div className="card-h"><h3>Valeurs nutritionnelles</h3><span className="mu small">pour 100 g</span></div>
        <label className="field search"><span className="sr">Rechercher un aliment</span><Icon name="search" size={18} /><input placeholder="Je cherche un aliment" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <table className="tbl"><thead><tr><th scope="col">Aliment</th><th scope="col"><abbr title="Protéines">P</abbr></th><th scope="col"><abbr title="Glucides">G</abbr></th><th scope="col"><abbr title="Lipides">L</abbr></th></tr></thead>
          <tbody>{FOODS.filter((x) => nz(x.n).includes(nz(q))).slice(0, 30).map((x) => <tr key={x.n}><td><span className="td-food"><FoodImg n={x.n} size={28} /><span>{x.n}</span></span></td><td>{x.p}</td><td>{x.c}</td><td>{x.l}</td></tr>)}</tbody></table>
      </section>
    </>
  )
}

function Scan({ c }) {
  const { addEntry } = useStore()
  const [code, setCode] = useState(''), [r, setR] = useState(null), [vid, setVid] = useState(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [add, setAdd] = useState({ meal: 'cs', g: '100' })
  async function look(x) {
    if (!x.trim()) return
    setBusy(true); setR(null); setMsg('')
    const j = await fetch(`https://world.openfoodfacts.org/api/v2/product/${x.trim()}.json`).then((res) => res.json()).catch(() => 'net'), n = j?.product?.nutriments
    setBusy(false)
    if (j === 'net') return setR('net')
    setR(j?.status === 1 && n ? { n: j.product.product_name || 'Produit', b: j.product.brands, p: +n.proteins_100g || 0, c: +n.carbohydrates_100g || 0, l: +n.fat_100g || 0, k: n['energy-kcal_100g'] } : 'none')
  }
  async function cam() {
    if (!('BarcodeDetector' in window)) return setMsg('Scan caméra non pris en charge par ce navigateur : saisis le code à la main.')
    try {
      const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }), v = document.getElementById('vid'), d = new window.BarcodeDetector()
      v.srcObject = st; setVid(st); await v.play()
      const t = setInterval(async () => { const b = await d.detect(v).catch(() => []); if (b.length) { clearInterval(t); st.getTracks().forEach((x) => x.stop()); setVid(null); setCode(b[0].rawValue); look(b[0].rawValue) } }, 400)
    } catch { setMsg('Caméra refusée ou indisponible.') }
  }
  return (
    <>
      <h1 className="pg-t">Scan</h1>
      <section className="card scan">
        <div className={'viewfinder' + (vid ? ' live' : '')}>
          <video id="vid" playsInline muted />
          {!vid && <><Icon name="barcode" size={44} /><p className="mu small">Vise le code-barres d’un produit</p></>}
          <span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />
        </div>
        <button type="button" className="btn block" onClick={cam}><Icon name="camera" size={18} />Scanner avec la caméra</button>
        {msg && <p className="mu small" role="status">{msg}</p>}
        <form className="w-form" onSubmit={(e) => { e.preventDefault(); look(code) }}>
          <label className="field grow"><span className="sr">Code-barres</span><input inputMode="numeric" placeholder="Ou saisis le code-barres" value={code} onChange={(e) => setCode(e.target.value)} /></label>
          <button className="btn sm" disabled={!code.trim() || busy}>Chercher</button>
        </form>
      </section>
      {busy && <section className="card"><Skel h={22} w="60%" /><Skel h={14} w="35%" style={{ marginTop: 10 }} /><div className="kv4" style={{ marginTop: 16 }}>{[0, 1, 2, 3].map((i) => <Skel key={i} h={48} />)}</div></section>}
      {r === 'none' && <section className="card"><p>Produit introuvable dans OpenFoodFacts.</p></section>}
      {r === 'net' && <section className="card"><p>Connexion impossible à OpenFoodFacts. Réessaie dans un instant.</p></section>}
      {r && typeof r === 'object' && (
        <section className="card">
          <div className="card-h"><div><h3>{r.n}</h3>{r.b && <p className="mu small">{r.b}</p>}</div><span className="mu small">pour 100 g</span></div>
          <dl className="kv4"><div><dt>Énergie</dt><dd>{r.k ? Math.round(r.k) : '–'} <small>kcal</small></dd></div><div><dt>Protéines</dt><dd>{fmt(r.p, 1)} <small>g</small></dd></div><div><dt>Glucides</dt><dd>{fmt(r.c, 1)} <small>g</small></dd></div><div><dt>Lipides</dt><dd>{fmt(r.l, 1)} <small>g</small></dd></div></dl>
          <div className="w-form">
            <label className="field grow"><span className="sr">Repas</span><select value={add.meal} onChange={(e) => setAdd({ ...add, meal: e.target.value })}>{MEALS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
            <label className="field grams"><span className="sr">Grammes</span><input type="number" value={add.g} onChange={(e) => setAdd({ ...add, g: e.target.value })} /><em>g</em></label>
          </div>
          <button type="button" className="btn block" disabled={!(+add.g > 0)} onClick={() => { addEntry(c.id, { weekday: TODAY, meal: add.meal, food: r.n, grams: +add.g, p: r.p, c: r.c, l: r.l }); setMsg(`C’est ajouté à « ${mealName(add.meal)} » aujourd’hui.`); setR(null); setCode('') }}><Icon name="plus" size={18} />Je l’ajoute à aujourd’hui</button>
        </section>
      )}
    </>
  )
}

/* Connexion de l'abonné, ou création du compte d'un élève ajouté par Myfit (lien #/client?code=XXXXXX) */
const inviteCode = () => (location.hash.match(/[?&]code=([A-Za-z0-9]+)/)?.[1] || '').toUpperCase()
function SignIn() {
  const { signIn, claimInvite } = useStore()
  const inv = inviteCode()
  const [forgot, setForgot] = useState(false)
  const [email, setEmail] = useState(''), [pwd, setPwd] = useState(''), [hint, setHint] = useState(''), [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (!email.trim()) return setHint('Entre ton adresse e-mail, par exemple prenom@gmail.com.')
    if (!email.includes('@')) return setHint('Il manque le @, par exemple prenom@gmail.com.')
    if (!pwd) return setHint(inv ? 'Choisis un mot de passe pour protéger ton compte.' : 'Entre ton mot de passe.')
    setBusy(true); setHint('')
    const r = inv ? await claimInvite(email, pwd, inv) : await signIn(email, pwd)
    setBusy(false)
    if (r.hint) return setHint(r.hint)
    if (inv) history.replaceState(null, '', '#/client')
  }
  if (forgot) return <Forgot email={email} onBack={() => setForgot(false)} />
  return (
    <form className="auth-in" onSubmit={submit} noValidate>
      <Logo small />
      <h2>{inv ? 'Myfit t’a ajouté à Nutri-Sport' : 'Je retrouve mon programme'}</h2>
      <p className="mu small">{inv ? <>Crée ton compte avec ton adresse e-mail et un mot de passe. Ton code : <b className="num">{inv}</b>.</> : 'Connecte-toi avec l’adresse e-mail et le mot de passe choisis à ton inscription.'}</p>
      <label className="fld"><span>Adresse e-mail</span><input type="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => { setEmail(e.target.value); setHint('') }} /></label>
      <label className="fld"><span>Mot de passe</span><input type="password" autoComplete={inv ? 'new-password' : 'current-password'} value={pwd} onChange={(e) => { setPwd(e.target.value); setHint('') }} /></label>
      <p className="hint-soft small" role="status" aria-live="polite">{hint && <><Icon name="arrow" size={14} />{hint}</>}</p>
      <button className="btn block" disabled={busy}>{inv ? 'Je crée mon compte' : 'Je me connecte'}</button>
      {!inv && <button type="button" className="link forgot" onClick={() => setForgot(true)}>J’ai oublié mon mot de passe</button>}
      {!inv && <a className="btn ghost block" href="#/commencer">Je crée mon programme</a>}
    </form>
  )
}

/* Formule choisie mais paiement Whop pas encore revenu */
function Unpaid({ c }) {
  const { signOut } = useStore()
  return (
    <div className="auth-in">
      <Logo small />
      <h2>Bonjour <span className="fn">{c.prenom}</span></h2>
      <p className="mu">Ton compte est créé. Il reste le paiement de ta formule {planById(c.plan)?.n} pour ouvrir ton programme.</p>
      <a className="btn block" href={WHOP[c.plan]}><Icon name="lock" size={18} />Je finalise mon paiement</a>
      <button type="button" className="btn ghost block" onClick={signOut}>Je me déconnecte</button>
    </div>
  )
}

function Loading() {
  return <div className="skel-wrap" aria-busy="true" aria-label="Chargement"><Skel h={14} w="40%" /><Skel h={34} w="60%" style={{ margin: '8px 0 18px' }} /><div className="card"><div className="quota-body"><Skel h={140} w={140} r={999} /><div className="grow">{[0, 1, 2].map((i) => <Skel key={i} h={30} style={{ marginBottom: 12 }} />)}</div></div></div><div className="card"><Skel h={20} w="45%" /><Skel h={60} style={{ marginTop: 14 }} /></div></div>
}

export default function ClientApp({ viewAs }) {
  const { clients, weights, entries, me, ready, role, user, signOut } = useStore()
  const coach = !!viewAs // Myfit consulte l'espace d'un élève depuis son espace admin
  const [tab, setTab] = useState(() => (location.hash.includes('recettes') ? 'rec' : 'menu'))
  const boot = useBoot(550)
  const c = clients.find((x) => x.id === (viewAs || me))
  if (!ready) return <div className="phone-page"><div className="phone"><div className="app"><main className="app-main" id="main"><Loading /></main></div></div></div>
  if (coach && role !== 'coach') return <CoachLogin />
  if (!c && coach) return <Shell><p>Cet élève n’existe plus.</p><a className="btn" href="#/coach">Je reviens à mes élèves</a></Shell>
  if (!c && user && !inviteCode()) return <Shell><Logo small /><p>Ce compte ({user.email}) n’a pas encore de programme. Il se crée en deux minutes avec le questionnaire.</p><a className="btn" href="#/commencer">Je crée mon programme</a><button type="button" className="btn ghost" onClick={signOut}>Je me déconnecte</button></Shell>
  if (!c) return <Shell><SignIn /></Shell>
  if (!coach && c.plan && WHOP[c.plan] && !c.gift && !c.paye_le) return <Shell><Unpaid c={c} /></Shell>
  const w = weights[c.id] || [], e = entries[c.id] || []
  const last = w.length ? +w[w.length - 1].kg : c.poids, cal = calc(c, last)
  const go = (t) => { setTab(t); document.querySelector('.app-main')?.scrollTo({ top: 0 }) }
  return (
    <div className="phone-page">
      {coach ? <aside className="phone-side">
        <a href={`#/coach/fiche/${c.id}`} className="link">Je reviens à la fiche de {c.prenom}</a>
        <h2>Espace de {c.prenom} {c.nom}</h2>
        <p className="mu">Tu vois l’app exactement comme {c.prenom} la voit : scan, programme, recettes, suivi, courses. Ce que tu changes ici est enregistré sur son compte. Dans l’onglet Myfit, tu lui réponds en tant que coach.</p>
      </aside> : <aside className="phone-side">
        <a href="#/" className="link">Je reviens à l’accueil</a>
        <h2>L’app Nutri-Sport</h2>
        <p className="mu">Connecté : <span className="fn fn-s">{c.prenom}</span> · formule {planById(c.plan || 'coaching')?.n}{c.gift ? ', offerte par Myfit' : ''}.</p>
      </aside>}
      <div className="phone">
        <div className="app">
          <header className="app-top">
            <a href="#/" aria-label="Accueil"><Logo small /></a>
            <span className="av" aria-label={`Connecté : ${c.prenom} ${c.nom}`}>{initials(c)}</span>
          </header>
          {coach && <div className="view-bar" role="status"><Icon name="eye" size={16} /><span>Vue Myfit · espace de <b>{c.prenom}</b></span><a href={`#/coach/fiche/${c.id}`} className="view-x" aria-label={`Je reviens à la fiche de ${c.prenom}`}><Icon name="x" size={16} /></a></div>}
          <main className="app-main" id="main">
            {boot ? <Loading /> : <div className="fade" key={tab}>
              {tab === 'menu' && <Menu c={c} cal={cal} last={last} entries={e} go={go} coach={coach} />}
              {tab === 'prog' && <Programme c={c} cal={cal} entries={e} go={go} />}
              {tab === 'rec' && <Recettes c={c} />}
              {tab === 'suivi' && <Suivi c={c} w={w} cal={cal} />}
              {tab === 'cour' && <Courses entries={e} />}
              {tab === 'msg' && <><h1 className="pg-t">Mon coach</h1><div className="card chat-card"><div className="coach-head"><img className="av-ph" src="/myfit.jpg" alt="" width="40" height="40" /><div><b>Myfit</b><small className="mu">Ton coach · formule Coaching</small></div></div><Chat cid={c.id} me={coach ? 'coach' : 'client'} other={coach ? c.prenom : 'Coach'} /></div></>}
              {tab === 'scan' && <Scan c={c} />}
            </div>}
          </main>
          <nav className="tabbar" aria-label="Navigation">
            {TABS.map(([k, i, n]) => <button type="button" key={k} className={tab === k ? 'on' : ''} aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}><Icon name={i} size={22} /><span>{n}</span></button>)}
          </nav>
        </div>
      </div>
    </div>
  )
}
