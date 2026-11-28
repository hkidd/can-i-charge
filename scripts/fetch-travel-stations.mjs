// Local, read-only source capture. Does not run the production ingest or publish.
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { parse } from 'dotenv'
const out=process.argv.find(a=>a.startsWith('--out='))?.slice(6)
if(!out)throw Error('Supply --out=PATH for the local cache')
const envFile=process.argv.find(a=>a.startsWith('--env='))?.slice(6)??'.env.local'
const env={...parse(await readFile(envFile)),...process.env}
const key=env.NLR_API_KEY||env.NREL_API_KEY
if(!key)throw Error('Station provider API key is missing')
const source='https://developer.nlr.gov/api/alt-fuel-stations/v1.json'
const url=new URL(source)
url.search=new URLSearchParams({api_key:key,fuel_type:'ELEC',status:'E',access:'public',country:'US',ev_charging_level:'dc_fast',limit:'all'}).toString()
const response=await fetch(url,{signal:AbortSignal.timeout(180000)})
if(!response.ok)throw Error('Station source HTTP '+response.status)
const text=await response.text()
const data=JSON.parse(text)
if(!Array.isArray(data.fuel_stations)||data.fuel_stations.length!==data.total_results||data.total_results<10000)throw Error('Incomplete national DC station source')
await mkdir(out,{recursive:true})
await writeFile(out+'/dc-stations.json',JSON.stringify({source,retrieved_at:new Date().toISOString(),sha256:createHash('sha256').update(text).digest('hex'),stations_sha256:createHash('sha256').update(JSON.stringify(data.fuel_stations)).digest('hex'),total_results:data.total_results,stations:data.fuel_stations}))
console.log(JSON.stringify({stations:data.total_results,output:out+'/dc-stations.json'}))
