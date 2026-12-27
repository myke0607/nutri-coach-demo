import { useEffect, useRef, useState } from 'react'
import { Icon } from '../icons'
import { calc, OBJ, ACT, nz } from '../lib/nutrition'
import { useStore, TODAY } from '../store'
import { PLANS, planById } from '../lib/plans'
import { Quota, Chart, Chat, Photos, Logo, Num, Segmented, fmt, fdate, initials, Skel, useBoot } from '../ui'
import { Forgot } from './Password'

const objName = (o) => OBJ.find((x) => x[0] === o)?.[1]
const EMPTY = { prenom: '', nom: '', poids: '', age: '', taille: '', sexe: 'F', activite: '1.55', objectif: 'deficit' }

/* Accès offert : Myfit crée un code, la personne s'inscrit avec sans rien payer */
function GiftDialog({ onClose }) {
  const { addGift } = useStore()
  const [label, setLabel] = useState(''), [plan, setPlan] = useState('coaching'), [res, setRes] = useState(null), [copied, setCopied] = useState(false), [err, setErr] = useState('')
  const ref = useRef()
  useEffect(() => { const d = ref.current; d.showModal(); const h = () => onClose(); d.addEventListener('close', h); return () => d.removeEventListener('close', h) }, [onClose])
  const link = res && `${location.origin}/#/commencer?code=${res}`
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1600) } catch { /* presse-papiers indisponible */ } }
  return (
    <dialog ref={ref} className="dialog" aria-labelledby="gift-t">
      {!res ? (
        <form onSubmit={async (e) => { e.preventDefault(); if (!label.trim()) return setErr('Indique pour qui est cet accès, par exemple « Mes parents ».'); const r = await addGift(label, plan); r.code ? setRes(r.code) : setErr(r.hint) }}>
          <div className="dlg-h"><h2 id="gift-t">J’offre un accès</h2><button type="button" className="icon-btn" aria-label="Fermer" onClick={() => ref.current.close()}><Icon name="x" /></button></div>
          <p className="mu small">La personne répond au questionnaire, entre ce code à la fin et s’inscrit sans payer.</p>
          <label className="fld"><span>Pour qui ?</span><input value={label} onChange={(e) => { setLabel(e.target.value); setErr('') }} placeholder="Mes parents, un ami, un élève…" autoFocus /></label>
          <div className="fld"><span>Formule offerte</span><Segmented label="Formule offerte" value={plan} onChange={setPlan} options={PLANS.map((p) => [p.id, p.n])} /></div>
          {err && <p className="hint-soft small" role="status"><Icon name="arrow" size={14} />{err}</p>}
          <div className="dlg-f"><button type="button" className="btn ghost" onClick={() => ref.current.close()}>Annuler</button><button className="btn"><Icon name="key" size={18} />Je crée le code</button></div>
        </form>
      ) : (
        <div className="dlg-ok">
          <span className="ok-ic"><Icon name="check" size={26} /></span>
          <h2 id="gift-t">Accès offert créé</h2>
          <p className="mu">{label.trim()} · formule {planById(plan).n}, gratuite. Envoie ce code ou ce lien : il sert pour une inscription.</p>
          <div className="code-big" aria-label={'Code : ' + res.split('').join(' ')}>{res.split('').map((c, i) => <b key={i} className="num">{c}</b>)}</div>
          <div className="link-box"><Icon name="link" size={16} /><span>{link}</span><button type="button" className="btn ghost sm" onClick={copy}><Icon name={copied ? 'check' : 'copy'} size={16} />{copied ? 'Copié' : 'Copier'}</button></div>
          <button type="button" className="btn block" onClick={() => ref.current.close()}>C’est envoyé</button>
        </div>
      )}
    </dialog>
  )
}

