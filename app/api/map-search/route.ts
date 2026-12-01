import { NextRequest } from 'next/server'
import { loadScore } from '@/lib/load-score'
import { scoreError } from '@/lib/score-error'
import { allowSearch } from '@/lib/allow-map-search'

export async function GET(request: NextRequest) {
    const params = request.nextUrl.searchParams
    const city = params.has('city') && params.has('state')
    const allowed = city ? ['city', 'state', 'include'] : ['lat', 'lng', 'address']
    if ((!city && !(params.has('lat') && params.has('lng'))) || [...params.keys()].some(key => !allowed.includes(key)))
        return Response.json({ error: 'Select a city or a point on the map' }, { status: 400 })
    try {
        if (!await allowSearch(request)) return Response.json({ error: 'Try again in a minute' }, { status: 429 })
        const result = await loadScore(params)
        const { location, address, coordinates, region, score, evidence, data_quality, chargers, message } = result
        return Response.json({ location, address, coordinates, region: { name: region.name }, score, evidence,
            data_quality, chargers, message, boundary: 'boundary' in result ? result.boundary : undefined })
    } catch (error) {
        return scoreError(error, 'api.map-search')
    }
}
