import ScoreExplanation from './ScoreExplanation'
import { X } from 'lucide-react'
import type { MapRegion, RegionLevel } from '@/lib/map-data-loader'
import { applyFiltersToData } from '@/lib/map-utils'
import type { ReadinessEvidence } from '@/lib/charging-demand'
import type { ScoreFilters } from '@/lib/regional-score'

export interface SelectedRegion {
    key: string
    name: string
    level: RegionLevel
    row?: MapRegion
}

const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })

function explainCoverage(evidence: ReadinessEvidence) {
    const { level2_coverage: level2, fast_coverage: fast } = evidence
    if (level2 >= 1 && fast >= 1) return 'Public ports meet both modeled targets.'
    if (fast < level2 && fast < Math.min(1, evidence.fast_ports / evidence.target_fast_ports)) {
        return 'Fast charging falls short in some counties. Extra ports in other counties cannot cover those gaps.'
    }
    if (fast === level2) return 'Both charging types cover the same share of their targets.'
    return (fast < level2 ? 'Fast charging' : 'Level 2 charging') + ' covers the smaller share of its target.'
}

export default function SelectedRegionCard({ selection, filters, onClose }: {
    selection: SelectedRegion; filters: ScoreFilters; onClose: () => void
}) {
    const result = selection.row ? applyFiltersToData([selection.row], filters)[0] : null
    const evidence = result?.evidence
    const score = result?.score
    const row = selection.row
    const location = row?.zip_code ? new URLSearchParams({ zip: row.zip_code })
        : row?.county_name && row.state ? new URLSearchParams({ county: row.county_name, state: row.state })
        : row?.state_name ? new URLSearchParams({ state: row.state_name }) : null
    return <aside className="selected-region" aria-label="Selected area">
        <header><div><small>Selected {selection.level}</small><h2>{selection.name}</h2></div>
            <button type="button" onClick={onClose} aria-label="Clear selected area"><X size={18}/></button></header>
        <div className="selected-score"><span>{filters.opportunityMode ? 'Projected 2030 gap' : 'Current readiness'}</span>
            <strong>{score == null ? 'Unrated' : filters.opportunityMode ? score + '%' : score + ' / 100'}</strong></div>
        {evidence && <p>{explainCoverage(evidence)}</p>}
        {evidence && <table><caption className="sr-only">Public ports and estimated targets</caption>
            <thead><tr><th scope="col">Charging type</th><th scope="col">Ports</th><th scope="col">Target</th></tr></thead>
            <tbody>
                <tr><th scope="row">Level 2</th><td>{number.format(evidence.level2_ports)}</td><td>{number.format(evidence.target_level2_ports)}</td></tr>
                <tr><th scope="row">DC fast</th><td>{number.format(evidence.fast_ports)}</td><td>{number.format(evidence.target_fast_ports)}</td></tr>
            </tbody>
        </table>}
        {result?.data_quality.message && <p>{result.data_quality.message}</p>}
        {evidence ? <details><summary>How this score was calculated</summary><ScoreExplanation evidence={evidence}/></details> :
            !result?.data_quality.message && <p>There isn’t enough data to rate this area.</p>}
        {result?.filtered_charger_count != null && <small>{number.format(result.filtered_charger_count)} open-access {filters.usePortWeighting ? 'ports' : 'sites'} with these filters</small>}
        {location && <a className="mt-2 block underline" href={'/publisher?' + location}>Embed current readiness for this area</a>}
    </aside>
}
