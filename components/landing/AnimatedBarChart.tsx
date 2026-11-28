interface StateRanking {
    state: string
    score: number
}

interface AnimatedBarChartProps {
    data: StateRanking[]
}

export default function AnimatedBarChart({ data }: AnimatedBarChartProps) {
    return (
        <ol className='space-y-5' aria-label='Current state readiness scores'>
            {data.map(item => (
                <li key={item.state}>
                    <div className='flex items-baseline justify-between gap-4 mb-2'>
                        <span className='min-w-0 font-medium text-white'>{item.state}</span>
                        <span className='shrink-0 tabular-nums text-white'>
                            <strong>{item.score}</strong><span className='text-blue-100'> / 100</span>
                        </span>
                    </div>
                    <div role='meter' aria-label={`${item.state} current readiness`}
                        aria-valuemin={0} aria-valuemax={100} aria-valuenow={item.score}
                        className='h-2 bg-white/15 rounded-full overflow-hidden'>
                        <div className='h-full rounded-full bg-blue-200' style={{ width: `${item.score}%` }} />
                    </div>
                </li>
            ))}
        </ol>
    )
}
