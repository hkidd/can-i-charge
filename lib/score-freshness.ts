import { unstable_cache } from 'next/cache'
import { getSupabaseAdmin } from './supabase-admin'

// This is the station publication time. Census and traffic inputs have their own vintages.
export const lastStationPublication = unstable_cache(async () => {
    const { data, error } = await getSupabaseAdmin().from('station_refresh_runs')
        .select('completed_at').eq('status', 'published').order('completed_at', { ascending: false })
        .limit(1).abortSignal(AbortSignal.timeout(3000)).maybeSingle()
    if (error) throw new Error('Could not read the station publication time')
    return data?.completed_at ?? null
}, ['station-publication-time'], { revalidate: 60, tags: ['published-scores'] })
