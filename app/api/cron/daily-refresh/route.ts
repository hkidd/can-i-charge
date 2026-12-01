import { revalidateTag } from 'next/cache'
import { NextRequest, NextResponse } from 'next/server'
import { requireRefreshAuthorization } from '@/lib/refresh-auth'
import { stageStationRefresh, publishStagedRefresh, REFRESH_DEADLINE_MS } from '@/lib/refresh-service'
import { refreshFailure } from '@/lib/refresh-response'

export const maxDuration = 300
export async function GET(request: NextRequest) {
    const denied = requireRefreshAuthorization(request)
    if (denied) return denied
    const signal = AbortSignal.timeout(REFRESH_DEADLINE_MS)
    try {
        // Direct calls avoid two nested HTTP requests and propagate the exact snapshot identity.
        const staged = await stageStationRefresh(AbortSignal.any([signal, AbortSignal.timeout(240_000)]))
        const result = await publishStagedRefresh(staged.run_id, signal)
        if (result.swap_performed) revalidateTag('published-scores', 'max')
        return NextResponse.json(result)
    } catch (error) { return refreshFailure(error) }
}
