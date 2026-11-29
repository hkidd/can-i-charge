import type { Metadata } from 'next'
import Header from '@/components/Header'
import Examples from './Examples'

export const metadata: Metadata = {
    title: 'API & widget examples | Can I Charge?',
    description: 'Try an EV readiness widget and see how to request the same score in your app.',
}

export default function ExamplesPage() {
    return (
        <div className='scrollable-page min-h-screen bg-slate-950 text-white'>
            <Header currentPage='launch' showAnimations={false} />
            <main className='mx-auto max-w-5xl px-5 pb-20 pt-32'>
                <h1 className='text-4xl font-bold tracking-tight sm:text-5xl'>API &amp; widget examples</h1>
                <p className='mt-4 max-w-2xl text-lg leading-relaxed text-slate-300'>
                    Add a charging score to a website, or use the same data in your own app.
                    Choose a place below to try its live score.
                </p>
                <Examples />
                <p className='mt-12 border-t border-slate-700 pt-6 text-slate-300'>
                    Pricing and signup details will be announced here.
                </p>
            </main>
        </div>
    )
}