function Gifts({ onNew, onOpen }) {
  const { gifts, clients, removeGift } = useStore()
  const open = gifts.filter((g) => !g.used_by).length
  return (
    <section className="gifts" aria-label="Accès offerts">
      <div className="side-h"><span>Accès offerts</span><small className="mu">{open} en attente</small></div>
      <ul className="g-list">{gifts.map((g) => {
        const u = g.used_by && clients.find((c) => c.id === g.used_by)
        return (
          <li key={g.code} className="g-row">
            <span className="grow"><b>{g.label}</b><small className="mu">{planById(g.plan).n} · <span className="num">{g.code}</span></small></span>
            {u ? <button type="button" className="pill ok sm" onClick={() => onOpen(u.id)}>Inscrit : {u.prenom}</button> : <><span className="pill sm">En attente</span><button type="button" className="icon-btn sm" aria-label={`Je supprime l’accès offert « ${g.label} »`} onClick={() => removeGift(g.code)}><Icon name="trash" size={16} /></button></>}
          </li>
        )
      })}</ul>
      <button type="button" className="btn ghost block sm" onClick={onNew}><Icon name="key" size={16} />J’offre un accès gratuit</button>
    </section>
  )
}

function AddClient({ onClose, onDone }) {
  const { addClient } = useStore()
  const [f, setF] = useState(EMPTY), [err, setErr] = useState(''), [res, setRes] = useState(null), [copied, setCopied] = useState(false)
  const ref = useRef()
  useEffect(() => { const d = ref.current; d.showModal(); const h = () => onClose(); d.addEventListener('close', h); return () => d.removeEventListener('close', h) }, [onClose])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => { e.preventDefault(); if (!f.prenom.trim()) return setErr('Indique au moins le prénom.'); const r = await addClient(f); if (r.hint) return setErr(r.hint); setRes(r); onDone(r.id) }
  const link = res && `${location.origin}/#/client?code=${res.code}`
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1600) } catch { /* presse-papiers indisponible */ } }
  return (
    <dialog ref={ref} className="dialog" aria-labelledby="dlg-t">
      {!res ? (
        <form onSubmit={submit}>
          <div className="dlg-h"><h2 id="dlg-t">Ajouter un client</h2><button type="button" className="icon-btn" aria-label="Fermer" onClick={() => ref.current.close()}><Icon name="x" /></button></div>
          <div className="form2">
            <label className="fld"><span>Prénom</span><input value={f.prenom} onChange={set('prenom')} autoFocus required /></label>
            <label className="fld"><span>Nom</span><input value={f.nom} onChange={set('nom')} /></label>
            <label className="fld"><span>Poids (kg)</span><input type="number" step="0.1" value={f.poids} onChange={set('poids')} placeholder="70" /></label>
            <label className="fld"><span>Âge</span><input type="number" value={f.age} onChange={set('age')} placeholder="30" /></label>
            <label className="fld"><span>Taille (cm)</span><input type="number" value={f.taille} onChange={set('taille')} placeholder="170" /></label>
            <label className="fld"><span>Sexe</span><select value={f.sexe} onChange={set('sexe')}><option value="F">Femme</option><option value="H">Homme</option></select></label>
          </div>
          <label className="fld"><span>Activité</span><select value={f.activite} onChange={set('activite')}>{ACT.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
          <div className="fld"><span>Objectif</span><Segmented label="Objectif" value={f.objectif} onChange={(v) => setF({ ...f, objectif: v })} options={OBJ} /></div>
          {err && <p className="hint-soft small" role="status"><Icon name="arrow" size={14} />{err}</p>}
          <div className="dlg-f"><button type="button" className="btn ghost" onClick={() => ref.current.close()}>Annuler</button><button className="btn"><Icon name="userPlus" size={18} />Créer et générer le code</button></div>
        </form>
      ) : (
        <div className="dlg-ok">
          <span className="ok-ic"><Icon name="check" size={26} /></span>
          <h2 id="dlg-t">{f.prenom} est ajouté{f.sexe === 'F' ? 'e' : ''}</h2>
          <p className="mu">Envoie ce code ou ce lien. Il sert une seule fois, à la création du compte.</p>
          <div className="code-big" aria-label={'Code : ' + res.code.split('').join(' ')}>{res.code.split('').map((c, i) => <b key={i} className="num">{c}</b>)}</div>
          <div className="link-box"><Icon name="link" size={16} /><span>{link}</span><button type="button" className="btn ghost sm" onClick={copy}><Icon name={copied ? 'check' : 'copy'} size={16} />{copied ? 'Copié' : 'Copier'}</button></div>
          <button type="button" className="btn block" onClick={() => ref.current.close()}>J’ouvre sa fiche</button>
        </div>
      )}
    </dialog>
  )
}

