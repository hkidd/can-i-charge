import { NextRequest } from 'next/server'
import { z } from 'zod'
import { widgetPayload } from '@/lib/widget-payload'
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
        return await servePublisherScore('widget', publisher, origin, () => widgetPayload(query.toString()))
    } catch (error) {
        return scoreError(error, 'api.widget-score')
    }
}
