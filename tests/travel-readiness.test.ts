import { expect, it } from 'vitest'
import { calculateTravelReadiness, highPowerPorts, travelDemand, travelStation, type RoadAccess, type TravelDemandInput } from '@/lib/travel-readiness'
const input: TravelDemandInput={local_bevs:10,national_bevs:100000,annual_light_duty_miles:100,national_annual_light_duty_miles:1000,traffic_complete:true}
const access: RoadAccess={basis:'validated_road_network',total_miles:100,valid_traffic_miles:100,covered_miles_minimum:100,covered_miles_maximum:100,daily_vehicle_miles:1000,covered_vehicle_miles_minimum:1000,covered_vehicle_miles_maximum:1000}
const supply={reported:100,minimum:100,maximum:100,power_known:100}
const unit=(ports:number,connectors:Record<string,{port_count:number;power_kw:number|null}>)=>({charging_level:'dc_fast',port_count:ports,connectors})
it('counts a shared high-power physical port once across connectors',()=>{
 expect(highPowerPorts(1,[unit(1,{NACS:{port_count:1,power_kw:250},J1772COMBO:{port_count:1,power_kw:150}})])).toEqual({reported:1,minimum:1,maximum:1,power_known:1})
 expect(highPowerPorts(2,[unit(2,{NACS:{port_count:1,power_kw:250},J1772COMBO:{port_count:1,power_kw:150}})])).toMatchObject({minimum:1,maximum:2})
})
it('separates known slow ports, unknown power, and inconsistent unit totals',()=>{
 expect(highPowerPorts(1,[unit(1,{CHADEMO:{port_count:1,power_kw:50}})])).toMatchObject({minimum:0,maximum:0,power_known:1})
 expect(highPowerPorts(1,[unit(1,{NACS:{port_count:1,power_kw:null}})])).toMatchObject({minimum:0,maximum:1,power_known:0})
 expect(highPowerPorts(10,[unit(1,{NACS:{port_count:1,power_kw:250}})])).toMatchObject({minimum:0,maximum:10,power_known:0})
 expect(highPowerPorts(1,[unit(1,{NACS:{port_count:1,power_kw:-1}})])).toMatchObject({minimum:0,maximum:1,power_known:0})
})
it('applies connector choice to physical power eligibility, not station-wide presence',()=>{
 const units=[unit(1,{J1772COMBO:{port_count:1,power_kw:150},CHADEMO:{port_count:1,power_kw:50}})]
 expect(highPowerPorts(1,units,['CHADEMO']).maximum).toBe(0)
 expect(highPowerPorts(1,units,['J1772COMBO']).minimum).toBe(1)
 expect(highPowerPorts(4,null,[])).toMatchObject({minimum:0,maximum:0})
 expect(highPowerPorts(4,null,['J1772'])).toMatchObject({minimum:0,maximum:0})
})
it('excludes restricted, non-operational, and invalid-coordinate sites',()=>{
 const s={id:1,latitude:40,longitude:-80,state:'WV',country:'US',status_code:'E',access_code:'public',restricted_access:false,ev_dc_fast_num:1,ev_charging_units:[unit(1,{NACS:{port_count:1,power_kw:250}})]}
 expect(travelStation(s)?.minimum).toBe(1)
 expect(travelStation({...s,restricted_access:null})).toBeNull()
 expect(travelStation({...s,status_code:'T'})).toBeNull()
 expect(travelStation({...s,latitude:NaN})).toBeNull()
})
it('requires traffic demand even where no EV is registered locally',()=>{
 const demand=travelDemand({...input,local_bevs:0})!
 expect(demand.target_fast_ports).toBeGreaterThan(0)
 expect(demand.limiting_demand).toBe('road_traffic')
 expect(travelDemand({...input,local_bevs:0})?.target_fast_ports).toBe(travelDemand(input)?.target_fast_ports)
 expect(travelDemand({...input,annual_light_duty_miles:200})!.target_fast_ports).toBeGreaterThan(demand.target_fast_ports)
})
it('keeps high-adoption resident demand and avoids summing the same drivers twice',()=>{
 const demand=travelDemand({...input,local_bevs:20000})!
 expect(demand.limiting_demand).toBe('resident_fleet')
 expect(demand.local_fleet_equivalent).toBe(20000)
 expect(demand.target_fast_ports).toBeCloseTo(20000*182000/29700000)
 expect(travelDemand(input,true)!.target_fast_ports).toBeGreaterThan(travelDemand(input)!.target_fast_ports)
})
it('fails closed for incomplete, malformed, or impossible traffic baselines',()=>{
 for(const bad of [{traffic_complete:false},{national_bevs:0},{local_bevs:100001},{annual_light_duty_miles:1001},{national_annual_light_duty_miles:NaN},{local_bevs:undefined}])expect(travelDemand({...input,...bad} as TravelDemandInput)).toBeNull()
})
it('makes road gaps a bottleneck that excess ports cannot erase',()=>{
 const limited={...access,covered_miles_minimum:20,covered_miles_maximum:20}
 expect(calculateTravelReadiness(input,supply,limited).score).toBe(20)
 expect(calculateTravelReadiness(input,{...supply,reported:10000,minimum:10000,maximum:10000,power_known:10000},limited).score).toBe(20)
 expect(calculateTravelReadiness(input,supply,limited,true).score).toBeGreaterThanOrEqual(80)
})
it('never labels geographic proximity as validated driving access or activates the candidate',()=>{
 const result=calculateTravelReadiness(input,supply,{...access,basis:'straight_line_proximity'})
 expect(result.score).toBeNull();expect(result.estimated_score_range).toEqual([100,100]);expect(result.production_ready).toBe(false)
 expect(calculateTravelReadiness(input,supply,access).production_ready).toBe(false)
})
it('preserves uncertainty instead of assigning an arbitrary midpoint',()=>{
 const result=calculateTravelReadiness(input,{reported:100,minimum:0,maximum:100,power_known:0},access)
 expect(result.score).toBeNull();expect(result.estimated_score_range).toEqual([0,100])
})
it('does not round incomplete coverage up to perfect readiness',()=>{
 expect(calculateTravelReadiness(input,supply,{...access,covered_miles_minimum:99.999,covered_miles_maximum:99.999}).score).toBe(99)
})
it('does not convert missing geometry/traffic evidence into a high score',()=>{
 expect(calculateTravelReadiness(input,supply,null).score).toBeNull()
 expect(calculateTravelReadiness(input,supply,{...access,valid_traffic_miles:50}).estimated_score_range).toBeNull()
 expect(calculateTravelReadiness(input,{...supply,minimum:101},access).estimated_score_range).toBeNull()
 expect(calculateTravelReadiness(input,supply,{...access,covered_miles_maximum:101}).estimated_score_range).toBeNull()
})

it('does not credit truck-only MCS or AC connectors as passenger fast capacity',()=>{
 expect(highPowerPorts(1,[unit(1,{J3271:{port_count:1,power_kw:1000}})])).toMatchObject({minimum:0,maximum:0})
 expect(highPowerPorts(1,[unit(1,{J1772:{port_count:1,power_kw:200}})])).toMatchObject({minimum:0,maximum:0})
})

it('preserves community charging shortfalls and lets travel gaps constrain high local provision',async()=>{
 const {combineReadiness}=await import('@/lib/travel-readiness')
 const travel=calculateTravelReadiness(input,supply,{...access,covered_miles_minimum:75,covered_miles_maximum:75})
 expect(combineReadiness(100,travel).score).toBe(75)
 expect(combineReadiness(60,travel).score).toBe(60)
 expect(combineReadiness(null,travel).score).toBeNull()
 const future=calculateTravelReadiness(input,{reported:100000,minimum:100000,maximum:100000,power_known:100000},access,true)
 expect(combineReadiness(40,future).score).toBe(60)
 expect(combineReadiness(85,calculateTravelReadiness(input,supply,{...access,basis:'straight_line_proximity'}))).toMatchObject({score:null,estimated_score_range:[85,85]})
})
