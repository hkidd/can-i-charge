import { NextRequest } from 'next/server'
import { lastStationPublication } from '@/lib/score-freshness'
import { loadScore } from '@/lib/load-score'
import { bearerKey, servePublisherScore } from '@/lib/publisher-access'
import { scoreError } from '@/lib/score-error'

export async function GET(request: NextRequest) {
    const key = bearerKey(request)
    if (!key) return Response.json({ error: 'A server-side bearer API key is required' }, { status: 401 })
    try {
        return await servePublisherScore('api', key, null, async () => {
            const dataUpdatedAt = await lastStationPublication().catch(() => null)
            const score = await loadScore(request.nextUrl.searchParams)
            return { ...score, station_data_updated_at: dataUpdatedAt,
                refresh_after: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() }
        })
    } catch (error) {
        return scoreError(error, 'api.ev-score')
    }
}
