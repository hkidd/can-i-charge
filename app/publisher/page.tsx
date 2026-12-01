'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import Header from '@/components/Header'

interface Account {
    widgetId: string
    origins: string[]
    usage: { api?: number; widget?: number }
    apiLimit: number
    widgetLimit: number
    reset: string
    key?: string
}
const input = 'mt-2 block w-full rounded border border-stone-500 bg-brand-panel px-3 py-2'
const button = 'rounded border border-stone-500 px-4 py-2 disabled:opacity-50'

async function accountRequest(token: string, action: string, origins?: string[], signal?: AbortSignal): Promise<Account> {
    const response = await fetch('/api/publisher', { method: 'POST', signal,
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, origins }) })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error)
    return result
}

export default function PublisherPage() {
    const [email, setEmail] = useState('')
    const [token, setToken] = useState('')
    const [message, setMessage] = useState('')
    const [busy, setBusy] = useState(false)
    useEffect(() => {
        const { data } = supabase.auth.onAuthStateChange((_, session) => {
            setToken(session?.access_token ?? '')
        })
        return () => data.subscription.unsubscribe()
    }, [])

    return <div className="scrollable-page brand-page min-h-screen text-white">
        <Header currentPage="launch"/>
        <main className="mx-auto max-w-2xl space-y-6 px-5 pb-20 pt-32">
            <h1 className="text-4xl font-semibold">Publisher account</h1>
            {!token && <form className="space-y-3" onSubmit={async event => {
                event.preventDefault()
                setBusy(true)
                try {
                    const { error } = await supabase.auth.signInWithOtp({ email,
                        options: { emailRedirectTo: window.location.origin + '/publisher' } })
                    setMessage(error ? 'Could not send a sign-in link.' : 'Check your email for your sign-in link.')
                } catch { setMessage('Could not send a sign-in link.') } finally { setBusy(false) }
            }}>
                <label>Subscription email<input className={input} type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)}/></label>
                <button className={button} disabled={busy}>Email me a sign-in link</button>
            </form>}
            {token && <PublisherSettings key={token} token={token}/>}
            {token && <button className={button} onClick={() => void supabase.auth.signOut()}>Sign out</button>}
            <p role="status">{message}</p>
        </main>
    </div>
}

function PublisherSettings({ token }: { token: string }) {
    const [account, setAccount] = useState<Account>()
    const [sites, setSites] = useState('')
    const [message, setMessage] = useState('')
    const [busy, setBusy] = useState(false)

    useEffect(() => {
        const controller = new AbortController()
        accountRequest(token, 'view', undefined, controller.signal).then(result => {
            if (!controller.signal.aborted) {
                setAccount(result)
                setSites(result.origins.join('\n'))
            }
        }).catch(error => {
            if (!controller.signal.aborted) setMessage(error.message)
        })
        return () => controller.abort()
    }, [token])

    async function manage(action: string, origins?: string[]) {
        setBusy(true)
        setMessage('')
        try {
            const result = await accountRequest(token, action, origins)
            setAccount(result)
            setSites(result.origins.join('\n'))
            if (action === 'sites') setMessage('Registered sites saved.')
        } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Account service unavailable')
        } finally { setBusy(false) }
    }

    return <>
            {account && <>
                <section><h2 className="text-xl">Monthly usage</h2>
                    <p>API requests: {(account.usage.api ?? 0).toLocaleString()} / {account.apiLimit.toLocaleString()}</p>
                    <p>Widget loads: {(account.usage.widget ?? 0).toLocaleString()} / {account.widgetLimit.toLocaleString()}</p>
                    <p>Resets {account.reset} UTC.</p>
                </section>
                <form className="space-y-2" onSubmit={e => {
                    e.preventDefault()
                    void manage('sites', sites.split(/\s+/).filter(Boolean))
                }}>
                    <label>Registered sites · one HTTPS origin per line<textarea className={input} rows={3}
                        placeholder="https://example.com" value={sites} onChange={e => setSites(e.target.value)}/></label>
                    <button className={button} disabled={busy}>Save sites</button>
                </form>
                <section><h2 className="text-xl">Your widget</h2>
                    <pre className="overflow-x-auto py-3"><code>{`<div data-canicharge data-publisher="${account.widgetId}" data-state="CA"></div>
<script defer src="https://www.canicharge.com/widget.js"></script>`}</code></pre>
                    <a href="/api-widgets" className="underline">See location and size examples</a>
                </section>
                <section><button className={button} disabled={busy} onClick={() => {
                    if (window.confirm('Replace your API key? Applications using the old key will lose access immediately.')) void manage('rotate')
                }}>Replace API key</button>
                    {account.key && <label className="block">Save this new key on your server<input readOnly className={input} value={account.key}/></label>}
                </section>
                {process.env.NEXT_PUBLIC_POLAR_PORTAL_URL && <a className="block underline" href={process.env.NEXT_PUBLIC_POLAR_PORTAL_URL}>Manage billing with Polar</a>}
            </>}
        <p role="status">{message}</p>
    </>
}
