import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from './icons'
import { FOODS } from './lib/foods'
import { nz, MEALS } from './lib/nutrition'
import { useStore } from './store'
import PHOTOS from './lib/photos.json'

// Photo réelle d'un aliment (décorative : le nom est toujours écrit à côté)
export const photoOf = (n) => PHOTOS[n]
export function FoodImg({ n, size = 40, className = '' }) {
  const p = PHOTOS[n]
  if (!p) return null
  return <img className={'fimg ' + className} src={`/food/${p.f}.webp`} alt="" loading="lazy" decoding="async" width={size} height={size} style={{ width: size, height: size }} />
}

export const tot = (e) => e.reduce((a, x) => ({ p: a.p + x.p * x.grams / 100, c: a.c + x.c * x.grams / 100, l: a.l + x.l * x.grams / 100 }), { p: 0, c: 0, l: 0 })
export const kcal = (t) => t.p * 4 + t.c * 4 + t.l * 9
export const fmt = (n, d = 0) => Number(n).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d })
export const fdate = (d, o = { day: 'numeric', month: 'short' }) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', o)
export const initials = (c) => (c.prenom[0] + (c.nom[0] || '')).toUpperCase()

const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function useCountUp(v, d = 550) {
  const [x, setX] = useState(reduced ? v : 0), from = useRef(reduced ? v : 0)
  useEffect(() => {
    if (reduced) { setX(v); return }
    const s = from.current, t0 = performance.now(); let r
    const tick = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / d)), val = s + (v - s) * (1 - Math.pow(1 - k, 3)); from.current = val; setX(val); if (k < 1) r = requestAnimationFrame(tick) }
    r = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(r)
  }, [v, d])
  return x
}
export function Num({ v, d = 0 }) { return <>{fmt(useCountUp(v), d)}</> }

// Anneau calories
export function Ring({ value, max, size = 168, stroke = 14, label = 'kcal', caption }) {
  const r = (size - stroke) / 2, C = 2 * Math.PI * r, pct = max ? value / max : 0, over = pct > 1.05
  const [ready, setReady] = useState(reduced)
  useEffect(() => { const t = requestAnimationFrame(() => setReady(true)); return () => cancelAnimationFrame(t) }, [])
  const off = C * (1 - Math.min(1, ready ? pct : 0))
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={`${Math.round(value)} kcal sur ${max} kcal`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={over ? 'var(--ink)' : 'var(--red)'} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={C} strokeDashoffset={off} transform={`rotate(-90 ${size / 2} ${size / 2})`} className="ring-arc" />
      </svg>
      <div className="ring-in">
        <b className="num" style={{ fontSize: size * 0.23 }}><Num v={value} /></b>
        <span>{caption ?? `/ ${fmt(max)} ${label}`}</span>
      </div>
    </div>
  )
}

export const MACROS = [['p', 'Protéines', 'var(--prot)'], ['c', 'Glucides', 'var(--gluc)'], ['l', 'Lipides', 'var(--lip)']]

export function MacroBars({ t, cal, compact }) {
  return (
    <div className={'macros' + (compact ? ' compact' : '')}>
      {MACROS.map(([k, n, col]) => {
        const pct = cal[k] ? (t[k] / cal[k]) * 100 : 0
        return (
          <div key={k} className="macro">
            <div className="macro-top"><span><i className="dot" style={{ background: col }} />{n}</span><b><Num v={t[k]} /> <small>/ {cal[k]} g</small></b></div>
            <div className="bar" role="progressbar" aria-label={n} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: Math.min(100, pct) + '%', background: col }} /></div>
          </div>
        )
      })}
    </div>
  )
}

export function quotaMsg(K, k, coach) {
  if (K === 0) return coach ? 'Aucun aliment au programme aujourd’hui.' : 'Ajoute tes aliments dans Programme pour remplir ton quota.'
  if (k - K > k * 0.05) return coach ? `Reste ${fmt(k - K)} kcal au programme du jour.` : `Il te reste ${fmt(k - K)} kcal pour aujourd’hui.`
  if (K - k > k * 0.05) return `Quota dépassé de ${fmt(K - k)} kcal.`
  return coach ? 'Programme du jour aligné sur l’objectif.' : 'Tu as atteint ton quota du jour, bien joué.'
}

