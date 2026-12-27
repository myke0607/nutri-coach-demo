import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { code } from './lib/nutrition'

// ---------- Supabase : comptes, élèves, programme, messages, photos, accès offerts ----------
// Réglages : VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY (clé publique sb_publishable_…), dans Vercel et dans .env.local
const URL_ = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
// Lien « mot de passe oublié » : lu avant que supabase-js ne nettoie l'adresse
const LINK = /[#&]type=recovery/.test(location.hash) ? 'wait' : /[#&]error_code=/.test(location.hash) ? 'expired' : null
export const sb = URL_ && KEY ? createClient(URL_, KEY) : null

export const TODAY = (new Date().getDay() + 6) % 7 // 0 = lundi, comme l'original
export const iso = (d) => d.toISOString().slice(0, 10)

const EMPTY = { clients: [], weights: {}, entries: {}, messages: {}, photos: {}, gifts: [] }
const group = (rows, f) => rows.reduce((o, r) => { (o[r.client_id] ||= []).push(f(r)); return o }, {})
const num = (v) => (v == null ? v : +v)

// Lignes de la base -> objets lus par les pages
const toClient = (c) => ({ ...c, poids: num(c.poids), activite: num(c.activite), cible: num(c.cible) })
const toWeight = (w) => ({ id: w.id, day: w.day, kg: +w.kg })
const toEntry = (e) => ({ id: e.id, weekday: e.weekday, meal: e.meal, food: e.food, grams: +e.grams, p: +e.p, c: +e.c, l: +e.l, ...(e.rid != null && { rid: e.rid, por: +e.por }) })
const toMsg = (m, urls = {}) => ({ id: m.id, sender: m.sender, ts: Date.parse(m.created_at), body: m.body, dur: num(m.dur), audio_path: m.audio_path, audio: m.audio_path ? urls[m.audio_path] : undefined })
const toGift = (g) => ({ code: g.code, label: g.label, plan: g.plan, used_by: g.used_by, created: g.created_at?.slice(0, 10) })

async function signed(bucket, paths) {
  if (!paths.length) return {}
  const { data } = await sb.storage.from(bucket).createSignedUrls(paths, 3600 * 12)
  return Object.fromEntries((data || []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]))
}

// Messages d'aide : ce qui manque et comment le corriger
export function helpText(error) {
  const c = error?.code || '', m = (error?.message || '').toLowerCase()
  if (!sb) return 'Le site n’est pas encore relié à sa base de données : ajoute VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY.'
  if (c === 'invalid_credentials' || m.includes('invalid login')) return 'Ce mot de passe ne correspond pas à cette adresse. Vérifie-le, puis réessaie.'
  if (c === 'user_already_exists' || m.includes('already registered')) return 'Cette adresse a déjà un compte : entre son mot de passe.'
  if (c === 'email_address_not_authorized') return 'L’envoi d’e-mails n’est pas encore ouvert. Écris à Myfit : il peut t’aider à retrouver ton accès.'
  if (c === 'same_password') return 'C’est déjà ton mot de passe actuel : choisis-en un autre.'
  if (c === 'session_not_found' || m.includes('session missing')) return 'Ce lien a expiré. Demande un nouveau lien depuis la page de connexion.'
  if (c === 'weak_password' || m.includes('password should be')) return 'Choisis un mot de passe d’au moins 6 caractères.'
  if (c === 'email_address_invalid' || m.includes('email address') && m.includes('invalid')) return 'Vérifie ton adresse e-mail, par exemple prenom@gmail.com.'
  if (c === 'over_request_rate_limit' || c === 'over_email_send_rate_limit' || m.includes('rate limit')) return 'Beaucoup de tentatives d’un coup : attends une minute, puis réessaie.'
  if (m.includes('gift_unavailable')) return 'Ce code d’accès offert a déjà servi. Demande un nouveau code à Myfit.'
  if (m.includes('invalid_code')) return 'Ce code ne correspond à aucune invitation. Vérifie-le dans le message de Myfit.'
  if (m.includes('already_client')) return 'Ce compte a déjà son espace : ouvre l’app avec lui.'
  if (m.includes('fetch') || m.includes('network')) return 'La connexion ne passe pas. Vérifie ton accès à Internet, puis réessaie.'
  return 'L’enregistrement n’est pas passé. Réessaie dans un instant.'
}

