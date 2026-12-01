import { calculateRegionalScore } from '@/lib/regional-score'
import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function GET(request: Request) {
    try {
        const { data, error } = await supabase
            .from('state_level_data')
            .select('state_name, population, public_supply, demand_data')

        if (error) {
            console.error('Error fetching state data:', error)
            return NextResponse.json({ error: 'Failed to fetch state data' }, { status: 500 })
        }

        const showAll = new URL(request.url).searchParams.get('scope') === 'all'
        const rankings = (data ?? []).flatMap(state => {
            const { score, evidence } = calculateRegionalScore(state)
            return score === null ? [] : [{ state: state.state_name as string, score,
                ...(showAll && evidence ? { level2Ports: evidence.level2_ports, fastPorts: evidence.fast_ports } : {}) }]
        }).sort((left, right) => right.score - left.score || left.state.localeCompare(right.state))

        const rows = showAll ? rankings : rankings.slice(0, 10)

        return NextResponse.json(rows.map((state, index) => ({ rank: index + 1, ...state })))
    } catch (error) {
        console.error('Error:', error)
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
