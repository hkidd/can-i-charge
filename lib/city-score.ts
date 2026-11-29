import type { SupabaseClient } from '@supabase/supabase-js'
import type { Polygon, MultiPolygon } from 'geojson'
import places from '../data/census-places-2020.json'
import { getStateCodeFromFIPS } from './map-utils'
import { polygonContains } from './region-geography'
import { emptyPublicSupply, addPublicStation } from './station-filters'
import { readAllKeysetPages } from './db-pagination'
import type { Station } from './station-model'
import type { DemandData } from './charging-demand'

type Place = { name: string; base?: string; layer: number; zips: string[] }
const index: Record<string, Place> = places
const census = 'https://tigerweb.geo.census.gov/arcgis/rest/services/Census2020/Places_CouSub_ConCity_SubMCD/MapServer'

const byName = new Map<string, Set<string>>()
for (const [id, place] of Object.entries(index)) {
    const state = getStateCodeFromFIPS(id.slice(0, 2))
    for (const name of [place.name, place.base]) {
        if (!state || !name) continue
        const key = state + ':' + name.toLowerCase()
        const ids = byName.get(key) ?? new Set<string>()
        ids.add(id)
        byName.set(key, ids)
    }
}

export function citySupply(polygons: Polygon['coordinates'][], stations: Station[]) {
    const supply = emptyPublicSupply()
    for (const station of stations) {
        if (polygons.some(polygon => polygonContains(polygon, station.longitude, station.latitude))) {
            addPublicStation(supply, station)
        }
    }
    return supply
}

export async function cityScoreInputs(city: string, state: { code: string; name: string }, db: SupabaseClient) {
    const matches = byName.get(state.code + ':' + city.toLowerCase())
    if (!matches || matches.size !== 1) return null
    const [id] = matches
    const place = index[id]
    const params = new URLSearchParams({ where: `GEOID='${id}'`, f: 'geojson', outSR: '4326',
        outFields: 'GEOID,BASENAME,POP100,INTPTLAT,INTPTLON' })
    const response = await fetch(`${census}/${place.layer}/query?${params}`, {
        next: { revalidate: 2592000 }, signal: AbortSignal.timeout(12000),
    })
    if (!response.ok) throw new Error('Census boundary service unavailable')
    const { features } = await response.json()
    const feature = features?.[0]
    if (!feature || feature.properties.GEOID !== id) throw new Error('Census boundary unavailable')
    const geometry: Polygon | MultiPolygon = feature.geometry
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
    let west = 180, east = -180, south = 90, north = -90
    for (const polygon of polygons) {
        for (const [x, y] of polygon[0]) {
            west = Math.min(west, x); east = Math.max(east, x)
            south = Math.min(south, y); north = Math.max(north, y)
        }
    }

    const signal = AbortSignal.timeout(20000)
    const stateRow = await db.from('state_level_data').select('demand_data').eq('state_name', state.name).abortSignal(signal).single()
    if (stateRow.error || !stateRow.data?.demand_data) throw new Error('State demand data unavailable')
    const demand: DemandData = { ...stateRow.data.demand_data, allocation: 'population_estimate' }
    delete demand.county_fast_coverage

    const candidates = await readAllKeysetPages<Station>((after, limit) => {
        let query = db.from('charging_stations').select('*').eq('state', state.code)
            .gte('latitude', south).lte('latitude', north).gte('longitude', west).lte('longitude', east)
            .order('id').limit(limit)
        if (after) query = query.gt('id', after)
        return query.abortSignal(signal)
    })
    const supply = citySupply(polygons, candidates)

    const zipScores = new Map<string, number | null>()
    for (let i = 0; i < place.zips.length; i += 100) {
        const result = await db.from('zip_level_data').select('zip_code,ev_infrastructure_score')
            .eq('state', state.code).in('zip_code', place.zips.slice(i, i + 100)).abortSignal(signal)
        if (result.error) throw new Error('ZIP scores unavailable')
        for (const row of result.data) zipScores.set(row.zip_code, row.ev_infrastructure_score)
    }
    return {
        name: feature.properties.BASENAME as string,
        data: { population: Number(feature.properties.POP100), public_supply: supply, demand_data: demand,
            center_lat: Number(feature.properties.INTPTLAT), center_lng: Number(feature.properties.INTPTLON) },
        geometry, bounds: [west, south, east, north] as [number, number, number, number],
        boundary_year: 2020,
        zips: place.zips.map(zip => ({ zip, score: zipScores.get(zip) ?? null })),
    }
}
