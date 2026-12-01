import { fetchStationSnapshot } from './station-feed'
import { RefreshStore, RefreshError, type RefreshRun } from './refresh-store'
import { compareStations } from './change-detector'
import { fetchPopulationData } from './population-data'
import { buildRegionalSnapshot } from './region-aggregation'

function summarize(run: RefreshRun) {
    return {
        success: true, run_id: run.id, status: run.status, swap_performed: run.status === 'published',
        stations_inserted: run.station_count,
        states_processed: run.state_count ?? 0, counties_processed: run.county_count ?? 0,
        zips_processed: run.zip_count ?? 0, diagnostics: run.diagnostics
    }
}
async function recordFailure(store: RefreshStore, id: string, error: unknown) {
    try { await store.fail(id, error) }
    catch (failure) { console.error('Could not record refresh failure:', failure instanceof Error ? failure.message : 'Unknown error') }
}
export async function stageStationRefresh(signal: AbortSignal = AbortSignal.timeout(240000)) {
    const feed = await fetchStationSnapshot(signal)
    const store = new RefreshStore(signal)
    const run = await store.begin(feed.stations.length)
    try {
        await store.write(run.id, 'charging_stations', feed.stations)
        const staged = await store.staged(run.id)
        return { ...summarize(staged), stations_fetched: feed.received, stations_rejected: feed.rejected }
    } catch (error) {
        await recordFailure(store, run.id, error)
        throw error
    }
}

// Vercel allows 300 seconds. Reserve the last 45 seconds of our 285-second
// budget for validation and the atomic swap after the staged writes finish.
export const REFRESH_DEADLINE_MS = 285_000

export async function publishStagedRefresh(runId?: string, deadline = AbortSignal.timeout(REFRESH_DEADLINE_MS)) {
    const signal = AbortSignal.any([deadline, AbortSignal.timeout(240_000)])
    const store = new RefreshStore(signal)
    const finalizer = new RefreshStore(deadline)
    const run = await store.claim(runId)
    if (run.status === 'published') return summarize(run)
    try {
        // A publication retry can reuse a previously validated snapshot.
        if (run.status === 'ready') return summarize(await finalizer.publish(run.id))
        const [current, previous, stateRefs, countyRefs, zipRefs, people] = await Promise.all([
            store.stations(run.id), store.stations(),
            store.reference('state_level_data'), store.reference('county_level_data'), store.reference('zip_level_data'),
            fetchPopulationData(signal)
        ])
        if (current.length !== run.station_count) throw new RefreshError('Incomplete staged station snapshot')
        const changes = compareStations(current, previous)
        const snapshot = buildRegionalSnapshot(current, people, { states: stateRefs, counties: countyRefs, zips: zipRefs })
        if (snapshot.diagnostics.unassigned_county_stations > Math.max(1, current.length * 0.01)) {
            throw new RefreshError('Too many stations could not be assigned to county boundaries')
        }
        await store.write(run.id, 'state_level_data', snapshot.states)
        await store.write(run.id, 'county_level_data', snapshot.counties)
        await store.write(run.id, 'zip_level_data', snapshot.zips)
        const counts = { states: snapshot.states.length, counties: snapshot.counties.length, zips: snapshot.zips.length }
        await finalizer.ready(run.id, counts, {
            ...snapshot.diagnostics,
            changes: { added: changes.added, removed: changes.removed, modified: changes.modified,
                total_changes: changes.total_changes, states: [...changes.states], counties: [...changes.counties], zips: [...changes.zips] }
        })
        return summarize(await finalizer.publish(run.id))
    } catch (error) {
        await recordFailure(store, run.id, error)
        throw error
    }
}

export async function retryReadyRefresh() {
    const store = new RefreshStore(AbortSignal.timeout(90_000))
    const latest = await store.latestRun()
    if (latest?.status !== 'ready') return { success: true, swap_performed: false }

    // Claim this exact snapshot to renew its publication lease. It may already
    // have published between the status read and the claim.
    const run = await store.claim(latest.id)
    if (run.status === 'published') return { success: true, swap_performed: false }
    if (run.status !== 'ready') throw new RefreshError('Snapshot is no longer ready', 409)
    return summarize(await store.publish(run.id))
}
