/** Offline candidate. Not a production replacement until routing/calibration review. */
export const TRAVEL_MODEL = {
    version: 'travel-readiness-candidate-v1',
    minimum_power_kw: 150,
    minimum_site_ports: 4,
    nearby_road_miles: 25,
    minimum_data_fraction: 0.95,
    future_bevs: 33_000_000 * 0.9,
    future_fast_ports: 182_000,
    source: 'https://driveelectric.gov/files/2030-charging-network.pdf',
    coverage_source: 'https://driveelectric.gov/files/nevi-annual-report-2023-2024.pdf'
} as const

export interface PortBounds { reported: number; minimum: number; maximum: number; power_known: number }
interface SourceUnit {
    charging_level: string; port_count: number
    connectors: Record<string, { port_count: number; power_kw?: number | null }>
}
export interface TravelStationSource {
    id: number; latitude: number; longitude: number; state: string
    status_code: string; country: string; access_code: string; restricted_access: boolean | null
    ev_dc_fast_num: number | null; ev_charging_units: SourceUnit[] | null
}
export interface TravelStation extends PortBounds { id: number; latitude: number; longitude: number; state: string }
const count = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
const PASSENGER_DC_CONNECTORS = new Set(['TESLA', 'NACS', 'J3400', 'J1772COMBO', 'CHADEMO'])

/** A connector is not an extra physical port; overlapping connector unions have bounds. */
export function highPowerPorts(reported: number, units: SourceUnit[] | null, connectors?: readonly string[]): PortBounds {
    if (!count(reported)) throw new Error('Invalid reported DC port count')
    if (connectors && !connectors.some(name => PASSENGER_DC_CONNECTORS.has(name))) {
        return { reported, minimum: 0, maximum: 0, power_known: 0 }
    }
    const unknown = { reported, minimum: 0, maximum: reported, power_known: 0 }
    if (!units) return unknown
    let total = 0, minimum = 0, maximum = 0, powerKnown = 0
    for (const unit of units) {
        if (unit.charging_level !== 'dc_fast') continue
        if (!count(unit.port_count) || !unit.port_count || !unit.connectors) return unknown
        total += unit.port_count
        const all = Object.entries(unit.connectors).filter(([, c]) => c.port_count > 0)
        if (!all.length || all.some(([, c]) => !count(c.port_count) || c.port_count > unit.port_count ||
            (c.power_kw != null && (!Number.isFinite(c.power_kw) || c.power_kw <= 0)))) return unknown
        const selected = all.filter(([name]) => PASSENGER_DC_CONNECTORS.has(name) && (!connectors || connectors.includes(name)))
        const qualifying = selected.filter(([, c]) => c.power_kw != null && c.power_kw >= TRAVEL_MODEL.minimum_power_kw)
        const uncertain = selected.filter(([, c]) => c.power_kw == null)
        minimum += Math.max(0, ...qualifying.map(([, c]) => c.port_count))
        maximum += Math.min(unit.port_count, [...qualifying, ...uncertain].reduce((n, [, c]) => n + c.port_count, 0))
        if (all.every(([, c]) => c.power_kw != null)) powerKnown += unit.port_count
    }
    return total === reported ? { reported, minimum, maximum, power_known: powerKnown } : unknown
}

export function travelStation(source: TravelStationSource, connectors?: readonly string[]): TravelStation | null {
    if (!count(source.id) || source.id === 0 || source.country !== 'US' || source.status_code !== 'E' || source.access_code !== 'public' ||
        source.restricted_access !== false || !count(source.ev_dc_fast_num) || source.ev_dc_fast_num === 0) return null
    if (!Number.isFinite(source.latitude) || Math.abs(source.latitude) > 90 ||
        !Number.isFinite(source.longitude) || Math.abs(source.longitude) > 180) return null
    return { id: source.id, latitude: source.latitude, longitude: source.longitude, state: source.state,
        ...highPowerPorts(source.ev_dc_fast_num, source.ev_charging_units, connectors) }
}

export interface TravelDemandInput {
    local_bevs: number
    national_bevs: number
    annual_light_duty_miles: number
    national_annual_light_duty_miles: number
    traffic_complete: boolean
}

/** Max avoids counting resident miles twice. The road floor includes through-traffic.
 * A national-average EV exposure is a labeled proxy, not observed visitor EV share. */
export function travelDemand(input: TravelDemandInput, future = false) {
    if (input.traffic_complete !== true || ![input.local_bevs, input.national_bevs,
        input.annual_light_duty_miles, input.national_annual_light_duty_miles]
        .every(v => Number.isFinite(v) && v >= 0) || input.national_bevs <= 0 ||
        input.national_annual_light_duty_miles <= 0 ||
        input.local_bevs > input.national_bevs ||
        input.annual_light_duty_miles > input.national_annual_light_duty_miles) return null
    const nationalFleet = future ? Math.max(input.national_bevs, TRAVEL_MODEL.future_bevs) : input.national_bevs
    const localFleet = input.local_bevs * nationalFleet / input.national_bevs
    const trafficFleet = nationalFleet * input.annual_light_duty_miles / input.national_annual_light_duty_miles
    const target = Math.max(localFleet, trafficFleet) * TRAVEL_MODEL.future_fast_ports / TRAVEL_MODEL.future_bevs
    return { local_fleet_equivalent: localFleet, traffic_fleet_equivalent: trafficFleet, target_fast_ports: target,
        ev_traffic_basis: 'national_average_light_duty_exposure_proxy' as const,
        limiting_demand: trafficFleet > localFleet ? 'road_traffic' as const : 'resident_fleet' as const }
}

