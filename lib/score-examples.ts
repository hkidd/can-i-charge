export const scoreExamples = {
    'west-virginia': { label: 'West Virginia · State', query: 'state=WV' },
    california: { label: 'California · State', query: 'state=CA' },
    austin: { label: 'Austin, TX · City', query: 'city=Austin&state=TX' },
    travis: { label: 'Travis County, TX · County', query: 'county=Travis&state=TX' },
    '78701': { label: '78701 · ZIP code', query: 'zip=78701' },
} as const
export type ScoreExample = keyof typeof scoreExamples
