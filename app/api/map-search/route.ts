import { createHash } from 'node:crypto'
import { NextRequest } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getClientId, rateLimit } from '@/lib/rate-limit'
import { loadScore } from '@/lib/load-score'
import { scoreError } from '@/lib/score-error'

async function allowSearch(request: NextRequest) {
    if (process.env.NODE_ENV === 'development') {
        return rateLimit({ id: 'map:' + getClientId(request), limit: 30, duration: 60000 }).success
    }
    const ip = request.headers.get('x-vercel-forwarded-for') ?? getClientId(request)
    // Fixed bucket space keeps old visitor IPs out of persistent storage.
    const bucket = 'map:' + createHash('sha256').update(ip).digest('hex').slice(0, 5)
    const { data, error } = await getSupabaseAdmin().rpc('allow_score_burst', { p_bucket: bucket, p_limit: 30 })
    if (error) throw new Error('Map search limit unavailable')
    return data === true
}

export async function GET(request: NextRequest) {
    const params = request.nextUrl.searchParams
    const city = params.has('city') && params.has('state')
    const allowed = city ? ['city', 'state', 'include'] : ['lat', 'lng', 'address']
    if ((!city && !(params.has('lat') && params.has('lng'))) || [...params.keys()].some(key => !allowed.includes(key)))
        return Response.json({ error: 'Select a city or a point on the map' }, { status: 400 })
    try {
        if (!await allowSearch(request)) return Response.json({ error: 'Try again in a minute' }, { status: 429 })
        const result = await loadScore(params)
        const { location, address, coordinates, region, score, evidence, data_quality, chargers, message } = result
        return Response.json({ location, address, coordinates, region: { name: region.name }, score, evidence,
            data_quality, chargers, message, boundary: 'boundary' in result ? result.boundary : undefined })
    } catch (error) {
        return scoreError(error, 'api.map-search')
    }
}
