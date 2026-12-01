import { NextRequest } from 'next/server'
import { z } from 'zod'
import { cachedScore } from '@/lib/cached-score'
import { servePublisherScore } from '@/lib/publisher-access'
import { scoreError } from '@/lib/score-error'

export async function GET(request: NextRequest) {
    const params = new URLSearchParams(request.nextUrl.searchParams)
    const publisher = params.get('publisher')
    const origin = request.headers.get('origin')
    if (!origin || !z.uuid().safeParse(publisher).success || !publisher)
        return Response.json({ error: 'A registered publisher and site are required' }, { status: 401 })
    params.delete('publisher')
    const query = new URLSearchParams()
    for (const [key, value] of params) {
        if (!['zip', 'state', 'county', 'city', 'address', 'lat', 'lng'].includes(key) || query.has(key) || value.length > 500)
            return Response.json({ error: 'Invalid widget location' }, { status: 400 })
        query.set(key, value.trim())
    }
    query.sort()
    try {
        return await servePublisherScore('widget', publisher, origin, async () => {
            const result = await cachedScore(query.toString())
            const { score, location, data_quality, evidence, breakdown, message, region, chargers, nearest_charger_miles } = result
            return { score, location, data_quality, evidence, breakdown, message, nearest_charger_miles,
                region: { type: region.type, match: region.match, zips: region.zips },
                chargers: { within_5_miles: chargers.within_5_miles, nearest: chargers.nearest && { name: chargers.nearest.name } } }
        })
    } catch (error) {
        return scoreError(error, 'api.widget-score')
    }
}
