import { ScoreLocationError } from './score-location'
import { logError } from './error-handling'

export function scoreError(error: unknown, route: string) {
    if (error instanceof ScoreLocationError) return Response.json({ error: error.message }, { status: error.status })
    logError(error, route)
    return Response.json({ error: 'Score service temporarily unavailable' }, { status: 503 })
}
