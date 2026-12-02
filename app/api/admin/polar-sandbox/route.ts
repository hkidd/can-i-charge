import { Checkout } from '@polar-sh/nextjs'
import { NextRequest } from 'next/server'
import { checkConfig, checkUser } from '@/lib/publisher-checks'

export async function POST(request: Request) {
    if (!await checkUser(request, 'admin')) return new Response(null, { status: 403 })
    const accessToken = process.env.CHECK_POLAR_SANDBOX_TOKEN
    const product = process.env.CHECK_POLAR_SANDBOX_PRODUCT
    if (!accessToken || !product || !process.env.CHECK_POLAR_SANDBOX_WEBHOOK_SECRET)
        return Response.json({ error: 'Configure the separate Polar sandbox product, token and webhook first.' }, { status: 503 })
    const { app, publisher } = checkConfig()
    const url = new URL('/api/admin/polar-sandbox', app)
    url.searchParams.set('products', product)
    url.searchParams.set('customer_email', publisher)
    const result = await Checkout({ accessToken, environment: 'sandbox', successUrl: app + '/admin/publisher-checks' })(new NextRequest(url))
    const location = result.headers.get('location')
    return location ? Response.json({ url: location }) : Response.json({ error: 'Sandbox checkout unavailable.' }, { status: 503 })
}
