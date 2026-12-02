'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import FormSelect from '@/components/FormSelect'
import Header from '@/components/Header'

import WidgetPreview from '@/components/WidgetPreview'
import { embedCode, setupUrl, siteOrigin, widgetAttributes, widgetLocation } from '@/lib/widget-setup'

interface Account {
    plan: string
    hasKey: boolean
    installed: boolean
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

async function accountRequest(token: string, action: string, origins?: string[], signal?: AbortSignal, origin?: string): Promise<Account> {
    const response = await fetch('/api/publisher', { method: 'POST', signal,
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, origins, origin }) })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error)
    return result
}

export default function PublisherSetup({ query, checkoutEnabled }: { query: string; checkoutEnabled: boolean }) {
    const params = new URLSearchParams(query)
    const location = widgetLocation(params)
    if (!location.size) location.set('state', 'CA')
    const [compact, setCompact] = useState(params.get('size') === 'compact')
    const apiMode = params.get('use') === 'api'
    const [theme, setTheme] = useState(params.get('theme') === 'light' ? 'light' : 'dark')
    const [site, setSite] = useState(params.get('site') ?? '')
    const [email, setEmail] = useState('')
    const [token, setToken] = useState('')
    const [message, setMessage] = useState('')
    const [busy, setBusy] = useState(false)
    useEffect(() => {
        const { data } = supabase.auth.onAuthStateChange((_, session) => {
            setToken(session?.access_token ?? '')
            if (session?.user.email) setEmail(session.user.email)
        })
        return () => data.subscription.unsubscribe()
    }, [])

    return <div className="scrollable-page brand-page min-h-screen text-white">
        <Header currentPage="launch"/>
        <main className="mx-auto max-w-2xl space-y-6 px-5 pb-20 pt-32">
            <h1 className="text-4xl font-semibold">{apiMode ? 'Get an EV readiness API key' : 'Add a charging score to your site'}</h1>
            {!apiMode && <>
            <WidgetPreview key={location.toString() + compact + theme} attributes={{ ...widgetAttributes(location, compact), 'data-theme': theme, 'data-preview': 'true' }}/>
            <label className="block">Widget size<FormSelect className={input} value={compact ? 'compact' : 'standard'} onChange={e => setCompact(e.target.value === 'compact')}>
                <option value="standard">Expanded</option><option value="compact">Compact</option></FormSelect></label>
            <label className="block">Appearance<FormSelect className={input} value={theme} onChange={e => setTheme(e.target.value)}><option value="dark">Dark</option><option value="light">Light</option></FormSelect></label>
            <label className="block">Your website<input className={input} placeholder="example.com" autoComplete="url" value={site} onChange={e => setSite(e.target.value)}/></label></>}
            {!token && <form className="space-y-3" onSubmit={async event => {
                event.preventDefault()
                setBusy(true)
                try {
                    const origin = site.trim() ? siteOrigin(site) : ''
                    const { error } = await supabase.auth.signInWithOtp({ email,
                        options: { emailRedirectTo: window.location.origin + (apiMode ? '/publisher?use=api' : setupUrl(location, compact, origin) + (theme === 'light' ? '&theme=light' : '')) } })
                    setMessage(error ? 'Could not send a sign-in link.' : 'Check your email for your sign-in link.')
                } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not send a sign-in link.') } finally { setBusy(false) }
            }}>
                <p>{apiMode ? 'Sign in by email for 100 free scored lookups each month. No card required.' : 'Your first 500 widget loads each month are free. Sign in by email to get your embed code.'}</p>
                <label>Email address<input className={input} type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)}/></label>
                <button className={button} disabled={busy}>Email me a sign-in link</button>
            </form>}
            {token && <PublisherSettings key={token} token={token} apiMode={apiMode} theme={theme} site={site} location={location} compact={compact} checkoutEnabled={checkoutEnabled} email={email}/>}
            {token && <a className="block underline" href="/docs">Read the API guide</a>}
            {token && <button className={button} onClick={() => void supabase.auth.signOut()}>Sign out</button>}
            <p role="status">{message}</p>
        </main>
    </div>
}

