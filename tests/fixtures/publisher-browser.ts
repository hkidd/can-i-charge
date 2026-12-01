import { chromium } from 'playwright'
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
                expect(redirect).toBe(base + '/publisher')
                const fragment = new URLSearchParams({ access_token: token, refresh_token: 'fixture-refresh',
                    expires_in: '3600', token_type: 'bearer', type: 'magiclink' })
                signInLink = redirect + '#' + fragment
                return route.fulfill({ json: {} })
            }
            if (url.origin === 'https://publisher-fixture.supabase.co' && url.pathname === '/auth/v1/user') {
                return route.fulfill({ json: user })
            }
            if (url.origin !== base) return route.abort()
            if (url.pathname === '/api/health') return route.fulfill({ json: { status: 'healthy' } })
            if (url.pathname === '/api/publisher') {
                const response = await account(new Request(url, {
                    method: req.method(), headers: req.headers(), body: req.postData()
                }))
                return route.fulfill({ status: response.status, contentType: 'application/json', body: await response.text() })
            }
            return route.continue()
        })
        await page.goto(base + '/publisher')
        await page.getByLabel('Subscription email').fill(email)
        await page.getByRole('button', { name: 'Email me a sign-in link' }).click()
        await page.getByText('Check your email for your sign-in link.').waitFor()
        if (!signInLink) throw new Error('The test inbox did not receive a sign-in link')
        await page.goto('about:blank')
        await page.goto(signInLink)
        await page.getByLabel(/Registered sites/).fill(site)
        await page.getByRole('button', { name: 'Save sites' }).click()
        await page.getByText('Registered sites saved.').waitFor()
        expect(await page.locator('pre code').innerText()).toMatch(/data-publisher="[0-9a-f-]{36}"/)
        expect(await page.getByRole('link', { name: 'Manage billing with Polar' }).getAttribute('href'))
            .toBe('https://billing.example/portal')
    } finally { await browser.close() }
}
