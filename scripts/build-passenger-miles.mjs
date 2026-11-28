// Rebuild the compact scoring input from the reviewed EPA FF10 annual activity file.
import { createReadStream } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { createInterface } from 'node:readline'
import { createServer } from 'vite'
const file = process.argv[2]
if (!file) throw new Error('Pass the EPA annual traffic CSV path')
const server = await createServer({configFile:false, server:{middlewareMode:true, hmr:false}})
try {
    const {parseAnnualTraffic, TRAFFIC_SHA256} = await server.ssrLoadModule('/lib/traffic-data.ts')
    const {getStateCodeFromFIPS} = await server.ssrLoadModule('/lib/map-utils.ts')
    const hash = createHash('sha256')
    for await (const chunk of createReadStream(file)) hash.update(chunk)
    if (hash.digest('hex') !== TRAFFIC_SHA256) throw new Error('Unexpected EPA file')
    const lines = createInterface({input:createReadStream(file), crlfDelay:Infinity})
    const observations = await parseAnnualTraffic(lines, 'light_duty')
    const counties = {}, states = {}
    for (const [fips, miles] of observations.counties) {
        const state = getStateCodeFromFIPS(fips.slice(0,2))
        if (!state || state === 'PR') continue
        counties[fips] = Math.round(miles)
        states[state] = (states[state] ?? 0) + counties[fips]
    }
    if (Object.keys(states).length !== 51) throw new Error('Incomplete state coverage')
    const national = Object.values(states).reduce((total, miles) => total + miles, 0)
    await writeFile('data/passenger-miles-2023.json', JSON.stringify({source_sha256:TRAFFIC_SHA256, national, states, counties},null,2)+'\n')
} finally {
    await server.close()
}
