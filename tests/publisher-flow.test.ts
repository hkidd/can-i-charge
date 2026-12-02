import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { PGlite } from '@electric-sql/pglite'
import { NextRequest } from 'next/server'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { GET as checkout } from '@/app/api/checkout/route'
import { POST as webhook } from '@/app/api/webhooks/polar/route'
import { POST as account } from '@/app/api/publisher/route'
import { GET as widgetScore } from '@/app/api/widget-score/route'
import { GET as apiScore } from '@/app/api/ev-score/route'

const email = 'publisher@example.invalid'
const site = 'https://publisher.example'
// Supabase's browser client reads the expiry from the test email-link token.
const session = ['eyJhbGciOiJIUzI1NiJ9', Buffer.from(JSON.stringify({
    sub: '33982636-06fb-4a32-a4fd-fc35235fb94f', exp: Math.floor(Date.now() / 1000) + 3600,
    iat: Math.floor(Date.now() / 1000), role: 'authenticated'
})).toString('base64url'), 'dGVzdA'].join('.')
const db = new PGlite()
const mail = vi.hoisted(() => vi.fn().mockResolvedValue({ success: true }))
vi.mock('@/lib/email', () => ({ sendApiKeyEmail: mail }))
vi.mock('@polar-sh/nextjs', () => ({
    Checkout: () => (request: NextRequest) =>
        Response.redirect('https://checkout.example/?' + request.nextUrl.searchParams)
}))
const score = { score: 82, location: 'West Virginia', region: { match: 'requested_region' }, chargers: {} }
vi.mock('@/lib/cached-score', () => ({ cachedScore: async () => score }))
vi.mock('@/lib/load-score', () => ({ loadScore: async () => score }))
vi.mock('@/lib/error-handling', () => ({ logError: vi.fn() }))
vi.mock('@/lib/supabase-admin', () => ({
    getSupabaseAdmin: () => ({
        auth: { getUser: async (token: string) => ({ data: {
            user: token === session ? { email, email_confirmed_at: '2026-01-01' } : null
        } }) },
        rpc: (name: string, args: Record<string, unknown>) => ({
            async abortSignal() {
                const bindings = Object.keys(args).map((key, i) => key + ' => $' + (i + 1)).join(',')
                const result = await db.query<{ value: unknown }>(
                    `select public.${name}(${bindings}) as value`, Object.values(args))
                return { data: result.rows[0].value, error: null }
            }
        })
    })
}))

