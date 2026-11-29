import { expect, it } from 'vitest'
import { citySupply } from '@/lib/city-score'
import { processNRELStation } from '@/lib/station-model'

it('counts stations by city boundary, including separate pieces and excluding holes and shared-ZIP neighbors', () => {
    const square = (low: number, high: number) => [[low,low],[high,low],[high,high],[low,high],[low,low]]
    const polygons = [[square(1, 5), square(2, 3)], [square(7, 8)]]
    const stations = [1.5, 2.5, 6, 7.5].map((coordinate, index) => processNRELStation({
        id: index + 1, station_name: 'Test', state: 'TX', zip: '78701',
        latitude: coordinate, longitude: coordinate, ev_level2_evse_num: 3,
        ev_connector_types: ['J1772'], restricted_access: false,
    }))
    expect(citySupply(polygons, stations).all).toMatchObject({ charger_count: 2, level2_ports: 6 })
})
