// Call from your server when importing or refreshing a place. Save the returned
// result with the place, then use the saved score when rendering pages.
export async function getReadiness(latitude, longitude, saved, apiKey) {
    const samePlace = saved?.coordinates?.lat === latitude && saved.coordinates.lng === longitude
    if (samePlace && Date.parse(saved.refresh_after) > Date.now()) return saved

    const url = new URL('https://www.canicharge.com/api/ev-score')
    url.search = new URLSearchParams({ lat: String(latitude), lng: String(longitude) }).toString()
    const response = await fetch(url, { headers: { Authorization: 'Bearer ' + apiKey } })
    if (!response.ok) throw new Error('Score lookup failed (HTTP ' + response.status + ')')
    return response.json()
}
