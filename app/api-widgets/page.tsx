import type { Metadata } from 'next'
import Header from '@/components/Header'
import Examples from './Examples'

export const metadata: Metadata = {
    title: 'API & widget examples | Can I Charge?',
    description: 'Try an EV readiness widget and see how to request the same score in your app.',
}

export default function ExamplesPage() {
    return (
        <div className='scrollable-page brand-page min-h-screen text-white'>
            <Header currentPage='launch' />
            <main className='mx-auto max-w-5xl px-5 pb-20 pt-32'>
                <h1 className='text-4xl font-bold tracking-tight sm:text-5xl'>API &amp; widget examples</h1>
                <p className='mt-4 max-w-2xl text-lg leading-relaxed text-stone-300'>
                    Add a charging score to a website, or use the same data in your own app.
                    Choose a place below to try its live score.
                </p>
                <div className="mt-5 flex flex-wrap gap-5">
                    <a className="underline" href="/publisher?use=api">Get a free API key</a>
                    <a className="underline" href="/docs">API guide and code example</a>
                    <a className="underline" href="/pricing">Compare allowances</a>
                </div>
                <Examples />
            </main>
        </div>
    )
}