function PublisherSettings({ apiMode, theme, token, site, location, compact, checkoutEnabled, email }: {
    apiMode: boolean; theme: string; token: string; site: string; location: URLSearchParams; compact: boolean; checkoutEnabled: boolean; email: string
}) {
    const [registeredSite, setRegisteredSite] = useState('')
    const [account, setAccount] = useState<Account>()
    const [sites, setSites] = useState('')
    const [message, setMessage] = useState('')
    const [busy, setBusy] = useState(false)

    const [listingTemplate, setListingTemplate] = useState(false)
    const code = (owner: Account) => {
        const listing = new URLSearchParams({ lat: '{{ listing.latitude }}', lng: '{{ listing.longitude }}' })
        return embedCode(owner.widgetId, listingTemplate ? listing : location, compact, theme)
    }
    async function install() {
        setBusy(true)
        try {
            const origin = siteOrigin(site)
            const owner = await accountRequest(token, 'register', undefined, undefined, origin)
            setAccount(owner)
            setSites(owner.origins.join('\n'))
            setRegisteredSite(site)
            try {
                await navigator.clipboard.writeText(code(owner))
                setMessage('Copied. Paste the code into an HTML block on your website.')
            } catch { setMessage('Select and copy the code below, then paste it into an HTML block on your website.') }
        } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not register your website.') }
        finally { setBusy(false) }
    }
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
                {!apiMode && <><label className="block">Use this widget for<FormSelect className={input} value={listingTemplate ? 'listings' : 'place'}
                    onChange={event => setListingTemplate(event.target.value === 'listings')}>
                    <option value="place">This area</option><option value="listings">Every property listing</option>
                </FormSelect></label>
                {listingTemplate && <p>Use the same publisher ID on every listing. Connect the latitude and longitude fields to your listing template and load the script once per page.</p>}
                <button type="button" className={button} disabled={busy || !site.trim()} onClick={install}>Copy embed code</button>
                {registeredSite && registeredSite === site && <pre className="overflow-x-auto py-3"><code>{code(account)}</code></pre>}</>}
                <section><h2 className="text-xl">Monthly usage</h2>
                    <p>Scored API lookups: {(account.usage.api ?? 0).toLocaleString()} / {account.apiLimit.toLocaleString()}</p>
                    <p>Widget loads: {(account.usage.widget ?? 0).toLocaleString()} / {account.widgetLimit.toLocaleString()}</p>
                    <p>Resets {account.reset} UTC.</p>
                    {account.origins.length > 0 && <p>{account.installed ? 'Your widget has received a score request.' : 'Waiting for the first score request from your website.'}</p>}
                </section>
                {!apiMode && <details><summary>Manage registered websites</summary><form className="space-y-2" onSubmit={e => {
                    e.preventDefault()
                    void manage('sites', sites.split(/\s+/).filter(Boolean))
                }}>
                    <label>Registered sites · one HTTPS origin per line<textarea className={input} rows={3}
                        placeholder="https://example.com" value={sites} onChange={e => setSites(e.target.value)}/></label>
                    <button className={button} disabled={busy}>Save sites</button>
                </form></details>}
                {account.plan === 'free' && checkoutEnabled && <p>Need more lookups? The API plan includes 31,000 scored lookups and 10,000 widget loads per month. <a className="underline" href={'/api/checkout?customerEmail=' + encodeURIComponent(email)}>Upgrade with Polar</a> using {email}. Your embed code stays the same.</p>}
                <section><button className={button} disabled={busy} onClick={() => {
                    if (!account.hasKey || window.confirm('Replace your API key? Applications using the old key will lose access immediately.')) void manage('rotate')
                }}>{account.hasKey ? 'Replace API key' : 'Create API key'}</button>
                    {account.key && <label className="block">Save this new key on your server<input readOnly className={input} value={account.key}/></label>}
                </section>
                {account.plan !== 'free' && process.env.NEXT_PUBLIC_POLAR_PORTAL_URL && <a className="block underline" href={process.env.NEXT_PUBLIC_POLAR_PORTAL_URL}>Manage billing with Polar</a>}
            </>}
        <p role="status">{message}</p>
    </>
}
