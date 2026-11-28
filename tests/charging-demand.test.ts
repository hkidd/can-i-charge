import {expect,it} from 'vitest'
import {countyFastCoverage,demandTargets} from '@/lib/charging-demand'
import {demandFixture,scoreFixture} from './fixtures/demand'
import {calculateRegionalScore,DEFAULT_SCORE_FILTERS} from '@/lib/regional-score'
import {emptyPublicSupply,addPublicStation} from '@/lib/station-filters'
import {processNRELStation} from '@/lib/station-model'
import miles from '../data/passenger-miles-2023.json'
import registrations from '../data/ev-registrations-2025.json'

it('reconciles the pinned state fleet to the national registration total',()=>{
 expect(registrations.states).toHaveLength(51)
 expect(new Set(registrations.states.map(s=>s.state_name)).size).toBe(51)
 expect(registrations.states.reduce((n,s)=>n+s.bev+s.phev,0)).toBe(registrations.national_plugin_count)
 expect(registrations.national_plugin_count).toBe(7454800)
})
it('allocates local fleet estimates consistently without claiming local registrations',()=>{
 const data={...demandFixture,allocation:'population_estimate' as const}
 const left=demandTargets(data,3000,null,false)!,right=demandTargets(data,7000,null,false)!
 expect(left.fleet+right.fleet).toBe(3300)
 expect(left.level2+right.level2).toBeCloseTo(100)
})
it('uses BEVs for fast demand and all plug-ins for the destination target',()=>{
 const a=demandTargets(demandFixture,10000,null,false)!
 const b=demandTargets({...demandFixture,bev:1650,phev:1650},10000,null,false)!
 expect(a.level2).toBe(b.level2);expect(a.fast).toBeGreaterThan(b.fast)
})
it('keeps a travel floor in low-adoption states and distinguishes county miles from ZIP estimates',()=>{
 const data={...demandFixture,state_code:'WV',bev:1,phev:0}
 const state=demandTargets(data,10000,null,false)!
 expect(state.fast).toBeCloseTo(164.06,1)
 expect(state.trafficBasis).toBe('regional_2023')
 const local={...data,allocation:'population_estimate' as const}
 expect(demandTargets(local,1000,null,false)?.fast).toBeCloseTo(state.fast/10)
 expect(demandTargets(local,1000,null,false)?.trafficBasis).toBe('state_2023_proxy')
 expect(demandTargets(local,1000,null,false,'54001')?.trafficBasis).toBe('regional_2023')
})
it('excludes restricted and unknown-access supply instead of applying an invented discount',()=>{
 const supply=emptyPublicSupply()
 const station=processNRELStation({id:1,station_name:'Fixture',latitude:40,longitude:-105,state:'CO',ev_level2_evse_num:10,ev_connector_types:['J1772'],restricted_access:false})
 for(const restriction of [false,true,null])addPublicStation(supply,{...station,restricted_access:restriction})
 expect(supply.all.level2_ports).toBe(10);expect(supply.all.charger_count).toBe(1)
 expect(supply.restricted_stations).toBe(1);expect(supply.unknown_access_stations).toBe(1)
})
it('holds the regional fleet target constant under connector filtering and reduces supply only',()=>{
 const input=scoreFixture();input.public_supply.tesla.level2_ports=10
 const all=calculateRegionalScore(input),selected=calculateRegionalScore(input,10000,{...DEFAULT_SCORE_FILTERS,showCCS:false})
 expect(selected.evidence?.target_level2_ports).toBe(all.evidence?.target_level2_ports)
 expect(selected.score).toBeLessThan(all.score!)
})
it('never changes a score merely because a site adds a new connector family',()=>{
 const input=scoreFixture(50,10);const before=calculateRegionalScore(input).score
 input.public_supply.all.tesla_count=200;input.public_supply.all.ccs_count=300
 expect(calculateRegionalScore(input).score).toBe(before)
})

it('caps fast-port credit in each county before aggregating statewide coverage', () => {
 const county = (fips: string, ports: number) => {
  const capacity = { dcfast_ports: ports }
  return { fips, supply: { all: capacity, tesla: capacity, other: { dcfast_ports: 0 } } }
 }
 const rest = Object.keys(miles.counties).filter(code => code.startsWith('54') && !['54001','54003'].includes(code)).map(code => county(code, 0))
 expect(countyFastCoverage('WV', [county('54001', 1000)])).toBeUndefined()
 const clustered = countyFastCoverage('WV', [...rest, county('54001', 1000), county('54003', 0)])!
 const distributed = countyFastCoverage('WV', [...rest, county('54001', 500), county('54003', 500)])!
 expect(distributed.current.all).toBeGreaterThan(clustered.current.all)
 expect(distributed.current.other).toBe(0)
 const input = scoreFixture()
 input.demand_data.county_fast_coverage = clustered
 expect(calculateRegionalScore(input).score).toBe(50 + Math.floor(50 * clustered.current.all))
})
