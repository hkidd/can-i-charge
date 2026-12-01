import { after } from 'next/server'
import { z } from 'zod'
import { getSupabaseAdmin } from './supabase-admin'
import { reportUsageThreshold } from './email'

type Channel = 'api' | 'widget'
const accessResult = z.discriminatedUnion('status', [
    z.object({ status: z.literal(200), remaining: z.number().int().nonnegative(),
        limit: z.number().int().nonnegative(), reset: z.string(), notify: z.email().nullish() }),
    z.object({ status: z.literal(401) }),
    z.object({ status: z.literal(429), reset: z.string() })
])
type Denied = Exclude<z.infer<typeof accessResult>, { status: 200 }>

export function bearerKey(request: Request) {
    return /^Bearer (cic_live_[A-Za-z0-9_-]{32})$/.exec(request.headers.get('authorization') ?? '')?.[1]
}

function denied(result: Denied) {
    const headers = new Headers({ 'Cache-Control': 'private, no-store' })
    if (result.status === 429) {
        headers.set('Retry-After', new Date(result.reset).toUTCString())
        return Response.json({ error: 'Usage limit reached', resets_at: result.reset }, { status: 429, headers })
    }
    return Response.json({ error: 'Publisher access required' }, { status: 401, headers })
}

export async function servePublisherScore(channel: Channel, credential: string, origin: string | null,
    load: () => Promise<{ score: number | null }>) {
    async function access(charge: boolean) {
        const { data, error } = await getSupabaseAdmin().rpc('publisher_access', {
            p_channel: channel, p_credential: credential, p_origin: origin, p_charge: charge
        }).abortSignal(AbortSignal.timeout(5000))
        if (error) throw new Error('Publisher usage service unavailable')
        return accessResult.parse(data)
    }

    let usage = await access(false)
    if (usage.status !== 200) return denied(usage)
    const score = await load()
    // Unrated results and failed lookups do not consume the monthly allowance.
    if (score.score !== null) {
        usage = await access(true)
        if (usage.status !== 200) return denied(usage)
        const { notify, limit, reset } = usage
        if (notify) after(() => reportUsageThreshold(notify, channel, limit, reset))
    }
    return Response.json(score, { headers: {
        'Cache-Control': 'private, no-store',
        'X-RateLimit-Limit': String(usage.limit),
        'X-RateLimit-Remaining': String(usage.remaining),
        'X-RateLimit-Reset': usage.reset
    } })
}
