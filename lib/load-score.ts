import { resolveScoreLocation } from '@/lib/score-location'
import { calculateRegionalScore, getScoreDataQuality, selectScoreInputs, DEFAULT_SCORE_FILTERS, SCORING_VERSION } from '@/lib/regional-score'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { validateResponse, EVScoreResponseSchema } from '@/lib/api-validation'
import { loadNearbyStations } from '@/lib/nearby-stations'


// Convert score to letter grade
function getGrade(score: number | null): string {
    if (score === null) return 'Unrated'
    if (score >= 90) return 'A+'
    if (score >= 85) return 'A'
    if (score >= 80) return 'A-'
    if (score >= 75) return 'B+'
    if (score >= 70) return 'B'
    if (score >= 65) return 'B-'
    if (score >= 60) return 'C+'
    if (score >= 55) return 'C'
    if (score >= 50) return 'C-'
    if (score >= 45) return 'D+'
    if (score >= 40) return 'D'
    if (score >= 35) return 'D-'
    return 'F'
}

// Helper: Get score message
function getScoreMessage(score: number | null, location: string): string {
    if (score === null) return `There is not enough verified regional data to rate ${location}. Nearby station counts are shown separately.`
    if (score >= 80) {
        return `Excellent! ${location} has outstanding EV charging infrastructure.`
    } else if (score >= 60) {
        return `Good news! ${location} has solid EV charging options.`
    } else if (score >= 40) {
        return `${location} has limited but usable charging infrastructure.`
    } else if (score >= 20) {
        return `${location} has minimal charging infrastructure. Home charging recommended.`
    } else {
        return `${location} has very limited charging infrastructure. Home charging essential.`
    }
}

export async function loadScore(params: URLSearchParams) {
    const resolved = await resolveScoreLocation(params, getSupabaseAdmin)
    const { lat, lng, address, data: regionData, type: regionType } = resolved
    const { score, breakdown, evidence } = calculateRegionalScore(regionData)
    const grade = getGrade(score)
    const chargers = await loadNearbyStations(getSupabaseAdmin(), lat, lng)
    // Deprecated compatibility field: readiness is absolute, not a peer rank.
    const percentile = null

    const location = address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`

    const response = {
        success: true,
        score,
        grade,
        percentile,
        location,
        latitude: lat,
        longitude: lng,
        message: evidence?.summary ?? getScoreMessage(score, location),
        evidence,
        address,
        coordinates: { lat, lng },
        scoring_version: SCORING_VERSION,
        data_quality: getScoreDataQuality(selectScoreInputs(regionData, DEFAULT_SCORE_FILTERS) ?? {}),
        breakdown,
        region: {
            name: resolved.name,
            boundary_year: resolved.boundary_year,
            zips: resolved.zips,
            type: regionType,
            match: resolved.match,
            population: regionData.population ?? null,
            distance: resolved.centerDistance
        },
        chargers,
        nearest_charger_miles: chargers.nearest?.distance ?? null,
        chargers_within_5mi: chargers.within_5_miles
    }

    // Validate response
    const validatedResponse = validateResponse(
        EVScoreResponseSchema,
        response,
        'ev-score'
    )

    const includeBoundary = params.get('include') === 'boundary'
    const body = includeBoundary && resolved.boundary
        ? { ...validatedResponse, boundary: resolved.boundary }
        : validatedResponse
    return body
}
