import { distanceMiles } from './nearby-stations'
import { TRAVEL_MODEL, type RoadAccess, type TravelStation } from './travel-readiness'

export interface RoadSection {
    facility_type?: string
    sectionlength?: string; aadt?: string; aadt_single_unit?: string; aadt_combination?: string
    line?: { type: string; coordinates: number[][] }
}
export interface RoadSample {
    latitude: number; longitude: number; miles: number; half_step_miles: number
    daily_vehicles: number | null
}
const number = (s: string | undefined) => s?.trim() && Number.isFinite(Number(s)) ? Number(s) : null

/** AADT weights corridor importance, not EV demand. Capacity uses separate EPA light-duty miles. */
export function roadDailyVehicles(section: RoadSection) {
    const all = number(section.aadt)
    return all !== null && all >= 0 ? all : null
}

/** FHWA mileage inventory counts facility types 1/2, not ramps or the opposite inventory direction. */
export function isMainlineRoad(section: RoadSection) { return section.facility_type === '1' || section.facility_type === '2' }

/** Sample every <=1 geometry mile, conserving the provider's reported section miles. */
export function sampleRoad(section: RoadSection): { miles: number; samples: RoadSample[] } {
    const miles = number(section.sectionlength)
    if (miles === null || miles <= 0) throw new Error('Road length is missing or invalid')
    const coordinates = section.line?.coordinates
    if (section.line?.type !== 'LineString' || !coordinates || coordinates.length < 2 || coordinates.some(c =>
        c.length < 2 || !Number.isFinite(c[0]) || !Number.isFinite(c[1]) || Math.abs(c[0]) > 180 || Math.abs(c[1]) > 90)) {
        return { miles, samples: [] }
    }
    const lengths = coordinates.slice(1).map((c, i) => distanceMiles(coordinates[i][1], coordinates[i][0], c[1], c[0]))
    const total = lengths.reduce((a, b) => a + b, 0)
    if (!total || total > 5000 || total / miles < 0.5 || total / miles > 2) return { miles, samples: [] }
    const traffic = roadDailyVehicles(section)
    const samples: RoadSample[] = []
    for (let i = 0; i < lengths.length; i++) {
        const length = lengths[i], steps = Math.ceil(length)
        for (let step = 0; step < steps; step++) {
            const fraction = (step + 0.5) / steps
            // Interpolate across the antimeridian along the shorter arc.
            let dx = coordinates[i + 1][0] - coordinates[i][0]
            if (dx > 180) dx -= 360
            if (dx < -180) dx += 360
            samples.push({ longitude: ((coordinates[i][0] + dx * fraction + 540) % 360) - 180,
                latitude: coordinates[i][1] + (coordinates[i + 1][1] - coordinates[i][1]) * fraction,
                miles: miles * length / total / steps, half_step_miles: length / steps / 2,
                daily_vehicles: traffic })
        }
    }
    return { miles, samples }
}

/** Spatial index includes neighboring states; boundaries never filter a driver's supply. */
export class TravelStationIndex {
    private readonly cells = new Map<string, TravelStation[]>()
    constructor(stations: TravelStation[]) {
        const ids = new Set<number>()
        for (const station of stations) {
            if (ids.has(station.id)) throw new Error('Duplicate station identity')
            ids.add(station.id)
            if (station.maximum < TRAVEL_MODEL.minimum_site_ports) continue
            const key = this.key(station.latitude, station.longitude)
            const cell = this.cells.get(key) ?? []
            cell.push(station); this.cells.set(key, cell)
        }
    }
    private key(lat: number, lng: number) { return `${Math.floor((lat + 90) * 2)}:${Math.floor((lng + 180) * 2) % 720}` }
    coverage(sample: RoadSample, radius: number = TRAVEL_MODEL.nearby_road_miles): [boolean, boolean] {
        const maxDistance = radius + sample.half_step_miles
        const latRadius = maxDistance / 69
        const lngRadius = Math.min(180, maxDistance / (69 * Math.max(0.01, Math.cos(sample.latitude * Math.PI / 180))))
        let minimum = false, maximum = false
        for (let y = Math.max(0, Math.floor((sample.latitude - latRadius + 90) * 2));
            y <= Math.min(360, Math.floor((sample.latitude + latRadius + 90) * 2)); y++) {
            for (let x = Math.floor((sample.longitude - lngRadius + 180) * 2);
                x <= Math.floor((sample.longitude + lngRadius + 180) * 2); x++) {
                for (const station of this.cells.get(`${y}:${(x % 720 + 720) % 720}`) ?? []) {
                    const distance = distanceMiles(sample.latitude, sample.longitude, station.latitude, station.longitude)
                    if (distance - sample.half_step_miles <= radius) maximum = true
                    if (station.minimum >= TRAVEL_MODEL.minimum_site_ports && distance + sample.half_step_miles <= radius) minimum = true
                    if (minimum && maximum) return [true, true]
                }
            }
        }
        return [minimum, maximum]
    }
}

export function emptyRoadAccess(): RoadAccess {
    return { basis: 'straight_line_proximity', total_miles: 0, valid_traffic_miles: 0,
        covered_miles_minimum: 0, covered_miles_maximum: 0, daily_vehicle_miles: 0,
        covered_vehicle_miles_minimum: 0, covered_vehicle_miles_maximum: 0 }
}
export function addRoadAccess(target: RoadAccess, section: RoadSection, stations: TravelStationIndex) {
    if (!isMainlineRoad(section)) return
    const road = sampleRoad(section)
    target.total_miles += road.miles
    for (const sample of road.samples) {
        const [minimum, maximum] = stations.coverage(sample)
        if (minimum) target.covered_miles_minimum += sample.miles
        if (maximum) target.covered_miles_maximum += sample.miles
        if (sample.daily_vehicles === null) continue
        target.valid_traffic_miles += sample.miles
        const miles = sample.miles * sample.daily_vehicles
        target.daily_vehicle_miles += miles
        if (minimum) target.covered_vehicle_miles_minimum += miles
        if (maximum) target.covered_vehicle_miles_maximum += miles
    }
}