function Row({ c, on, onClick, w, msgs }) {
  const last = w.length ? w[w.length - 1].kg : c.poids, d = w.length > 1 ? last - w[0].kg : 0
  const lm = msgs[msgs.length - 1], unread = lm && lm.sender === 'client'
  return (
    <li>
      <button type="button" className={'c-row' + (on ? ' on' : '')} aria-current={on ? 'true' : undefined} onClick={onClick}>
        <span className="av">{initials(c)}</span>
        <span className="c-row-t"><b>{c.prenom} {c.nom}</b><small>{c.invite_code ? 'Code en attente' : objName(c.objectif) + ' · ' + fmt(last, 1) + ' kg'}</small></span>
        <span className="c-row-r">{c.invite_code ? <span className="pill sm">Invité</span> : <small className={'delta ' + (d < 0 ? 'down' : d > 0 ? 'up' : '')}>{(d > 0 ? '+' : d < 0 ? '−' : '') + fmt(Math.abs(d), 1)}</small>}{unread && <i className="unread">Nouveau</i>}</span>
      </button>
    </li>
  )
}

function Fiche({ c }) {
  const { weights, entries, newCode, removeClient, messages } = useStore()
  const [conf, setConf] = useState(false), [flash, setFlash] = useState('')
  useEffect(() => { setConf(false); setFlash('') }, [c.id])
  const w = weights[c.id] || [], e = entries[c.id] || []
  const last = w.length ? +w[w.length - 1].kg : c.poids, d = w.length > 1 ? last - w[0].kg : 0, cal = calc(c, last)
  const today = e.filter((x) => x.weekday === TODAY)
  const K = today.reduce((a, x) => a + (x.p * 4 + x.c * 4 + x.l * 9) * x.grams / 100, 0)
  const weekly = w.length > 1 ? d / Math.max(1, (new Date(w[w.length - 1].day) - new Date(w[0].day)) / (7 * 864e5)) : 0
  return (
    <div className="fiche fade" key={c.id}>
      <header className="f-head">
        <span className="av lg">{initials(c)}</span>
        <div className="grow">
          <h1>{c.prenom} {c.nom}</h1>
          <p className="mu small">{c.sexe === 'F' ? 'Femme' : 'Homme'} · {c.age} ans · {c.taille} cm · {ACT.find((a) => a[0] === c.activite)?.[1]} · suivi{c.sexe === 'F' ? 'e' : ''} depuis le {fdate(c.depuis, { day: 'numeric', month: 'long' })}</p>
        </div>
        <span className={'pill ' + (c.invite_code ? '' : 'ok')}>{c.invite_code ? 'Compte non créé' : 'Compte actif'}</span>
        {c.gift && <span className="pill gift">Accès offert</span>}
        <a className="btn" href={`#/coach/eleve/${c.id}`}><Icon name="eye" size={18} />Je vois son espace</a>
      </header>

      {c.invite_code && <div className="banner"><Icon name="key" size={18} /><span>Code d’invitation : <b className="num code-inline">{c.invite_code}</b> · lien <span className="mono">{location.origin}/#/client?code={c.invite_code}</span></span></div>}

      <div className="kpis">
        <div className="kpi"><small><Icon name="scale" size={16} />Poids actuel</small><b className="num"><Num v={last} d={1} /> <span>kg</span></b></div>
        <div className="kpi"><small><Icon name="trend" size={16} />Depuis le début</small><b className={'num ' + (d < 0 ? 'down' : d > 0 ? 'up' : '')}>{d > 0 ? '+' : d < 0 ? '−' : ''}<Num v={Math.abs(d)} d={1} /> <span>kg</span></b><em className="mu">{w.length > 1 ? `${weekly > 0 ? '+' : weekly < 0 ? '−' : ''}${fmt(Math.abs(weekly), 2)} kg / semaine` : 'Une seule pesée'}</em></div>
        <div className="kpi"><small><Icon name="target" size={16} />Objectif · {objName(c.objectif)}</small><b className="num"><Num v={cal.k} /> <span>kcal</span></b><em className="mu">P {cal.p} · G {cal.c} · L {cal.l} g</em></div>
        <div className="kpi"><small><Icon name="flame" size={16} />Quota du jour</small><b className="num"><Num v={cal.k ? (K / cal.k) * 100 : 0} /> <span>%</span></b><em className="mu">{fmt(K)} kcal prévues</em></div>
      </div>

      <div className="f-grid">
        <section className="card span2">
          <div className="card-h"><h3>Courbe de poids</h3><span className="mu small">{w.length} pesée{w.length > 1 ? 's' : ''}</span></div>
          <Chart w={w} height={300} />
        </section>
        <Quota cal={cal} e={today} title="Quota d’aujourd’hui" size={132} coach />
        <section className="card conv">
          <div className="card-h"><h3>Conversation</h3><span className="mu small">{(messages[c.id] || []).length} messages</span></div>
          <Chat cid={c.id} me="coach" other={c.prenom} />
        </section>
        <section className="card"><div className="card-h"><h3>Photos avant / après</h3></div><Photos cid={c.id} /></section>
        <section className="card">
          <div className="card-h"><h3>Accès et compte</h3></div>
          <p className="mu small">Un nouveau code déconnecte l’ancien accès. Ton client crée son compte avec le nouveau code.</p>
          {flash && <p className="flash" role="status"><Icon name="check" size={16} />{flash}</p>}
          <div className="acts">
            <button type="button" className="btn ghost" onClick={async () => { const k = await newCode(c.id); if (k) setFlash('Nouveau code : ' + k) }}><Icon name="refresh" size={18} />Nouveau code d’accès</button>
            <button type="button" className={'btn ' + (conf ? 'danger' : 'ghost')} onClick={() => (conf ? removeClient(c.id) : setConf(true))}><Icon name="trash" size={18} />{conf ? `Confirmer la suppression` : 'Supprimer le client'}</button>
            {conf && <button type="button" className="link small" onClick={() => setConf(false)}>Annuler</button>}
          </div>
        </section>
      </div>
    </div>
  )
}

function Loading() {
  return <div className="fiche" aria-busy="true" aria-label="Chargement"><div className="f-head"><Skel h={56} w={56} r={999} /><div className="grow"><Skel h={30} w="40%" /><Skel h={14} w="60%" style={{ marginTop: 10 }} /></div></div><div className="kpis">{[0, 1, 2, 3].map((i) => <div key={i} className="kpi"><Skel h={14} w="60%" /><Skel h={34} w="70%" style={{ marginTop: 12 }} /></div>)}</div><div className="f-grid"><div className="card span2"><Skel h={230} /></div><div className="card"><Skel h={230} /></div></div></div>
}

/* Connexion de Myfit : e-mail et mot de passe d'un compte qui a le rôle coach */
export function CoachLogin() {
  const { signIn, signOut, user, ready } = useStore()
  const [forgot, setForgot] = useState(false)
  const [email, setEmail] = useState(''), [pwd, setPwd] = useState(''), [hint, setHint] = useState(''), [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    if (!email.trim()) return setHint('Entre ton adresse e-mail, par exemple prenom@gmail.com.')
    if (!pwd) return setHint('Entre ton mot de passe.')
    setBusy(true); setHint('')
    const r = await signIn(email, pwd)
    setBusy(false); if (r.hint) setHint(r.hint)
  }
  if (forgot && !user) return <main className="auth-page" id="main"><div className="auth card"><Forgot email={email} onBack={() => setForgot(false)} /></div></main>
  return (
    <main className="auth-page" id="main">
      <div className="auth card">
        <a href="#/" aria-label="Accueil"><Logo small /></a>
        <h1>Espace de Myfit</h1>
        {!ready ? <><Skel h={44} /><Skel h={44} /></> : user ? <>
          <p className="mu">Ce compte ({user.email}) n’a pas le rôle coach. Connecte-toi avec le compte de Myfit.</p>
          <button type="button" className="btn ghost block" onClick={signOut}><Icon name="back" size={18} />Je me déconnecte</button>
        </> : <form onSubmit={submit} noValidate>
          <p className="mu small">Tes élèves, leurs fiches, vos messages et tes accès offerts.</p>
          <label className="fld"><span>Adresse e-mail</span><input type="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => { setEmail(e.target.value); setHint('') }} autoFocus /></label>
          <label className="fld"><span>Mot de passe</span><input type="password" autoComplete="current-password" value={pwd} onChange={(e) => { setPwd(e.target.value); setHint('') }} /></label>
          <p className="hint-soft small" role="status" aria-live="polite">{hint && <><Icon name="arrow" size={14} />{hint}</>}</p>
          <button className="btn block" disabled={busy}><Icon name="key" size={18} />J’ouvre mon espace</button>
          <button type="button" className="link forgot" onClick={() => setForgot(true)}>J’ai oublié mon mot de passe</button>
        </form>}
      </div>
    </main>
  )
}

export default function CoachDash() {
  const { role, ready } = useStore()
  return ready && role === 'coach' ? <Dash /> : <CoachLogin />
}

function Dash() {
  const { clients, weights, messages, signOut } = useStore()
  const [sel, setSel] = useState(() => location.hash.match(/^#\/coach\/fiche\/(.+)$/)?.[1] || 'c1'), [q, setQ] = useState(''), [add, setAdd] = useState(false), [gift, setGift] = useState(false)
  const boot = useBoot(600)
  useEffect(() => { const h = () => { const m = location.hash.match(/^#\/coach\/fiche\/(.+)$/); if (m) setSel(m[1]) }; addEventListener('hashchange', h); return () => removeEventListener('hashchange', h) }, [])
  const c = clients.find((x) => x.id === sel) || clients[0]
  const list = clients.filter((x) => nz(x.prenom + ' ' + x.nom).includes(nz(q)))
  const active = clients.filter((x) => !x.invite_code).length
  return (
    <div className="coach">
      <aside className="side">
        <div className="side-top"><a href="#/" aria-label="Accueil"><Logo small /></a><button type="button" className="btn ghost sm" onClick={signOut}>Je me déconnecte</button></div>
        <button type="button" className="btn block" onClick={() => setAdd(true)}><Icon name="userPlus" size={18} />J’ajoute un client</button>
        <div className="side-h"><span>Mes clients</span><small className="mu">{active} actifs · {clients.length - active} invité{clients.length - active > 1 ? 's' : ''}</small></div>
        <label className="field search sm"><span className="sr">Rechercher un client</span><Icon name="search" size={16} /><input placeholder="Je cherche un client" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <ul className="c-list">
          {boot ? [0, 1, 2, 3, 4].map((i) => <li key={i} className="c-row"><Skel h={40} w={40} r={999} /><span className="grow"><Skel h={14} w="70%" /><Skel h={11} w="45%" style={{ marginTop: 6 }} /></span></li>) :
            list.map((x) => <Row key={x.id} c={x} on={c && x.id === c.id} onClick={() => setSel(x.id)} w={weights[x.id] || []} msgs={messages[x.id] || []} />)}
          {!boot && list.length === 0 && <li className="mu small pad">Aucun client trouvé.</li>}
        </ul>
        <Gifts onNew={() => setGift(true)} onOpen={setSel} />
        <div className="side-foot">
          <a href="#/" className="side-link"><Icon name="grid" size={18} />Accueil</a>
        </div>
      </aside>
      <main className="coach-main" id="main">
        {boot ? <Loading /> : c ? <Fiche c={c} /> : <div className="empty big"><Icon name="users" size={28} /><p>Aucun client pour l’instant.</p><button type="button" className="btn" onClick={() => setAdd(true)}><Icon name="userPlus" size={18} />Ajouter ton premier client</button></div>}
      </main>
      {add && <AddClient onClose={() => setAdd(false)} onDone={(id) => setSel(id)} />}
      {gift && <GiftDialog onClose={() => setGift(false)} />}
    </div>
  )
}
