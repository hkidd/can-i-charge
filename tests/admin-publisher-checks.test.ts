import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { createHash, createHmac, randomUUID } from 'node:crypto'
import { NextRequest } from 'next/server'
vi.mock('@polar-sh/nextjs', () => ({ Checkout: vi.fn() }))
vi.mock('server-only', () => ({}))
const db = vi.hoisted(() => ({ auth: { getUser: vi.fn() }, rpc: vi.fn(), from: vi.fn() }))
vi.mock('@/lib/supabase-admin', () => ({ getSupabaseAdmin: () => db }))
import { checkConfig, checkUser, checkKey, frameTicket, runApiCheck } from '@/lib/publisher-checks'
import { POST as dashboard } from '@/app/api/admin/publisher-checks/route'
import { GET as frame } from '@/app/api/publisher-check-frame/route'
import { POST as confirm } from '@/app/api/publisher/check-in/route'
import { POST as sandboxEvent } from '@/app/api/webhooks/publisher-check-sandbox/route'
import { POST as sandbox } from '@/app/api/admin/polar-sandbox/route'
const id = '61b702b0-a6be-4ef1-a238-2fe4ce1ba053'
const req = () => new Request('https://app.example/api/admin/publisher-checks', {method:'POST', headers:{authorization:'Bearer test'}, body: JSON.stringify({action:'run'})})
beforeEach(() => {
    vi.resetAllMocks()
    for (const [key,value] of Object.entries({
        PUBLISHER_CHECK_ADMIN_EMAIL:'admin@example.com', PUBLISHER_CHECK_EMAIL:'fixture@example.com',
        PUBLISHER_CHECK_WIDGET_ORIGIN:'https://widget.example', NEXT_PUBLIC_URL:'https://app.example', SUPABASE_SERVICE_ROLE_KEY:'fixture-only'
    })) vi.stubEnv(key,value)
})
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })
it('isolates both verified identities and ignores user-supplied admin metadata', async () => {
    db.auth.getUser.mockResolvedValue({data:{user:{ email:'fixture@example.com', email_confirmed_at:'today', user_metadata:{role:'admin'} }}})
    expect(await checkUser(req(),'publisher')).toBeTruthy()
    expect((await dashboard(req())).status).toBe(403)
    expect((await sandbox(req())).status).toBe(403)
    expect(db.rpc).not.toHaveBeenCalled()
    db.auth.getUser.mockResolvedValue({data:{user:{email:'admin@example.com'}}})
    expect(await checkUser(req(),'admin')).toBeNull()
    vi.stubEnv('PUBLISHER_CHECK_EMAIL','admin@example.com')
    expect(checkConfig).toThrow()
})
it('only serves the external fixture on the intended origin with a current ticket', async () => {
    const expires = Date.now()+60000
    const params = new URLSearchParams({id,run:id,expires:String(expires),ticket:frameTicket(id,expires)})
    const url = 'https://widget.example/api/publisher-check-frame?' + params
    const res = await frame(new NextRequest(url))
    expect(res.status).toBe(200)
    expect(res.headers.get('content-security-policy')).toContain('frame-ancestors https://app.example')
    const html = await res.text()
    expect(html).toContain('https://app.example/widget.js')
    expect(html).not.toContain(checkKey())
    expect((await frame(new NextRequest(url.replace('widget.example','app.example')))).status).toBe(403)
    params.set('expires',String(Date.now()-1))
    expect((await frame(new NextRequest('https://widget.example/?'+params))).status).toBe(403)
})
it('requires one rated lookup and no second lookup when displaying the saved score', async () => {
    const snapshot = (api:number) => ({data:{widgetId:id,usage:{api}}})
    db.rpc.mockResolvedValueOnce(snapshot(1)).mockResolvedValueOnce(snapshot(2)).mockResolvedValueOnce(snapshot(2))
    const fetch = vi.fn().mockResolvedValue(Response.json({score:70,location:'California',region:{type:'state'},coordinates:{lat:37,lng:-120},
        station_data_updated_at:new Date().toISOString(),refresh_after:new Date(Date.now()+86400000).toISOString()}))
    vi.stubGlobal('fetch',fetch)
    expect(await runApiCheck()).toContain('70/100')
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer '+checkKey())
})

