// Shared by the SVG atlas, Mapbox layers and their legends.
export const readinessBands = [
    { label: 'Poor', minimum: 0, color: '#a76c56' },
    { label: 'Fair', minimum: 40, color: '#e5b578' },
    { label: 'Good', minimum: 60, color: '#8eaa8e' },
    { label: 'Excellent', minimum: 80, color: '#cbe3bd' }
] as const

export const unratedColor = '#87908c'

const highestFirst = [...readinessBands].reverse()

export function readinessBand(score: number | null) {
    if (score === null) return undefined
    return highestFirst.find(band => score >= band.minimum)
}
