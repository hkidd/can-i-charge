import { requireRefreshAuthorization } from '@/lib/refresh-auth'
import { refreshFailure } from '@/lib/refresh-response'
import { retryReadyRefresh } from '@/lib/refresh-service'

export const maxDuration = 120

export async function GET(request: Request) {
    const denied = requireRefreshAuthorization(request)
    if (denied) return denied
    try {
        const result = await retryReadyRefresh()
        return Response.json(result)
    } catch (error) { return refreshFailure(error) }
}
