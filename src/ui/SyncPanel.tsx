import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import type { User } from '@supabase/supabase-js'
import { useStore } from '../store'
import {
  mergeSnapshots,
  readCloudSnapshot,
  syncClient,
  syncConfigured,
  writeCloudSnapshot,
  type FridaySnapshot,
  type SyncNote,
  type SyncTask,
} from '../lib/supabaseSync'

type Props = {
  active: boolean
  tasks: SyncTask[]
  setTasks: Dispatch<SetStateAction<SyncTask[]>>
  notes: SyncNote[]
  setNotes: Dispatch<SetStateAction<SyncNote[]>>
  lessonsDone: string[]
  setLessonsDone: Dispatch<SetStateAction<string[]>>
}

const ENABLED_KEY = 'friday-cloud-sync-enabled-v1'

export function SyncPanel({ active, tasks, setTasks, notes, setNotes, lessonsDone, setLessonsDone }: Props) {
  const turns = useStore((state) => state.turns)
  const [user, setUser] = useState<User | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [creatingAccount, setCreatingAccount] = useState(false)
  const [enabled, setEnabled] = useState(() => localStorage.getItem(ENABLED_KEY) === 'yes')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('Sign in on each device with the same Friday account.')
  const lastLocalJson = useRef('')
  const lastRemoteAt = useRef<string | null>(null)
  const running = useRef(false)
  const snapshot = useMemo<FridaySnapshot>(() => ({ version: 1, turns, tasks, notes, lessonsDone }), [turns, tasks, notes, lessonsDone])
  const snapshotJson = useMemo(() => JSON.stringify(snapshot), [snapshot])

  const apply = useCallback((next: FridaySnapshot) => {
    useStore.setState({ turns: next.turns })
    localStorage.setItem('jarvis-workspace-tasks', JSON.stringify(next.tasks))
    localStorage.setItem('jarvis-workspace-notes', JSON.stringify(next.notes))
    localStorage.setItem('jarvis-lessons-done', JSON.stringify(next.lessonsDone))
    setTasks(next.tasks)
    setNotes(next.notes)
    setLessonsDone(next.lessonsDone)
  }, [setLessonsDone, setNotes, setTasks])

  const synchronize = useCallback(async (forceMerge = false) => {
    if (!syncClient || !user || (!enabled && !forceMerge) || running.current || !navigator.onLine) return
    running.current = true
    try {
      const local = snapshot
      const localJson = JSON.stringify(local)
      const remote = await readCloudSnapshot(user.id)
      if (!remote) {
        const savedAt = await writeCloudSnapshot(user.id, local)
        lastRemoteAt.current = savedAt
        lastLocalJson.current = localJson
      } else if (forceMerge || lastRemoteAt.current === null) {
        const merged = mergeSnapshots(local, remote.snapshot)
        const savedAt = await writeCloudSnapshot(user.id, merged)
        apply(merged)
        lastRemoteAt.current = savedAt
        lastLocalJson.current = JSON.stringify(merged)
      } else {
        const localChanged = localJson !== lastLocalJson.current
        const remoteChanged = Date.parse(remote.updatedAt) > Date.parse(lastRemoteAt.current)
        if (remoteChanged && !localChanged) {
          apply(remote.snapshot)
          lastLocalJson.current = JSON.stringify(remote.snapshot)
          lastRemoteAt.current = remote.updatedAt
        } else if (localChanged && remoteChanged) {
          const merged = mergeSnapshots(local, remote.snapshot)
          const savedAt = await writeCloudSnapshot(user.id, merged)
          apply(merged)
          lastLocalJson.current = JSON.stringify(merged)
          lastRemoteAt.current = savedAt
        } else if (localChanged) {
          const savedAt = await writeCloudSnapshot(user.id, local)
          lastLocalJson.current = localJson
          lastRemoteAt.current = savedAt
        }
      }
      setStatus(`Synced just now · ${user.email ?? 'Friday account'}`)
    } catch (error) {
      setStatus(`Sync paused: ${error instanceof Error ? error.message : 'Could not reach Supabase.'}`)
    } finally {
      running.current = false
    }
  }, [apply, enabled, snapshot, user])

  useEffect(() => {
    if (!syncClient) return
    void syncClient.auth.getUser().then(({ data }) => setUser(data.user))
    const { data } = syncClient.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      lastRemoteAt.current = null
      lastLocalJson.current = ''
      if (!session?.user) setStatus('Signed out on this device.')
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!user || !enabled) return
    const timer = window.setTimeout(() => void synchronize(), 1800)
    return () => clearTimeout(timer)
  }, [enabled, snapshotJson, synchronize, user])

  const syncRef = useRef(synchronize)
  syncRef.current = synchronize
  useEffect(() => {
    if (!user || !enabled) return
    const timer = window.setInterval(() => void syncRef.current(), 8000)
    const onFocus = () => void syncRef.current()
    const onOnline = () => void syncRef.current()
    window.addEventListener('focus', onFocus)
    window.addEventListener('online', onOnline)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('online', onOnline)
    }
  }, [enabled, user?.id])

  const signIn = async (event: FormEvent) => {
    event.preventDefault()
    if (!syncClient) return
    setBusy(true)
    setStatus('Signing in…')
    const { error } = await syncClient.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) setStatus(error.message)
    else { setPassword(''); setStatus('Signed in. Enable sync to share this Friday data.') }
  }

  const signUp = async () => {
    if (!syncClient) return
    setBusy(true)
    setStatus('Creating your account…')
    const emailRedirectTo = `${window.location.origin}${import.meta.env.BASE_URL}`
    const { data, error } = await syncClient.auth.signUp({
      email: email.trim(), password, options: { emailRedirectTo },
    })
    setBusy(false)
    if (error) setStatus(error.message)
    else if (!data.session) setStatus('Check your email to confirm the account, then sign in here.')
    else setStatus('Account created. Enable sync when you are ready.')
  }

  const signInWithGoogle = async () => {
    if (!syncClient) return
    setBusy(true)
    setStatus('Opening Google sign-in…')
    const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL}`
    const { error } = await syncClient.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    })
    if (error) {
      setBusy(false)
      setStatus(error.message)
    }
  }

  const resetPassword = async () => {
    if (!syncClient || !email.trim()) {
      setStatus('Enter your email address first.')
      return
    }
    setBusy(true)
    setStatus('Sending password reset email…')
    const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL}`
    const { error } = await syncClient.auth.resetPasswordForEmail(email.trim(), { redirectTo })
    setBusy(false)
    setStatus(error ? error.message : 'Check your email for a password reset link.')
  }

  const signOut = async () => {
    if (!syncClient) return
    await syncClient.auth.signOut()
    setEnabled(false)
    localStorage.removeItem(ENABLED_KEY)
    lastRemoteAt.current = null
    lastLocalJson.current = ''
  }

  const enableSync = async () => {
    localStorage.setItem(ENABLED_KEY, 'yes')
    setEnabled(true)
    setBusy(true)
    await synchronize(true)
    setBusy(false)
  }

  return <section className="jw-sync" style={{ display: active ? 'block' : 'none' }}>
    <div className="sync-eyebrow"><span className="sync-live-dot" /> FRIDAY ACCOUNT <span className="sync-eyebrow-line" /></div>
    <h3 className="sync-heading">Your Friday,<br /><span>wherever you are.</span></h3>
    <p className="sync-intro">Sign in to carry your saved conversations, notes, and progress between devices.</p>
    {!syncConfigured ? <>
      <p className="jw-muted">Add your Supabase project URL and publishable key to `.env.local` and to the GitHub Actions repository variables to turn on sync.</p>
      <p className="jw-muted">The key used in the app must be the public publishable/anon key. Never put a service-role or secret key in Friday or GitHub Pages.</p>
    </> : !user ? <>
      <div className="sync-auth-card">
        <div className="sync-orbit" aria-hidden="true"><span /><i /><b /></div>
        <button className="sync-google-button" type="button" disabled={busy} onClick={() => void signInWithGoogle()}>
          <span className="sync-google-g" aria-hidden="true">G</span>
          <span>Continue with Google</span>
          {busy && <span className="sync-spinner" aria-hidden="true" />}
        </button>
        <div className="sync-divider"><span /> OR USE EMAIL <span /></div>
        <form className="sync-form" onSubmit={(event) => creatingAccount ? (event.preventDefault(), void signUp()) : void signIn(event)}>
          <label htmlFor="friday-email">Email address</label>
          <input id="friday-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
          <div className="sync-password-label"><label htmlFor="friday-password">Password</label>{!creatingAccount && <button type="button" onClick={() => void resetPassword()} disabled={busy}>Forgot password?</button>}</div>
          <input id="friday-password" type="password" autoComplete={creatingAccount ? 'new-password' : 'current-password'} required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" />
          <button className="sync-submit" type="submit" disabled={busy}>{busy ? <><span className="sync-spinner" /> {creatingAccount ? 'Creating account…' : 'Signing in…'}</> : creatingAccount ? 'Create your account' : 'Sign in'}<span aria-hidden="true">→</span></button>
        </form>
        <p className="sync-switch">{creatingAccount ? 'Already have an account?' : 'New to Friday?'} <button type="button" disabled={busy} onClick={() => { setCreatingAccount((value) => !value); setStatus('') }}>{creatingAccount ? 'Sign in' : 'Create an account'}</button></p>
        <div className="sync-security"><span aria-hidden="true">⌑</span> Your account data is isolated by Supabase row-level security.</div>
      </div>
    </> : <>
      <div className="sync-auth-card sync-account-card"><div className="sync-account-icon">✓</div><small>ACCOUNT CONNECTED</small><p className="sync-account-email">{user.email}</p><p className="jw-muted">Saved chats, tasks, notes, and lesson progress can sync between your devices.</p>
      {!enabled ? <button disabled={busy} onClick={() => void enableSync()}>Enable sync for this account</button> : <div className="jw-actions">
        <button disabled={busy} onClick={() => void synchronize(true)}>{busy ? 'Syncing…' : 'Sync now'}</button>
        <button onClick={() => { setEnabled(false); localStorage.removeItem(ENABLED_KEY); setStatus('Sync paused on this device.') }}>Pause on this device</button>
      </div>}
      <button className="jw-muted-button" onClick={() => void signOut()}>Sign out on this device</button></div>
    </>}
    <p className="sync-status" role="status" aria-live="polite">{status}</p>
    <p className="sync-privacy">Sync shares saved app data only. It never shares your live screen, microphone, camera, or Desktop files.</p>
  </section>
}
