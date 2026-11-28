import type { TrafficData } from './traffic-data'
import mileage from '../data/passenger-miles-2023.json'
import registrations from '../data/ev-registrations-2025.json'

const stateMiles: Record<string, number> = mileage.states
const countyMiles: Record<string, number> = mileage.counties
const nationalBevs = registrations.states.reduce((sum, state) => sum + state.bev, 0)

// A versioned national planning benchmark, scaled to the local plug-in fleet.
// NREL 2030 National Charging Network: 33m PEVs, 1m public L2, 182k public DC.
export const DEMAND_MODEL = {
    version: 'travel-provision-v1', registration_year: 2025, scenario_year: 2030,
    scenario_plugin_count: 33000000, level2_per_vehicle: 1000000 / 33000000,
    fast_per_vehicle: 182000 / 33000000, fast_per_bev: 182000 / (33000000 * 0.9), destination_weight: 50, fast_weight: 50,
    minimum_traffic_multiplier: 0.5, maximum_traffic_multiplier: 2,
    source: 'https://driveelectric.gov/files/2030-charging-network.pdf'
} as const
type Family = 'all' | 'tesla' | 'other'
export type CountyFastCoverage = Record<'current' | 'future', Record<Family, number>>

/** Compare like geographies and require at least 95% of state mileage to match. */
export function countyFastCoverage(state: string, counties: {
    fips: string; supply: Record<Family, { dcfast_ports: number }>
}[]): CountyFastCoverage | undefined {
    const totalMiles = stateMiles[state]
    if (!totalMiles) return undefined
    const matchedMiles = counties.reduce((sum, county) => sum + (countyMiles[county.fips] ?? 0), 0)
    if (matchedMiles < totalMiles * 0.95 || matchedMiles > totalMiles) return undefined
    const coverage = { current: { all: 0, tesla: 0, other: 0 }, future: { all: 0, tesla: 0, other: 0 } }
    for (const county of counties) {
        const miles = countyMiles[county.fips] ?? 0
        for (const horizon of ['current', 'future'] as const) {
            const nationalTarget = horizon === 'current' ? nationalBevs * DEMAND_MODEL.fast_per_bev
                : DEMAND_MODEL.scenario_plugin_count * DEMAND_MODEL.fast_per_vehicle
            for (const family of ['all', 'tesla', 'other'] as const) {
                const servedMiles = county.supply[family].dcfast_ports * mileage.national / nationalTarget
                coverage[horizon][family] += Math.min(miles, servedMiles)
            }
        }
    }
    for (const horizon of ['current', 'future'] as const) {
        for (const family of ['all', 'tesla', 'other'] as const) coverage[horizon][family] /= matchedMiles
    }
    return coverage
}

export interface DemandData {
    county_fast_coverage?: CountyFastCoverage
    source: string; source_year: number; state_code: string
    bev: number; phev: number; state_population: number
    national_plugin_count: number
    allocation: 'state_registration' | 'population_estimate'
    state_road_miles_per_capita: number | null
    national_road_miles_per_capita: number | null
}
export interface ReadinessEvidence {
    model_version: string
    horizon: 'current' | '2030_scenario'
    registration_year: number
    fleet_basis: 'state_registration' | 'population_estimate'
    estimated_plugin_vehicles: number
    scenario_plugin_vehicles: number
    traffic_basis: 'regional_2023' | 'state_2023_proxy' | 'unavailable'
    traffic_multiplier: number
    level2_ports: number
    fast_ports: number
    target_level2_ports: number
    target_fast_ports: number
    level2_gap: number
    fast_gap: number
    level2_coverage: number
    fast_coverage: number
    excluded_restricted_stations: number
    excluded_unknown_access_stations: number
    summary: string
    limitations: string
}
export function demandTargets(data: DemandData | null | undefined, population: number | null | undefined,
    _traffic: TrafficData | null | undefined, future: boolean, countyFips?: string) {
    if (!data || !population || !Number.isFinite(population) || population <= 0 ||
        ![data.bev, data.phev, data.state_population, data.national_plugin_count].every(n => Number.isFinite(n) && n >= 0) ||
        data.state_population <= 0 || data.national_plugin_count <= 0 || data.bev + data.phev <= 0) return null
    const fleet = (data.bev + data.phev) * (data.allocation === 'state_registration' ? 1 : population / data.state_population)
    const localShare = data.allocation === 'state_registration' ? 1 : population / data.state_population
    const county = countyFips ? countyMiles[countyFips] : undefined
    const state = stateMiles[data.state_code]
    const miles = county ?? (state === undefined ? undefined : state * localShare)
    const growth = Math.max(1, DEMAND_MODEL.scenario_plugin_count / data.national_plugin_count)
    const scenarioFleet = fleet * growth
    const residentFast = future ? scenarioFleet * DEMAND_MODEL.fast_per_vehicle
        : data.bev * localShare * DEMAND_MODEL.fast_per_bev
    const nationalFast = future ? DEMAND_MODEL.scenario_plugin_count * DEMAND_MODEL.fast_per_vehicle
        : nationalBevs * DEMAND_MODEL.fast_per_bev
    const travelFast = nationalFast * (miles ?? 0) / mileage.national
    const fast = Math.max(residentFast, travelFast)
    return { fleet, scenarioFleet, multiplier: residentFast > 0 ? fast / residentFast : 1,
        trafficBasis: miles === undefined ? 'unavailable' as const :
            county !== undefined || data.allocation === 'state_registration' ? 'regional_2023' as const : 'state_2023_proxy' as const,
        level2: (future ? scenarioFleet : fleet) * DEMAND_MODEL.level2_per_vehicle, fast }

}
export function evidenceSummary(e: Omit<ReadinessEvidence, 'summary' | 'limitations'>): string {
    const number = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 1 })
    const fleet = e.horizon === '2030_scenario' ? e.scenario_plugin_vehicles : e.estimated_plugin_vehicles
    const basis = e.fleet_basis === 'state_registration' ? 'state registrations' : 'state registrations allocated by population'
    return `${e.horizon === '2030_scenario' ? '2030 scenario' : 'Current planning estimate'}: ${number(fleet)} plug-in vehicles (${basis}, ${e.registration_year} baseline). ` +
        `${number(e.level2_ports)} Level 2 / ${number(e.target_level2_ports)} target; ${number(e.fast_ports)} fast / ${number(e.target_fast_ports)} target. ` +
        (e.horizon === '2030_scenario' ? 'Opportunity measures the projected capacity gap.' : '100 means both modeled provision targets are met.')
}
