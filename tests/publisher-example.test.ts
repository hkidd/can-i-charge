import { getReadiness } from '../public/examples/ev-readiness.mjs'
import { expect, it, vi } from 'vitest'

it('serves saved scores until expiry and fetches again when a place moves', async () => {
    const saved = { score: 0, coordinates: { lat: 30, lng: -97 }, refresh_after: new Date(Date.now() + 3600000).toISOString() }
    const fetch = vi.fn(async () => Response.json(saved))
    vi.stubGlobal('fetch', fetch)
    try {
        for (let view = 0; view < 10; view++) expect(await getReadiness(30,-97,saved,'fixture')).toEqual(saved)
        expect(fetch).not.toHaveBeenCalled()
        await getReadiness(31,-97,saved,'fixture')
        await getReadiness(30,-97,{ ...saved, refresh_after: '2000-01-01' },'fixture')
        expect(fetch).toHaveBeenCalledTimes(2)
    } finally { vi.unstubAllGlobals() }
})
