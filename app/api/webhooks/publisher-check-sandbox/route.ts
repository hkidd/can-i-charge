import { webhooks } from '@polar-sh/sdk/2026-10'
import { checkConfig, recordCheck } from '@/lib/publisher-checks'
import { subscriptionSchema, subscriptionHasAccess } from '@/lib/subscription-access'

export async function POST(request: Request) {
    const secret = process.env.CHECK_POLAR_SANDBOX_WEBHOOK_SECRET
    const product = process.env.CHECK_POLAR_SANDBOX_PRODUCT
    if (!secret || !product) return new Response(null, { status: 503 })
    let event
    try {
        event = await webhooks.validateEvent(await request.text(), {
            'webhook-id': request.headers.get('webhook-id') ?? '',
            'webhook-signature': request.headers.get('webhook-signature') ?? '',
            'webhook-timestamp': request.headers.get('webhook-timestamp') ?? ''
        }, secret)
    } catch { return new Response(null, { status: 401 }) }
    const subscription = subscriptionSchema.safeParse(event.data)
    if (event.type.startsWith('subscription.') && subscription.success && subscription.data.product_id === product &&
        subscription.data.customer.email.toLowerCase() === checkConfig().publisher) {
        const entitled = subscriptionHasAccess(subscription.data, event.type)
        await recordCheck('Polar sandbox ' + event.type, 'Received', entitled ? 'Subscription allows access.' : 'Subscription access ended.', event.timestamp)
    }
    return new Response(null, { status: 204 })
}
