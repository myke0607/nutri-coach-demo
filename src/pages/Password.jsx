import { useState } from 'react'
import { Icon } from '../icons'
import { useStore } from '../store'
import { Logo } from '../ui'

export const Shell = ({ children }) => <div className="phone-page"><div className="phone"><div className="app"><main className="app-main" id="main"><div className="empty">{children}</div></main></div></div></div>

const Hint = ({ children }) => <p className="hint-soft small" role="status" aria-live="polite">{children && <><Icon name="arrow" size={14} />{children}</>}</p>

/* Mot de passe oublié : envoie un lien par e-mail. Le message est le même que l'adresse ait un compte ou non. */
export function Forgot({ email: first = '', expired, onBack }) {
  const { askReset } = useStore()
  const [email, setEmail] = useState(first), [sent, setSent] = useState(false), [busy, setBusy] = useState(false)
  const [hint, setHint] = useState(expired ? 'Ce lien a expiré ou a déjà servi. Demande un nouveau lien ici.' : '')
  const submit = async (e) => {
    e.preventDefault()
    if (!email.trim()) return setHint('Entre ton adresse e-mail, par exemple prenom@gmail.com.')
    if (!email.includes('@')) return setHint('Il manque le @, par exemple prenom@gmail.com.')
    setBusy(true); setHint('')
    const r = await askReset(email)
    setBusy(false)
    if (r.hint) return setHint(r.hint)
    setSent(true)
  }
  if (sent) return (
    <div className="auth-in" role="status">
      <Logo small />
      <h2>Regarde ta boîte mail</h2>
      <p className="mu">Si un compte existe avec l’adresse {email.trim()}, un lien pour choisir un nouveau mot de passe vient de partir. Pense à regarder dans tes courriers indésirables.</p>
      <button type="button" className="btn block" onClick={onBack}>Je reviens à la connexion</button>
      <button type="button" className="btn ghost block" onClick={() => setSent(false)}>Je corrige mon adresse</button>
    </div>
  )
  return (
    <form className="auth-in" onSubmit={submit} noValidate>
      <Logo small />
      <h2>J’ai oublié mon mot de passe</h2>
      <p className="mu small">Entre l’adresse e-mail de ton compte. Tu reçois un lien pour choisir un nouveau mot de passe.</p>
      <label className="fld"><span>Adresse e-mail</span><input type="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => { setEmail(e.target.value); setHint('') }} /></label>
      <Hint>{hint}</Hint>
      <button className="btn block" disabled={busy}>Je reçois mon lien</button>
      <button type="button" className="btn ghost block" onClick={onBack}>Je reviens à la connexion</button>
    </form>
  )
}

/* Page ouverte par le lien reçu par e-mail : nouveau mot de passe, ou lien expiré */
export function Recovery() {
  const { recovery, endRecovery, newPassword, user, role, ready } = useStore()
  const [pwd, setPwd] = useState(''), [hint, setHint] = useState(''), [busy, setBusy] = useState(false)
  const leave = (to) => { history.replaceState(null, '', to); dispatchEvent(new HashChangeEvent('hashchange')); endRecovery() }
  if (recovery === 'expired') return <Shell><Forgot expired onBack={() => leave('#/client')} /></Shell>
  if (recovery === 'wait' || !ready || !user) return <Shell><Logo small /><p className="mu" role="status">J’ouvre ton lien…</p></Shell>
  const submit = async (e) => {
    e.preventDefault()
    if (!pwd) return setHint('Choisis ton nouveau mot de passe.')
    setBusy(true); setHint('')
    const r = await newPassword(pwd)
    setBusy(false)
    if (r.hint) return setHint(r.hint)
    leave(role === 'coach' ? '#/coach' : '#/client')
  }
  return (
    <Shell>
      <form className="auth-in" onSubmit={submit} noValidate>
        <Logo small />
        <h2>Je choisis mon nouveau mot de passe</h2>
        <p className="mu small">Pour le compte {user.email}. Au moins 6 caractères.</p>
        <input type="email" autoComplete="username" value={user.email} readOnly hidden />
        <label className="fld"><span>Nouveau mot de passe</span><input type="password" autoComplete="new-password" value={pwd} onChange={(e) => { setPwd(e.target.value); setHint('') }} /></label>
        <Hint>{hint}</Hint>
        <button className="btn block" disabled={busy}>J’enregistre et j’ouvre mon espace</button>
      </form>
    </Shell>
  )
}
