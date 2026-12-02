import { chromium, type Browser } from 'playwright'
import { readFileSync } from 'node:fs'
import { expect } from 'vitest'

/** Drives the real publisher page and Supabase browser client. Only the hosted
 * auth endpoints and email delivery are simulated; account actions use our route. */
export async function checkPublisherPage(base: string, email: string, token: string, site: string,
    account: (request: Request) => Promise<Response>) {
    const browser = await chromium.launch()
    try {
        const page = await browser.newPage({ serviceWorkers: 'block' })
        page.setDefaultTimeout(15000)
        let signInLink: string | undefined
        const user = { id: '33982636-06fb-4a32-a4fd-fc35235fb94f', email, aud: 'authenticated',
            role: 'authenticated', email_confirmed_at: new Date().toISOString(), app_metadata: {}, user_metadata: {} }

        await page.route('**/*', async route => {
            const req = route.request()
            const url = new URL(req.url())
            if (url.origin === 'https://publisher-fixture.supabase.co' && url.pathname === '/auth/v1/otp') {
                expect(req.postDataJSON().email).toBe(email)
                const redirect = url.searchParams.get('redirect_to')
                expect(redirect).toBe(base + '/publisher?state=WV&size=compact&site=' + encodeURIComponent(site))
                const fragment = new URLSearchParams({ access_token: token, refresh_token: 'fixture-refresh',
                    expires_in: '3600', token_type: 'bearer', type: 'magiclink' })
                signInLink = redirect + '#' + fragment
                return route.fulfill({ json: {} })
            }
            if (url.origin === 'https://publisher-fixture.supabase.co' && url.pathname === '/auth/v1/user') {
                return route.fulfill({ json: user })
            }
            if (url.origin !== base) return route.abort()
            if (url.pathname === '/api/widget-preview') return route.fulfill({ json: { score: 82, location: 'West Virginia', chargers: {} } })
            if (url.pathname === '/api/health') return route.fulfill({ json: { status: 'healthy' } })
            if (url.pathname === '/api/publisher') {
                const response = await account(new Request(url, {
                    method: req.method(), headers: req.headers(), body: req.postData()
                }))
                return route.fulfill({ status: response.status, contentType: 'application/json', body: await response.text() })
            }
            return route.continue()
        })
        await page.goto(base + '/publisher?state=WV')
        await page.getByLabel('Widget size').selectOption('compact')
        await page.getByLabel('Your website').fill(site)
        await page.getByLabel('Email address').fill(email)
        await page.getByRole('button', { name: 'Email me a sign-in link' }).click()
        await page.getByText('Check your email for your sign-in link.').waitFor()
        if (!signInLink) throw new Error('The test inbox did not receive a sign-in link')
        await page.goto('about:blank')
        await page.goto(signInLink)
        await page.getByRole('button', { name: 'Copy embed code' }).click()
        const snippet = await page.locator('pre code').innerText()
        expect(snippet).toMatch(/data-publisher="[0-9a-f-]{36}"/)
        expect(snippet).toContain('data-state="WV"')
        expect(snippet).toContain('data-size="compact"')
        await page.getByLabel('Use this widget for').selectOption('listings')
        expect(await page.locator('pre code').innerText()).toContain('data-lat="{{ listing.latitude }}"')
        await page.goto(base + '/publisher?use=api')
        await page.getByRole('heading', { name: 'Get an EV readiness API key' }).waitFor()
        await page.getByRole('button', { name: 'Replace API key' }).waitFor()
        expect(await page.getByLabel('Your website').count()).toBe(0)
        await checkListingNavigation(browser)
    } finally { await browser.close() }
}

// Simulate two listing tabs and a slow response from a home the visitor has left.
async function checkListingNavigation(browser: Browser) {
    const context = await browser.newContext()
    const script = readFileSync(new URL('../../public/widget.js', import.meta.url), 'utf8')
    let finishSlowRequest: (() => void) | undefined
    const loads: string[] = []
    await context.route('https://listings.example/**', async route => {
        const url = new URL(route.request().url())
        if (url.pathname === '/widget.js') return route.fulfill({ contentType: 'application/javascript', body: script })
        if (url.pathname === '/api/widget-score') {
            const zip = url.searchParams.get('zip')!
            loads.push(zip)
            if (zip === '80001') await new Promise<void>(resolve => { finishSlowRequest = resolve })
            return route.fulfill({ json: { location: 'ZIP ' + zip, score: 61, chargers: {} } })
        }
        return route.fulfill({ contentType: 'text/html', body: `<div data-canicharge data-size="compact"
            data-publisher="fixture" data-zip="${url.pathname === '/first' ? '80001' : '07001'}"></div>
            <script defer src="/widget.js"></script>` })
    })
    try {
        const first = await context.newPage()
        const other = await context.newPage()
        await Promise.all([first.goto('https://listings.example/first'), other.goto('https://listings.example/second')])
        await other.getByText('ZIP 07001', { exact: true }).waitFor()
        await expect.poll(() => Boolean(finishSlowRequest)).toBe(true)
        await first.locator('[data-canicharge]').evaluate(node => node.setAttribute('data-zip', '78701'))
        await first.getByText('ZIP 78701', { exact: true }).waitFor()
        const slowResponse = first.waitForEvent('requestfinished', req => req.url().includes('zip=80001'))
        finishSlowRequest!()
        await slowResponse
        await first.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        expect(await first.locator('[data-canicharge]').innerText()).toContain('ZIP 78701')
        await first.evaluate(() => {
            const card = document.createElement('div')
            Object.assign(card.dataset, { canicharge: '', size: 'compact', publisher: 'fixture', zip: '90001' })
            document.body.append(card)
        })
        await first.getByText('ZIP 90001', { exact: true }).waitFor()
        expect(await other.locator('[data-canicharge]').innerText()).toContain('ZIP 07001')
        expect(loads.sort()).toEqual(['07001', '78701', '80001', '90001'])
    } finally {
        finishSlowRequest?.()
        await context.close()
    }
}