it.runIf(process.env.PUBLISHER_BROWSER_URL)('renders both scores through the real widget on a second browser origin', async () => {
    const { chromium } = await import('playwright')
    const { readFileSync } = await import('node:fs')
    const browser = await chromium.launch()
    try {
        const page = await browser.newPage()
        const expires = Date.now() + 60000
        const params = new URLSearchParams({id,run:id,expires:String(expires),ticket:frameTicket(id,expires)})
        const frameUrl = 'https://widget.example/api/publisher-check-frame?' + params
        const origins: string[] = []
        await page.route('https://widget.example/**', async route => {
            const response = await frame(new NextRequest(route.request().url()))
            return route.fulfill({status: response.status, headers: Object.fromEntries(response.headers), body: await response.text()})
        })
        await page.route('https://app.example/**', async route => {
            const url = new URL(route.request().url())
            if (url.pathname === '/widget.js') return route.fulfill({contentType:'application/javascript',
                body:readFileSync(new URL('../public/widget.js',import.meta.url),'utf8')})
            if (url.pathname === '/api/widget-score') {
                origins.push(route.request().headers().origin)
                return route.fulfill({ headers: {'Access-Control-Allow-Origin':'*'}, json:{
                    score:70, location:url.searchParams.get('state') === 'CA' ? 'California' : 'Texas', chargers:{}
                } })
            }
            return route.fulfill({contentType:'text/html',body:`<script>addEventListener('message',e=>{
                if(e.origin==='https://widget.example' && e.data.run==='${id}') document.title=String(e.data.passed)
            })</script><iframe src="${frameUrl}"></iframe>`})
        })
        await page.goto('https://app.example/')
        await page.waitForFunction(() => document.title === 'true' || document.title === 'false')
        const rendered = await page.frameLocator('iframe').locator('#card').innerText()
        expect(await page.title(), rendered + ' Requests: ' + origins.join(',')).toBe('true')
        expect(origins).toEqual(['https://widget.example','https://widget.example'])
    } finally { await browser.close() }
})

it('requires an outstanding emailed challenge before connecting the test account', async () => {
    const nonce = randomUUID()
    db.auth.getUser.mockResolvedValue({data:{user:{email:'fixture@example.com',email_confirmed_at:'today'}}})
    const result = { update:vi.fn().mockReturnThis(), eq:vi.fn().mockReturnThis(), gt:vi.fn().mockReturnThis(),
        select:vi.fn().mockReturnThis(), maybeSingle:vi.fn().mockResolvedValueOnce({data:null}).mockResolvedValueOnce({data:{name:'Email challenge'}}),
        upsert:vi.fn().mockResolvedValue({error:null}) }
    db.from.mockReturnValue(result)
    db.rpc.mockResolvedValue({data:{widgetId:id}})
    const open = () => new Request('https://app.example/api/publisher/check-in',{method:'POST',headers:{authorization:'Bearer test'},body:JSON.stringify({check:nonce})})
    expect((await confirm(open())).status).toBe(409)
    expect(db.rpc).not.toHaveBeenCalled()
    expect((await confirm(open())).status).toBe(200)
    expect(result.eq).toHaveBeenCalledWith('detail',createHash('sha256').update(nonce).digest('hex'))
    expect(db.rpc).toHaveBeenCalledWith('manage_publisher',expect.objectContaining({p_email:'fixture@example.com',p_add_origin:'https://widget.example'}))
})

it('accepts only signed matching sandbox events and never changes subscription access', async () => {
    vi.stubEnv('CHECK_POLAR_SANDBOX_WEBHOOK_SECRET','test-secret')
    vi.stubEnv('CHECK_POLAR_SANDBOX_PRODUCT','test-product')
    const upsert = vi.fn().mockResolvedValue({error:null})
    db.from.mockReturnValue({upsert})
    function event(email:string, valid=true) {
        const timestamp = new Date()
        const seconds = Math.floor(timestamp.getTime()/1000).toString()
        const body = JSON.stringify({type:'subscription.active',timestamp:timestamp.toISOString(),data:{id:'sub',product_id:'test-product',
            customer_id:'customer',customer:{email},status:'active'}})
        const signature = createHmac('sha256','test-secret').update(['test-event',seconds,body].join('.')).digest('base64')
        return new Request('https://app.example/api/webhooks/publisher-check-sandbox',{method:'POST',body,headers:{
            'webhook-id':'test-event','webhook-timestamp':seconds,'webhook-signature':valid?'v1,'+signature:'invalid'}})
    }
    expect((await sandboxEvent(event('fixture@example.com',false))).status).toBe(401)
    expect((await sandboxEvent(event('another@example.com'))).status).toBe(204)
    expect(upsert).not.toHaveBeenCalled()
    expect((await sandboxEvent(event('fixture@example.com'))).status).toBe(204)
    expect(upsert).toHaveBeenCalledOnce()
    expect(db.rpc).not.toHaveBeenCalled()
})
