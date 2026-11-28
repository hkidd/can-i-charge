// Offline evaluation only. No migrations, writes, scoring overrides or publication.
import { readFile, writeFile } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import { createServer } from 'vite'
import { createHash } from 'node:crypto'
const arg=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.slice(name.length+3)
const cache=arg('cache'),trafficFile=arg('traffic'),statesFile=arg('states'),out=arg('out')
if(!cache||!trafficFile||!statesFile||!out)throw Error('Supply --cache=PATH --traffic=EPA_CSV --states=STATE_SNAPSHOT_JSON --out=REPORT_JSON')
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:'custom'})
try{
 const {travelStation,calculateTravelReadiness,travelDemand,combineReadiness}=await server.ssrLoadModule('/lib/travel-readiness.ts')
 const {TravelStationIndex,emptyRoadAccess,addRoadAccess}=await server.ssrLoadModule('/lib/road-access.ts')
 const {parseAnnualTraffic,TRAFFIC_SHA256}=await server.ssrLoadModule('/lib/traffic-data.ts')
 const {getStateCodeFromFIPS}=await server.ssrLoadModule('/lib/map-utils.ts')
 const {US_STATES}=await server.ssrLoadModule('/lib/us-states.ts')
 const {calculateRegionalScore,DEFAULT_SCORE_FILTERS}=await server.ssrLoadModule('/lib/regional-score.ts')
 const hash=createHash('sha256');for await(const chunk of createReadStream(trafficFile))hash.update(chunk)
 if(hash.digest('hex')!==TRAFFIC_SHA256)throw Error('EPA source checksum differs from reviewed data')
 const observed=await parseAnnualTraffic(createInterface({input:createReadStream(trafficFile),crlfDelay:Infinity}),'light_duty')
 const trafficByState=new Map()
 for(const[fips,miles]of observed.counties){const code=getStateCodeFromFIPS(fips.slice(0,2));if(code)trafficByState.set(code,(trafficByState.get(code)??0)+miles)}
 if(trafficByState.size!==51)throw Error('National traffic baseline requires all 51 states/DC')
 const nationalMiles=[...trafficByState.values()].reduce((a,b)=>a+b,0)
 const baseline=JSON.parse(await readFile('data/ev-registrations-2025.json','utf8'))
 const nationalBevs=baseline.states.reduce((sum,row)=>sum+row.bev,0)
 const stationSource=JSON.parse(await readFile(cache+'/dc-stations.json','utf8'))
 if(stationSource.stations.length!==stationSource.total_results||createHash('sha256').update(JSON.stringify(stationSource.stations)).digest('hex')!==stationSource.stations_sha256)throw Error('Station snapshot count/checksum mismatch')
 const stations=stationSource.stations.map(s=>travelStation(s)).filter(Boolean)
 const index=new TravelStationIndex(stations)
 const published=JSON.parse(await readFile(statesFile,'utf8')).data
 const rows=[]
 for(const state of US_STATES){
  const registration=baseline.states.find(r=>r.state_name===state.name)
  const input={local_bevs:registration.bev,national_bevs:nationalBevs,annual_light_duty_miles:trafficByState.get(state.code),national_annual_light_duty_miles:nationalMiles,traffic_complete:true}
  const local=stations.filter(s=>s.state===state.code)
  const supply=local.reduce((sum,s)=>({reported:sum.reported+s.reported,minimum:sum.minimum+s.minimum,maximum:sum.maximum+s.maximum,power_known:sum.power_known+s.power_known}),{reported:0,minimum:0,maximum:0,power_known:0})
  let access=null,source=null
  // Files use numeric state FIPS, discovered through the existing crosswalk.
  for(let fips=1;fips<60;fips++)if(getStateCodeFromFIPS(String(fips).padStart(2,'0'))===state.code){
   const path=cache+'/roads-'+fips+'.jsonl'
   try{source=JSON.parse(await readFile(path+'.meta.json','utf8'))}catch{break}
   access=emptyRoadAccess();let count=0;const digest=createHash('sha256'),ids=new Set()
   for await(const line of createInterface({input:createReadStream(path),crlfDelay:Infinity})){
    digest.update(line+'\n');const road=JSON.parse(line);if(Number(road.stateid)!==fips||![1,2,3].includes(Number(road.f_system)))throw Error('Unexpected road jurisdiction/class');const id=road.shapeid+'|'+road.route_id+'|'+road.begin_point+'|'+road.end_point
    if(ids.has(id))throw Error('Duplicate road section in '+state.name)
    ids.add(id);addRoadAccess(access,road,index);count++
   }
   if(count!==source.rows||digest.digest('hex')!==source.sha256)throw Error('Road source completeness/checksum failed for '+state.name)
   console.log(JSON.stringify({state:state.code,road_sections:count}));break
  }
  const community=published.find(r=>r.state_name===state.name)
  const current=calculateTravelReadiness(input,supply,access),future=calculateTravelReadiness(input,supply,access,true)
  const oldFuture=community?calculateRegionalScore(community,community.population,{...DEFAULT_SCORE_FILTERS,opportunityMode:true}).score:null
  rows.push({state:state.name,old_score:community?.ev_infrastructure_score??null,
   supply,traffic:input,traffic_demand:travelDemand(input),road_source:source,road_access:access,current,future,
   combined_current:combineReadiness(community?.ev_infrastructure_score??null,current),
   combined_future:combineReadiness(oldFuture===null?null:100-oldFuture,future)})
 }
 const report={model:'travel-readiness-candidate-v1',generated_at:new Date().toISOString(),production_changed:false,
  station_source:{retrieved_at:stationSource.retrieved_at,stations:stationSource.total_results},national_light_duty_miles:nationalMiles,national_bevs:nationalBevs,
  limitations:['Uniform national EV traffic exposure is a proxy, not measured visiting EVs.','Road coverage currently uses straight-line proximity, not routed driving access.','Power ratings are nameplate, not observed simultaneous power or uptime.','Geographic traffic weighting uses all-vehicle AADT; capacity targets use EPA light-duty miles.','NHTS OD flows have not been route-assigned and are not claimed as through-traffic measurements.','Community provision uses the retained published snapshot; the source captures are not an atomic publication.'],rows}
 await writeFile(out,JSON.stringify(report,null,2))
 console.log(JSON.stringify({states:rows.length,states_with_road_inputs:rows.filter(r=>r.road_access).length,examples:rows.filter(r=>['Arkansas','West Virginia','California'].includes(r.state)).map(r=>({state:r.state,old:r.old_score,current_range:r.current.estimated_score_range,future_gap_range:r.future.estimated_score_range,traffic_target:r.traffic_demand.target_fast_ports,supply:r.supply,road_access:r.road_access,reason:r.current.reason}))},null,2))
}finally{await server.close()}
