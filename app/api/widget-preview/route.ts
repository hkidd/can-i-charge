import { NextRequest } from 'next/server'
import { allowSearch } from '@/lib/allow-map-search'
import { widgetLocation } from '@/lib/widget-setup'
import { widgetPayload } from '@/lib/widget-payload'
import { scoreError } from '@/lib/score-error'

export async function GET(request: NextRequest) {
    if (request.headers.get('sec-fetch-site') === 'cross-site') return new Response(null, { status: 403 })
    const location = widgetLocation(request.nextUrl.searchParams)
    if (!location.size) return Response.json({ error: 'Choose a location' }, { status: 400 })
    try {
        if (!await allowSearch(request)) return Response.json({ error: 'Try again in a minute' }, { status: 429 })
        location.sort()
        return Response.json(await widgetPayload(location.toString()))
    } catch (error) { return scoreError(error, 'api.widget-preview') }
}
