import { createHash } from 'node:crypto'
import { NextRequest } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getClientId, rateLimit } from '@/lib/rate-limit'

export async function allowSearch(request: NextRequest) {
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