// ---------- Store partagé : l'app client et l'espace coach lisent le même état ----------
const Ctx = createContext(null)

export function StoreProvider({ children }) {
  const [s, set] = useState(EMPTY)
  const [auth, setAuth] = useState({ ready: !sb, user: null, role: null })
  const [recovery, setRecovery] = useState(LINK) // null, wait (lien en lecture), new (nouveau mot de passe) ou expired
  const uid = auth.user?.id

  // Chargement complet de ce que le compte connecté a le droit de voir (RLS)
  const load = useCallback(async (user) => {
    if (!user) { set(EMPTY); setAuth({ ready: true, user: null, role: null }); return }
    const [pr, cl, we, en, me, ph] = await Promise.all([
      sb.from('profiles').select('role').eq('id', user.id).maybeSingle(),
      sb.from('clients').select('*').order('created_at'),
      sb.from('weights').select('*').order('day'),
      sb.from('entries').select('*').order('id'),
      sb.from('messages').select('*').order('created_at'),
      sb.from('photos').select('*'),
    ])
    const role = pr.data?.role || 'client'
    const gi = role === 'coach' ? await sb.from('gifts').select('*').order('created_at', { ascending: false }) : { data: [] }
    const [au, pu] = await Promise.all([signed('voice', (me.data || []).filter((m) => m.audio_path).map((m) => m.audio_path)), signed('photos', (ph.data || []).map((p) => p.path))])
    set({
      clients: (cl.data || []).map(toClient),
      weights: group(we.data || [], toWeight),
      entries: group(en.data || [], toEntry),
      messages: group(me.data || [], (m) => toMsg(m, au)),
      photos: (ph.data || []).reduce((o, p) => { (o[p.client_id] ||= {})[p.kind] = pu[p.path]; return o }, {}),
      gifts: (gi.data || []).map(toGift),
    })
    setAuth({ ready: true, user, role })
  }, [])

  useEffect(() => {
    if (!sb) return
    let cur = null
    const { data } = sb.auth.onAuthStateChange((ev, session) => {
      const u = session?.user || null
      if (ev === 'TOKEN_REFRESHED' || (ev !== 'SIGNED_OUT' && u?.id === cur && ev !== 'INITIAL_SESSION')) return
      cur = u?.id || null
      setTimeout(() => load(u), 0) // hors du callback d'auth, comme le recommande supabase-js
    })
    return () => data.subscription.unsubscribe()
  }, [load])

  // Le formulaire de nouveau mot de passe ne s'ouvre que si Supabase a accepté le lien
  useEffect(() => {
    if (LINK !== 'wait') return
    if (!sb) { setRecovery('expired'); return }
    sb.auth.initialize().then(({ error }) => setRecovery(error ? 'expired' : 'new'))
  }, [])

  // Temps réel : messages, pesées, programme et accès offerts arrivent sans recharger la page
  const reloadT = useRef()
  useEffect(() => {
    if (!sb || !uid) return
    const reload = () => { clearTimeout(reloadT.current); reloadT.current = setTimeout(() => sb.auth.getUser().then(({ data }) => data.user && load(data.user)), 400) }
    const ch = sb.channel('ns-' + uid + '-' + Math.random().toString(36).slice(2))
    ;['messages', 'weights', 'entries', 'gifts', 'clients', 'photos'].forEach((t) => ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, reload))
    ch.subscribe()
    return () => { clearTimeout(reloadT.current); sb.removeChannel(ch) }
  }, [uid, load])

  const actions = useMemo(() => {
    const patch = (key, cid, fn) => set((st) => ({ ...st, [key]: { ...st[key], [cid]: fn(st[key][cid] || []) } }))
    const sortDays = (w) => w.sort((a, b) => a.day.localeCompare(b.day))
    // Connexion par e-mail et mot de passe. Renvoie { hint } si quelque chose manque.
    const signIn = async (email, password) => {
      if (!sb) return { hint: helpText() }
      const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password })
      return error ? { hint: helpText(error) } : {}
    }
    // Crée le compte, ou connecte celui qui existe déjà avec cette adresse et ce mot de passe
    const account = async (email, password) => {
      if (!sb) return { hint: helpText() }
      const { data, error } = await sb.auth.signUp({ email: email.trim(), password })
      if (error?.code === 'user_already_exists' || (data?.user && !data.user.identities?.length)) return signIn(email, password)
      if (error) return { hint: helpText(error) }
      if (!data.session) return signIn(email, password)
      return {}
    }
    return {
      signIn, account,
      // Mot de passe oublié : lien par e-mail, puis nouveau mot de passe
      askReset: async (email) => {
        if (!sb) return { hint: helpText() }
        const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + '/' })
        if (!error) return {}
        const h = helpText(error)
        return { hint: h.startsWith('L’enregistrement') ? 'L’e-mail n’est pas parti. Réessaie dans un instant.' : h }
      },
      newPassword: async (password) => {
        const { error } = await sb.auth.updateUser({ password })
        return error ? { hint: helpText(error) } : {}
      },
      endRecovery: () => setRecovery(null),
      signOut: async () => { await sb?.auth.signOut(); set(EMPTY); setAuth({ ready: true, user: null, role: null }) },
      updateClient: (cid, p) => { set((st) => ({ ...st, clients: st.clients.map((c) => (c.id === cid ? { ...c, ...p } : c)) })); sb.from('clients').update(p).eq('id', cid).then() },
      addWeight: async (cid, day, kg) => {
        const { data } = await sb.from('weights').upsert({ client_id: cid, day, kg }, { onConflict: 'client_id,day' }).select().single()
        if (data) patch('weights', cid, (w) => sortDays([...w.filter((x) => x.day !== day), toWeight(data)]))
      },
      delWeight: (cid, id) => { patch('weights', cid, (w) => w.filter((x) => x.id !== id)); sb.from('weights').delete().eq('id', id).then() },
      addEntry: async (cid, e) => {
        const { data } = await sb.from('entries').insert({ client_id: cid, ...e }).select().single()
        if (data) patch('entries', cid, (l) => (l.some((x) => x.id === data.id) ? l : [...l, toEntry(data)]))
      },
      delEntry: (cid, id) => { patch('entries', cid, (l) => l.filter((x) => x.id !== id)); sb.from('entries').delete().eq('id', id).then() },
      // Message texte { body }, ou vocal { blob, dur } enregistré dans le bucket privé voice
      send: async (cid, sender, m) => {
        let audio_path = null
        if (m.blob) {
          audio_path = `${cid}/${Date.now()}.${(m.blob.type.split('/')[1] || 'webm').split(';')[0]}`
          const up = await sb.storage.from('voice').upload(audio_path, m.blob, { contentType: m.blob.type })
          if (up.error) return { hint: helpText(up.error) }
        }
        const { data, error } = await sb.from('messages').insert({ client_id: cid, sender, body: m.body || null, audio_path, dur: m.dur || null }).select().single()
        if (error) return { hint: helpText(error) }
        const msg = toMsg(data, audio_path ? { [audio_path]: URL.createObjectURL(m.blob) } : {})
        patch('messages', cid, (l) => (l.some((x) => x.id === msg.id) ? l : [...l, msg]))
        return {}
      },
      // Photo avant / après (File), ou null pour la retirer : bucket privé photos
      setPhoto: async (cid, kind, file) => {
        const { data: old } = await sb.from('photos').select('path').eq('client_id', cid).eq('kind', kind).maybeSingle()
        if (file) {
          const path = `${cid}/${kind}-${Date.now()}.${(file.name.split('.').pop() || 'jpg').toLowerCase()}`
          const up = await sb.storage.from('photos').upload(path, file, { contentType: file.type })
          if (up.error) return
          await sb.from('photos').upsert({ client_id: cid, kind, path })
          set((st) => ({ ...st, photos: { ...st.photos, [cid]: { ...st.photos[cid], [kind]: URL.createObjectURL(file) } } }))
        } else {
          await sb.from('photos').delete().eq('client_id', cid).eq('kind', kind)
          set((st) => ({ ...st, photos: { ...st.photos, [cid]: { ...st.photos[cid], [kind]: null } } }))
        }
        if (old?.path) sb.storage.from('photos').remove([old.path]).then()
      },
      // Myfit ajoute un élève : fiche + code d'invitation à usage unique
      addClient: async (f) => {
        const poids = +f.poids || 70
        for (let k = 0; k < 3; k++) {
          const inv = code()
          const { data, error } = await sb.from('clients').insert({ prenom: f.prenom.trim(), nom: f.nom.trim(), sexe: f.sexe, age: +f.age || 30, taille: +f.taille || 170, poids, activite: +f.activite || 1.55, objectif: f.objectif, invite_code: inv }).select().single()
          if (error?.code === '23505') continue
          if (error) return { hint: helpText(error) }
          const { data: w } = await sb.from('weights').insert({ client_id: data.id, day: iso(new Date()), kg: poids }).select().single()
          set((st) => ({ ...st, clients: [...st.clients, toClient(data)], weights: { ...st.weights, [data.id]: w ? [toWeight(w)] : [] } }))
          return { id: data.id, code: inv }
        }
        return { hint: helpText() }
      },
      // Nouveau code : l'ancien compte perd l'accès, l'élève recrée son compte avec ce code
      newCode: async (cid) => {
        const inv = code()
        const { error } = await sb.from('clients').update({ invite_code: inv, user_id: null }).eq('id', cid)
        if (error) return null
        set((st) => ({ ...st, clients: st.clients.map((c) => (c.id === cid ? { ...c, invite_code: inv, user_id: null } : c)) }))
        return inv
      },
      addGift: async (label, plan) => {
        for (let k = 0; k < 3; k++) {
          const { data, error } = await sb.from('gifts').insert({ code: code(), label: label.trim(), plan }).select().single()
          if (error?.code === '23505') continue
          if (error) return { hint: helpText(error) }
          set((st) => ({ ...st, gifts: [toGift(data), ...st.gifts.filter((g) => g.code !== data.code)] }))
          return { code: data.code }
        }
        return { hint: helpText() }
      },
      removeGift: (c) => { set((st) => ({ ...st, gifts: st.gifts.filter((g) => g.code !== c) })); sb.from('gifts').delete().eq('code', c).then() },
      removeClient: (cid) => { set((st) => ({ ...st, clients: st.clients.filter((c) => c.id !== cid) })); sb.from('clients').delete().eq('id', cid).then() },
      // Questionnaire : un code d'accès offert est-il libre ? -> { plan, used } ou null
      giftStatus: async (c) => {
        if (!sb) return null
        const { data } = await sb.rpc('gift_status', { code: c })
        return data?.[0] || null
      },
      // Fin du questionnaire : crée le compte (e-mail + mot de passe), la fiche avec les réponses et la première journée
      subscribe: async (f, day, welcome) => {
        const a = await account(f.email, f.password)
        if (a.hint) return a
        const p = { prenom: f.prenom, sexe: f.sexe, age: f.age, taille: f.taille, poids: f.poids, activite: f.activite, objectif: f.objectif, tranche_age: f.tranche_age, cible: f.cible, freins: f.freins, temps: f.temps, repas: f.repas, exclus: f.exclus, essai: f.essai, plan: f.plan }
        const { data: id, error } = await sb.rpc('inscription', { p, day: day.map((e) => ({ weekday: TODAY, ...e })), welcome: welcome || null, gift_code: f.gift || null })
        if (error) return { hint: helpText(error) }
        const { data: u } = await sb.auth.getUser()
        await load(u.user)
        return { id }
      },
      // Retour de Whop (?paye=1) : la formule est marquée payée. À remplacer par un webhook Whop.
      markPaid: async () => {
        const { data: u } = await sb.auth.getUser()
        if (!u.user) return
        await sb.from('clients').update({ paye_le: new Date().toISOString() }).eq('user_id', u.user.id)
        await load(u.user)
      },
      // Élève ajouté par Myfit : crée son compte puis le lie à sa fiche avec le code d'invitation
      claimInvite: async (email, password, inv) => {
        const a = await account(email, password)
        if (a.hint) return a
        const { error } = await sb.rpc('claim_invite', { code: inv })
        if (error) return { hint: helpText(error) }
        const { data: u } = await sb.auth.getUser()
        await load(u.user)
        return {}
      },
    }
  }, [load])

  const me = (uid && s.clients.find((c) => c.user_id === uid)?.id) || null
  return <Ctx.Provider value={{ ...s, ...actions, me, recovery, ready: auth.ready, user: auth.user, role: auth.role }}>{children}</Ctx.Provider>
}
export const useStore = () => useContext(Ctx)
