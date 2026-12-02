'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'

interface Result { name: string; status: string; detail: string; checked_at: string }
interface Dashboard {
    results: Result[]
    billing: string
    billingEnvironment: string
    sandboxReady: boolean
}
interface Frame { url: string; run: string }
const button = 'rounded border px-4 py-2 disabled:opacity-50'
export default function PublisherChecks() {
    const [email, setEmail] = useState('')
    const [token, setToken] = useState('')
    const [dashboard, setDashboard] = useState<Dashboard>()
    const [frame, setFrame] = useState<Frame>()
    const [busy, setBusy] = useState(false)
    const [message, setMessage] = useState('')
    const container = useRef<HTMLIFrameElement>(null)

    useEffect(() => {
        const { data } = supabase.auth.onAuthStateChange((_, session) => {
            setToken(session?.access_token ?? '')
            if (!session) { setDashboard(undefined); setFrame(undefined) }
        })
        return () => data.subscription.unsubscribe()
    }, [])
    const request = useCallback(async (action: string, extra = {}) => {
        const response = await fetch('/api/admin/publisher-checks', { method: 'POST',
            headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, ...extra }) })
        const body = await response.json()
        if (!response.ok) throw new Error(body.error ?? 'Check unavailable.')
        return body
    }, [token])
    useEffect(() => {
        let current = true
        if (token) request('view').then(data => { if (current) setDashboard(data) }).catch(e => {
            if (current) { setDashboard(undefined); setMessage(e.message) }
        })
        return () => { current = false }
    }, [token, request])
    useEffect(() => {
        if (!frame) return
        let done = false
        async function finish(passed: boolean) {
            if (done) return
            done = true
            try { setDashboard(await request('widget', { passed, run: frame?.run })) }
            catch { setMessage('Could not confirm the widget result.') }
            finally { setFrame(undefined) }
        }
        function onMessage(event: MessageEvent) {
            if (event.source === container.current?.contentWindow && event.origin === new URL(frame!.url).origin &&
                event.data?.type === 'publisher-widget' && event.data.run === frame!.run) void finish(event.data.passed === true)
        }
        window.addEventListener('message', onMessage)
        const timer = window.setTimeout(() => void finish(false), 60000)
        return () => { window.clearTimeout(timer); window.removeEventListener('message', onMessage) }
    }, [frame, request])
    async function act(action: string) {
        setBusy(true); setMessage('')
        try {
            if (action === 'sandbox') {
                const res = await fetch('/api/admin/polar-sandbox', { method: 'POST', headers: { Authorization: 'Bearer ' + token } })
                const body = await res.json()
                if (!res.ok) throw new Error(body.error)
                window.location.assign(body.url)
            } else {
                const data = await request(action)
                setDashboard(data)
                if (data.frame) setFrame({ url: data.frame, run: data.run })
            }
        } catch (e) { setMessage(e instanceof Error ? e.message : 'Check unavailable.') }
        finally { setBusy(false) }
    }
    return <main className="scrollable-page brand-page min-h-screen text-white"><div className="mx-auto max-w-3xl space-y-5 px-5 py-16">
        <h1 className="text-3xl font-semibold">Publisher checks</h1>
        {!token && <form className="space-y-3" onSubmit={async e => {
            e.preventDefault(); setBusy(true)
            try {
                const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + '/admin/publisher-checks' } })
                setMessage(error ? 'Could not send sign-in link.' : 'Check your inbox for the sign-in link.')
            } catch { setMessage('Could not send sign-in link.') } finally { setBusy(false) }
        }}><label className="block">Admin email<input type="email" required className="block rounded border bg-transparent p-2" value={email} onChange={e => setEmail(e.target.value)}/></label>
            <button className={button} disabled={busy}>Email sign-in link</button></form>}
        {token && <button className={button} onClick={() => void supabase.auth.signOut()}>Sign out</button>}
        {dashboard && token && <>
            <p>Run one scored API lookup and render two state widgets on the test publisher’s site.</p>
            <div className="flex flex-wrap gap-3">{[['run','Run API and widget checks'], ['email','Send test sign-in email'], ['view','Refresh results']].map(([action,label]) =>
                <button className={button} disabled={busy || !!frame} key={action} onClick={() => void act(action)}>{label}</button>)}</div>
            {frame && <iframe ref={container} title="Live publisher widget" src={frame.url} width="310" height="200" referrerPolicy="no-referrer"/>}
            <ul className="space-y-3">{dashboard.results.map(item =>
                <li className="border-b pb-3" key={item.name}><strong>{item.name} · {item.status}</strong><p>{item.detail}</p>
                <time dateTime={item.checked_at}>{new Date(item.checked_at).toLocaleString()}</time></li>)}</ul>
            <h2 className="text-xl">Billing</h2><p>{dashboard.billingEnvironment} · {dashboard.billing}</p>
            <button className={button} disabled={busy || !dashboard.sandboxReady} onClick={() => void act('sandbox')}>Open Polar sandbox checkout</button>
            {!dashboard.sandboxReady && <p>Sandbox checkout requires its own product, token and webhook secret.</p>}
        </>}
        <p role="status">{message}</p></div></main>
}