beforeAll(async () => {
    vi.stubEnv('POLAR_ACCESS_TOKEN', 'test-only')
    vi.stubEnv('NEXT_PUBLIC_URL', 'https://app.example')
    vi.stubEnv('POLAR_ENVIRONMENT', 'sandbox')
    vi.stubEnv('POLAR_PRODUCT_ID', 'test-plan')
    vi.stubEnv('POLAR_WEBHOOK_SECRET', 'test-webhook-secret')
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
        create table api_keys(api_key text primary key, email text, status text, polar_customer_id text,
            polar_subscription_id text, created_at timestamptz default now(), requests_today int, last_request_date date);`)
    for (const file of ['20261124222817_subscription_access.sql', '20261130195023_publisher_metering.sql']) {
        await db.exec(readFileSync(new URL('../supabase/migrations/' + file, import.meta.url), 'utf8'))
    }
    await db.exec('set role service_role')
})
afterAll(async () => { vi.unstubAllEnvs(); await db.close() })

function notifySubscription(active: boolean) {
    const timestamp = new Date()
    const seconds = Math.floor(timestamp.getTime() / 1000).toString()
    const id = active ? 'event-active' : 'event-revoked'
    const body = JSON.stringify({ type: active ? 'subscription.active' : 'subscription.revoked',
        timestamp: timestamp.toISOString(), data: { id: 'test-subscription', product_id: 'test-plan',
            customer_id: 'test-customer', customer: { email }, status: active ? 'active' : 'canceled' } })
    const signature = createHmac('sha256', 'test-webhook-secret').update([id, seconds, body].join('.')).digest('base64')
    return webhook(new NextRequest('https://app.example/api/webhooks/polar', { method: 'POST', body,
        headers: { 'webhook-id': id, 'webhook-timestamp': seconds, 'webhook-signature': 'v1,' + signature } }))
}

function manage(action = 'view', origins?: string[]) {
    return account(new Request('https://app.example/api/publisher', { method: 'POST',
        headers: { authorization: 'Bearer ' + session }, body: JSON.stringify({ action, origins }) }))
}
function lookup(key: string) {
    return apiScore(new NextRequest('https://app.example/api/ev-score?state=WV', {
        headers: { authorization: 'Bearer ' + key }
    }))
}

it('installs a free widget and keeps the embed working through upgrade and cancellation', async () => {
    expect((await (await manage()).json()).plan).toBe('free')
    const developer = await (await manage('rotate')).json()
    expect(developer.apiLimit).toBe(100)
    expect((await lookup(developer.key)).status).toBe(200)
    if (process.env.PUBLISHER_BROWSER_URL) {
        const { checkPublisherPage } = await import('./fixtures/publisher-browser')
        await checkPublisherPage(process.env.PUBLISHER_BROWSER_URL, email, session, site, account)
    } else {
        expect((await manage('sites', [site])).status).toBe(200)
    }
    const owner = await (await manage()).json()
    expect(owner.origins).toEqual([site])
    expect(owner.usage).toEqual({ api: 1 })
    const fetchWidget = vi.fn((url: string) => widgetScore(new NextRequest(url, { headers: { origin: site } })))
    const toggle = { onclick: () => {}, focus: () => {}, setAttribute: () => {} }
    const details = { hidden: true }
    const element = {
        dataset: { publisher: owner.widgetId, state: 'WV' }, innerHTML: '',
        querySelector: (selector: string) => selector === '[data-switch-view]' ? toggle :
            selector === '[data-explanation]' ? details : {}
    }
    const window = {} as { CanICharge: { initWidget(node: typeof element): Promise<void> } }
    runInNewContext(readFileSync(new URL('../public/widget.js', import.meta.url), 'utf8'), {
        window, URL, URLSearchParams, fetch: fetchWidget,
        document: { currentScript: { src: 'https://app.example/widget.js' }, readyState: 'loading', addEventListener() {} }
    })
    await window.CanICharge.initWidget(element)
    expect(element.innerHTML).toContain('West Virginia')
    toggle.onclick()
    expect(details.hidden).toBe(false)
    toggle.onclick()
    expect(fetchWidget).toHaveBeenCalledTimes(1)
    expect((await (await manage()).json()).usage).toEqual({ widget: 1, api: 1 })
    const start = await checkout(new NextRequest('https://app.example/api/checkout'))
    expect(start.headers.get('location')).toBe('https://checkout.example/?products=test-plan')
    expect((await notifySubscription(true)).status).toBe(200)
    expect((await notifySubscription(true)).status).toBe(200)
    expect(mail).toHaveBeenCalledTimes(1)
    const key = mail.mock.calls[0][0].apiKey
    expect(key).toMatch(/^cic_live_/)

    expect(await (await manage()).json()).toMatchObject({ widgetId: owner.widgetId, plan: 'pilot', installed: true })
    expect((await lookup(developer.key)).headers.get('X-RateLimit-Limit')).toBe('31000')
    expect((await lookup(key)).status).toBe(200)
    expect((await (await manage()).json()).usage).toEqual({ widget: 1, api: 3 })

    const replacement = await (await manage('rotate')).json()
    expect((await lookup(developer.key)).status).toBe(401)
    expect((await lookup(key)).status).toBe(401)
    expect((await lookup(replacement.key)).status).toBe(200)
    expect((await notifySubscription(false)).status).toBe(200)
    expect((await lookup(replacement.key)).status).toBe(401)
    expect((await fetchWidget(fetchWidget.mock.calls[0][0])).status).toBe(200)
    expect(await (await manage()).json()).toMatchObject({ plan: 'free', usage: { widget: 2 } })
}, 90_000)
