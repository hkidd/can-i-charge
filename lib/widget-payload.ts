import { cachedScore } from './cached-score'

export async function widgetPayload(query: string) {
    const result = await cachedScore(query)
    const { score, location, data_quality, evidence, breakdown, message, region, chargers, nearest_charger_miles } = result
    return { score, location, data_quality, evidence, breakdown, message, nearest_charger_miles,
        region: { type: region.type, match: region.match, zips: region.zips },
        chargers: { within_5_miles: chargers.within_5_miles, nearest: chargers.nearest && { name: chargers.nearest.name } } }
}
