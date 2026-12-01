import { cachedScore } from '@/lib/cached-score'
import { scoreExamples, type ScoreExample } from '@/lib/score-examples'

export const dynamic = 'force-static'
export const revalidate = 86400

export function generateStaticParams() {
    // Each of the five allowed examples is generated on first use and kept across requests.
    return []
}

export async function GET(_: Request, context: RouteContext<'/api/score-examples/[example]'>) {
    const { example } = await context.params
    if (!Object.hasOwn(scoreExamples, example)) return new Response(null, { status: 404 })
    return Response.json(await cachedScore(scoreExamples[example as ScoreExample].query))
}
