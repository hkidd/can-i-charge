import { unstable_cache } from 'next/cache'
import { loadScore } from './load-score'
import { SCORING_VERSION } from './regional-score'

// Only the score is shared. Access checks and usage counters run for every publisher request.
export const cachedScore = unstable_cache(
    (query: string) => loadScore(new URLSearchParams(query)),
    ['regional-score', SCORING_VERSION],
    { tags: ['published-scores'], revalidate: 86400 }
)
