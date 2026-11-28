import { expect, it } from 'vitest'
import { addRoadAccess, emptyRoadAccess, roadDailyVehicles, sampleRoad, TravelStationIndex } from '@/lib/road-access'
import type { TravelStation } from '@/lib/travel-readiness'
const road={facility_type:'2',sectionlength:'10',aadt:'100',aadt_single_unit:'10',aadt_combination:'20',line:{type:'LineString',coordinates:[[-80,40],[-79.81,40]]}}
const station:TravelStation={id:1,latitude:40,longitude:-80,state:'PA',reported:4,minimum:4,maximum:4,power_known:4}
it('weights road importance by observed AADT and keeps missing values unknown',()=>{
 expect(roadDailyVehicles(road)).toBe(100)
 expect(roadDailyVehicles({...road,aadt:undefined})).toBeNull()
 expect(roadDailyVehicles({...road,aadt:'-20'})).toBeNull()
})
it('conserves reported road miles with bounded sample spacing',()=>{
 const samples=sampleRoad(road).samples
 expect(samples.length).toBeGreaterThan(1)
 expect(samples.reduce((n,s)=>n+s.miles,0)).toBeCloseTo(10)
 expect(samples.every(s=>s.half_step_miles<=0.5)).toBe(true)
})
it('does not silently drop roads with missing geometry from the denominator',()=>{
 const result=emptyRoadAccess();addRoadAccess(result,{...road,line:undefined},new TravelStationIndex([]))
 expect(result.total_miles).toBe(10);expect(result.covered_miles_maximum).toBe(0);expect(result.valid_traffic_miles).toBe(0)
})
it('allows a neighboring-state charger to serve a road and rejects duplicates',()=>{
 const samples=sampleRoad(road).samples
 expect(new TravelStationIndex([station]).coverage(samples[0])).toEqual([true,true])
 expect(()=>new TravelStationIndex([station,station])).toThrow('Duplicate')
})
it('propagates uncertain power and sample boundary uncertainty',()=>{
 const sample={latitude:40,longitude:-80,miles:1,half_step_miles:0.5,daily_vehicles:10}
 expect(new TravelStationIndex([{...station,minimum:0}]).coverage(sample)).toEqual([false,true])
 expect(new TravelStationIndex([station]).coverage(sample,0)).toEqual([false,true])
 expect(new TravelStationIndex([{...station,maximum:3,minimum:3}]).coverage(sample)).toEqual([false,false])
})
it('handles antimeridian proximity instead of inventing a geographic gap',()=>{
 const index=new TravelStationIndex([{...station,latitude:60,longitude:179.99}])
 expect(index.coverage({latitude:60,longitude:-179.99,miles:0.1,half_step_miles:0.05,daily_vehicles:10})).toEqual([true,true])
})

it('excludes duplicate inventory directions, ramps and unbuilt roads from mileage',()=>{
 for(const facility_type of ['4','5','6','7',undefined]){const result=emptyRoadAccess();addRoadAccess(result,{...road,facility_type},new TravelStationIndex([]));expect(result.total_miles).toBe(0)}
})
