import { DEMAND_MODEL, type ReadinessEvidence } from '@/lib/charging-demand'

const format = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 1 })

export default function ScoreExplanation({ evidence: e }: { evidence: ReadinessEvidence }) {
    const future = e.horizon === '2030_scenario'
    const fleet = Math.round(future ? e.scenario_plugin_vehicles : e.estimated_plugin_vehicles)
    const limitedByLocation = e.fast_coverage < Math.min(1, e.fast_ports / e.target_fast_ports)
    return <dl className="score-explanation">
        <dt>Level 2 charging</dt>
        <dd>{format(e.level2_ports)} reported ports against a target of {format(e.target_level2_ports)}. Earned {Math.floor(e.level2_coverage * DEMAND_MODEL.destination_weight)}/50 points.</dd>
        <dt>Fast charging</dt>
        <dd>{format(e.fast_ports)} reported ports against a target of {format(e.target_fast_ports)}. Earned {Math.floor(e.fast_coverage * DEMAND_MODEL.fast_weight)}/50 points.
            {limitedByLocation && ' Some counties fall short even with extra ports elsewhere.'}</dd>
        <dt>Estimated demand</dt>
        <dd>{fleet.toLocaleString('en-US')} plug-in vehicles {future ? 'in the 2030 scenario' : 'in the area'}, based on {e.registration_year} state registrations{e.fleet_basis === 'population_estimate' ? ' and the area’s share of the state population' : ''}.
            {' '}{e.traffic_basis === 'regional_2023' ? 'Regional traffic informs the fast-charging target.' : e.traffic_basis === 'state_2023_proxy' ? 'Local traffic is estimated from statewide mileage.' : 'Traffic data is unavailable, so demand uses the vehicle estimate alone.'}</dd>
        <dt>{future ? 'Projected gap' : 'Overall score'}</dt>
        <dd>Each charging type earns up to 50 points for meeting its target. {future ? 'Subtract the two point totals from 100 to get the projected gap. A smaller gap means more of the target is covered.' : 'The two point totals add up to the readiness score.'}</dd>
    </dl>
}
