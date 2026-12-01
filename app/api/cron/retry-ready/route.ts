import { revalidateTag } from 'next/cache'
import { requireRefreshAuthorization } from '@/lib/refresh-auth'
import { refreshFailure } from '@/lib/refresh-response'
import { retryReadyRefresh } from '@/lib/refresh-service'

export const maxDuration = 120

export async function GET(request: Request) {
    const denied = requireRefreshAuthorization(request)
    if (denied) return denied
    try {
        const result = await retryReadyRefresh()
        if (result.swap_performed) revalidateTag('published-scores', 'max')
        return Response.json(result)
    } catch (error) { return refreshFailure(error) }
}
