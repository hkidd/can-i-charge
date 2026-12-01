import { NextRequest } from 'next/server'
import { loadScore } from '@/lib/load-score'
import { bearerKey, servePublisherScore } from '@/lib/publisher-access'
import { scoreError } from '@/lib/score-error'

export async function GET(request: NextRequest) {
    const key = bearerKey(request)
    if (!key) return Response.json({ error: 'A server-side bearer API key is required' }, { status: 401 })
    try {
        return await servePublisherScore('api', key, null, () => loadScore(request.nextUrl.searchParams))
    } catch (error) {
        return scoreError(error, 'api.ev-score')
    }
}