export function Quota({ cal, e, title = 'Quota du jour', size = 150, msg = true, coach }) {
  const t = tot(e), K = kcal(t)
  return (
    <section className="card quota">
      <div className="card-h"><h3>{title}</h3><span className="pill">{Math.round((K / cal.k) * 100)} %</span></div>
      <div className="quota-body">
        <Ring value={K} max={cal.k} size={size} />
        <MacroBars t={t} cal={cal} />
      </div>
      {msg && <p className="mu small" role="status">{quotaMsg(K, cal.k, coach)}</p>}
    </section>
  )
}

// Courbe de poids
export function Chart({ w, height = 220 }) {
  const [act, setAct] = useState(null), [W, setW] = useState(640), box = useRef()
  useEffect(() => {
    if (!box.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))))
    ro.observe(box.current); return () => ro.disconnect()
  }, [w.length >= 2])
  if (w.length < 2) return <div className="empty"><Icon name="trend" size={22} /><p>Ajoute au moins 2 pesées pour voir la courbe.</p></div>
  const H = height, PL = 40, PR = 16, PT = 22, PB = 30
  const v = w.map((x) => +x.kg), mn = Math.floor(Math.min(...v) - 0.6), mx = Math.ceil(Math.max(...v) + 0.6)
  const t0 = new Date(w[0].day).getTime(), t1 = new Date(w[w.length - 1].day).getTime() || t0 + 1
  const X = (d) => PL + ((new Date(d).getTime() - t0) / Math.max(1, t1 - t0)) * (W - PL - PR)
  const Y = (kg) => PT + (1 - (kg - mn) / (mx - mn)) * (H - PT - PB)
  const pts = w.map((x) => [X(x.day), Y(+x.kg)])
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ')
  const area = line + ` L${pts[pts.length - 1][0]} ${H - PB} L${pts[0][0]} ${H - PB} Z`
  const ticks = [mn, (mn + mx) / 2, mx]
  const a = act ?? w.length - 1
  return (
    <div className="chart" ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Courbe de poids : de ${w[0].kg} kg à ${w[w.length - 1].kg} kg`} onMouseLeave={() => setAct(null)}>
        <defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--red)" stopOpacity=".12" /><stop offset="1" stopColor="var(--red)" stopOpacity="0" /></linearGradient></defs>
        {ticks.map((t) => <g key={t}><line x1={PL} x2={W - PR} y1={Y(t)} y2={Y(t)} className="grid" /><text x={PL - 8} y={Y(t) + 4} textAnchor="end" className="ax">{fmt(t, t % 1 ? 1 : 0)}</text></g>)}
        <path d={area} fill="url(#ga)" />
        <path d={line} fill="none" stroke="var(--red)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" className="draw" pathLength="1" />
        {(W < 420 ? [0, w.length - 1] : [0, Math.floor((w.length - 1) / 2), w.length - 1]).filter((x, i, arr) => arr.indexOf(x) === i).map((i) => <text key={i} x={pts[i][0]} y={H - 8} textAnchor={i === 0 ? 'start' : i === w.length - 1 ? 'end' : 'middle'} className="ax">{fdate(w[i].day)}</text>)}
        <line x1={pts[a][0]} x2={pts[a][0]} y1={PT - 6} y2={H - PB} className="cursor" />
        {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={i === a ? 5.5 : 3.5} className={'pt' + (i === a ? ' on' : '')} />)}
        {pts.map((p, i) => <rect key={'h' + i} x={p[0] - 20} y={0} width={40} height={H} fill="transparent" onMouseEnter={() => setAct(i)} />)}
      </svg>
      <div className="tip" style={{ left: `${(pts[a][0] / W) * 100}%`, top: pts[a][1] + (pts[a][1] < H / 2 ? 14 : -14), transform: `translate(${pts[a][0] / W > 0.8 ? -92 : pts[a][0] / W < 0.2 ? -8 : -50}%, ${pts[a][1] < H / 2 ? 0 : -100}%)` }} aria-hidden="true"><b>{fmt(w[a].kg, 1)} kg</b><span>{fdate(w[a].day, { weekday: 'short', day: 'numeric', month: 'short' })}</span></div>
    </div>
  )
}

export function Segmented({ value, onChange, options, label, size }) {
  return (
    <div className={'seg' + (size ? ' ' + size : '')} role="radiogroup" aria-label={label}>
      {options.map(([v, n]) => <button type="button" key={v} role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{n}</button>)}
    </div>
  )
}

// Sélection d'aliment avec quantité et aperçu kcal
export function FoodPick({ onAdd, onCancel }) {
  const [q, setQ] = useState(''), [f, setF] = useState(null), [g, setG] = useState('100')
  const r = useMemo(() => (q && !f ? FOODS.filter((x) => nz(x.n).includes(nz(q))).slice(0, 6) : []), [q, f])
  const inp = useRef()
  useEffect(() => { inp.current?.focus() }, [])
  const k = f && +g ? Math.round((f.p * 4 + f.c * 4 + f.l * 9) * +g / 100) : 0
  return (
    <div className="pick">
      <label className="field search"><span className="sr">Rechercher un aliment</span><Icon name="search" size={18} /><input ref={inp} placeholder="Je cherche un aliment" value={q} onChange={(e) => { setQ(e.target.value); setF(null) }} /></label>
      {r.length > 0 && <ul className="opts">{r.map((x) => <li key={x.n}><button type="button" onClick={() => { setF(x); setQ(x.n) }}><FoodImg n={x.n} size={36} /><span className="grow">{x.n}</span><small>P {x.p} · G {x.c} · L {x.l}</small></button></li>)}</ul>}
      {q && !f && r.length === 0 && <p className="mu small">Aucun aliment trouvé.</p>}
      {f && <div className="pick-row">
        <label className="field grams"><span className="sr">Quantité en grammes</span><input type="number" inputMode="numeric" min="1" value={g} onChange={(e) => setG(e.target.value)} /><em>g</em></label>
        {[50, 100, 150].map((x) => <button type="button" key={x} className={'chip' + (+g === x ? ' on' : '')} onClick={() => setG(String(x))}>{x}</button>)}
      </div>}
      <div className="pick-row end">
        {f && <span className="mu small">{k} kcal</span>}
        <button type="button" className="btn ghost sm" onClick={onCancel}>Annuler</button>
        <button type="button" className="btn sm" disabled={!f || !(+g > 0)} onClick={() => { onAdd(f, +g); setQ(''); setF(null); setG('100') }}><Icon name="plus" size={16} />J’ajoute</button>
      </div>
    </div>
  )
}

export const mealName = (k) => MEALS.find((m) => m[0] === k)?.[1]

// Message vocal : lecture locale
function VoiceMsg({ url, dur }) {
  const [on, setOn] = useState(false), a = useRef()
  useEffect(() => { a.current = new Audio(url); a.current.onended = () => setOn(false); return () => a.current.pause() }, [url])
  const bars = useMemo(() => Array.from({ length: 22 }, (_, i) => 4 + Math.abs(Math.sin(i * 1.7 + dur)) * 14), [dur])
  return (
    <div className="voice">
      <button type="button" className="vplay" aria-label={on ? 'Pause' : 'Écouter le vocal'} onClick={() => { if (on) { a.current.pause(); setOn(false) } else { a.current.play(); setOn(true) } }}><Icon name={on ? 'pause' : 'play'} size={16} /></button>
      <span className={'wave' + (on ? ' on' : '')}>{bars.map((h, i) => <i key={i} style={{ height: h }} />)}</span>
      <small>0:{String(Math.max(1, Math.round(dur))).padStart(2, '0')}</small>
    </div>
  )
}

const hhmm = (ts) => new Date(ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const dayLabel = (ts) => { const d = new Date(ts), n = new Date(); const diff = Math.round((new Date(n.toDateString()) - new Date(d.toDateString())) / 864e5); return diff === 0 ? 'Aujourd’hui' : diff === 1 ? 'Hier' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) }

export function Chat({ cid, me, other }) {
  const { messages, send } = useStore()
  const m = messages[cid] || []
  const [t, setT] = useState(''), [rec, setRec] = useState(null), [err, setErr] = useState(''), list = useRef()
  useEffect(() => { const l = list.current; if (l) l.scrollTop = l.scrollHeight }, [m.length, cid])
  const submit = (e) => { e.preventDefault(); if (t.trim()) { const body = t.trim(); setT(''); send(cid, me, { body }).then((x) => { if (x?.hint) { setErr(x.hint); setT(body) } }) } }
  async function mic() {
    setErr('')
    if (rec) return rec.r.stop()
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: true }), r = new MediaRecorder(st), ch = [], t0 = Date.now()
      r.ondataavailable = (e) => ch.push(e.data)
      r.onstop = () => { st.getTracks().forEach((x) => x.stop()); setRec(null); send(cid, me, { blob: new Blob(ch, { type: r.mimeType }), dur: (Date.now() - t0) / 1000 }).then((x) => x?.hint && setErr(x.hint)) }
      r.start(); setRec({ r, t0 })
    } catch { setErr('Micro indisponible : autorise-le dans ton navigateur.') }
  }
  let lastDay = ''
  return (
    <div className="chat">
      <div className="chat-list" aria-live="polite" ref={list}>
        {m.length === 0 && <div className="empty"><Icon name="voice" size={22} /><p>Pas encore de message. Lance la conversation.</p></div>}
        {m.map((x) => {
          const dl = dayLabel(x.ts), sep = dl !== lastDay; lastDay = dl
          return (
            <div key={x.id} className="msg-wrap">
              {sep && <div className="day-sep"><span>{dl}</span></div>}
              <div className={'msg' + (x.sender === me ? ' me' : '')}>
                {x.audio ? <VoiceMsg url={x.audio} dur={x.dur} /> : <p>{x.body}</p>}
                <time>{x.sender === me ? 'Toi' : other} · {hhmm(x.ts)}</time>
              </div>
            </div>
          )
        })}
      </div>
      {err && <p className="err small" role="alert">{err}</p>}
      <form className="chat-in" onSubmit={submit}>
        <label className="field grow"><span className="sr">Message</span><input value={t} placeholder={rec ? 'Enregistrement en cours…' : 'Écris un message…'} onChange={(e) => setT(e.target.value)} disabled={!!rec} /></label>
        <button type="button" className={'icon-btn' + (rec ? ' rec' : '')} onClick={mic} aria-label={rec ? 'Arrêter et envoyer le vocal' : 'Enregistrer un message vocal'}><Icon name={rec ? 'stop' : 'mic'} size={20} /></button>
        <button type="submit" className="icon-btn primary" aria-label="Envoyer" disabled={!t.trim()}><Icon name="send" size={20} /></button>
      </form>
    </div>
  )
}

export function Photos({ cid, edit }) {
  const { photos, setPhoto } = useStore()
  const ph = photos[cid] || {}
  return (
    <div className="photos">
      {[['avant', 'Avant'], ['apres', 'Après']].map(([k, n]) => (
        <figure key={k}>
          <div className="ph" style={ph[k] ? { backgroundImage: `url(${ph[k]})` } : undefined}>{!ph[k] && <><Icon name="image" size={26} /><span>Aucune photo</span></>}</div>
          <figcaption>{n}</figcaption>
          {edit && <div className="ph-act">
            <label className="btn ghost sm file"><Icon name="camera" size={16} />{ph[k] ? 'Je change' : 'J’ajoute'}<input type="file" accept="image/*" className="sr" onChange={(e) => e.target.files[0] && setPhoto(cid, k, e.target.files[0])} /></label>
            {ph[k] && <button type="button" className="icon-btn sm" aria-label={'Supprimer la photo ' + n.toLowerCase()} onClick={() => setPhoto(cid, k, null)}><Icon name="trash" size={16} /></button>}
          </div>}
        </figure>
      ))}
    </div>
  )
}

export function Logo({ small }) { return <span className={'logo' + (small ? ' sm' : '')}>NUTRI<b>SPORT</b></span> }

export function Skel({ h = 16, w = '100%', r = 10, style }) { return <span className="skel" style={{ height: h, width: w, borderRadius: r, ...style }} /> }

export function useBoot(ms = 500) { const [b, setB] = useState(true); useEffect(() => { const t = setTimeout(() => setB(false), ms); return () => clearTimeout(t) }, [ms]); return b }