export interface RoadAccess {
    basis: 'straight_line_proximity' | 'validated_road_network'
    total_miles: number; valid_traffic_miles: number
    covered_miles_minimum: number; covered_miles_maximum: number
    daily_vehicle_miles: number; covered_vehicle_miles_minimum: number; covered_vehicle_miles_maximum: number
}
const percent = (fraction: number) => fraction >= 1 ? 100 : Math.min(99, Math.floor(fraction * 100 + 1e-9))

/** Bottleneck rather than bonus points: capacity cannot erase an access gap. */
export function calculateTravelReadiness(input: TravelDemandInput, supply: PortBounds, access: RoadAccess | null,
    future = false) {
    const demand = travelDemand(input, future)
    const unavailable = { score: null, estimated_score_range: null, demand, future, production_ready: false,
        range_scope: 'power_allocation_and_sampling_only' as const,
        reason: 'Complete traffic, supply, and road-access data are required.' }
    if (!demand || demand.target_fast_ports <= 0 || !access ||
        ![supply.reported, supply.minimum, supply.maximum, supply.power_known].every(count) ||
        supply.minimum > supply.maximum || supply.maximum > supply.reported || supply.power_known > supply.reported ||
        ![access.total_miles, access.valid_traffic_miles, access.covered_miles_minimum, access.covered_miles_maximum,
            access.daily_vehicle_miles, access.covered_vehicle_miles_minimum, access.covered_vehicle_miles_maximum]
            .every(v => Number.isFinite(v) && v >= 0) ||
        access.total_miles <= 0 || access.daily_vehicle_miles <= 0 ||
        access.valid_traffic_miles > access.total_miles ||
        access.covered_miles_minimum > access.covered_miles_maximum || access.covered_miles_maximum > access.total_miles ||
        access.covered_vehicle_miles_minimum > access.covered_vehicle_miles_maximum ||
        access.covered_vehicle_miles_maximum > access.daily_vehicle_miles ||
        access.valid_traffic_miles / access.total_miles < TRAVEL_MODEL.minimum_data_fraction) return unavailable
    const capacity = (ports: number) => Math.min(1, ports / demand.target_fast_ports)
    const lower = Math.min(capacity(supply.minimum), access.covered_miles_minimum / access.total_miles,
        access.covered_vehicle_miles_minimum / access.daily_vehicle_miles)
    const upper = Math.min(capacity(supply.maximum), access.covered_miles_maximum / access.total_miles,
        access.covered_vehicle_miles_maximum / access.daily_vehicle_miles)
    const range = future ? [100 - percent(upper), 100 - percent(lower)] : [percent(lower), percent(upper)]
    // Proximity cannot establish drivable coverage across rivers, mountains or exits.
    const score = access.basis === 'validated_road_network' && range[0] === range[1] ? range[0] : null
    return { score, estimated_score_range: range, demand, future, production_ready: false,
        range_scope: 'power_allocation_and_sampling_only' as const,
        capacity_coverage_range: [capacity(supply.minimum), capacity(supply.maximum)],
        road_mile_coverage_range: [access.covered_miles_minimum / access.total_miles, access.covered_miles_maximum / access.total_miles],
        traffic_coverage_range: [access.covered_vehicle_miles_minimum / access.daily_vehicle_miles,
            access.covered_vehicle_miles_maximum / access.daily_vehicle_miles],
        reason: access.basis !== 'validated_road_network' ? 'Proximity estimate; road-network access must be validated before a headline score.' :
            range[0] !== range[1] ? 'Missing power or connector allocation leaves a score range.' : 'Candidate requires calibration review before activation.' }
}

/** Retain community L2/DC provision while making travel shortfalls a binding limit.
 * communityCoverage is always coverage (not an opportunity-gap percentage). */
export function combineReadiness(communityCoverage: number | null, travel: ReturnType<typeof calculateTravelReadiness>) {
    if (communityCoverage === null || !Number.isFinite(communityCoverage) || communityCoverage < 0 || communityCoverage > 100) {
        return { ...travel, score: null, estimated_score_range: null, community_coverage: null,
            reason: 'Community provision is unavailable; a complete readiness score cannot be established.' }
    }
    const combine = (value: number) => travel.future ? Math.max(100 - communityCoverage, value) : Math.min(communityCoverage, value)
    return { ...travel, score: travel.score === null ? null : combine(travel.score),
        estimated_score_range: travel.estimated_score_range?.map(combine) ?? null, community_coverage: communityCoverage }
}
