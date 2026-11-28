import type { Metadata } from 'next'
import { Zap } from 'lucide-react'
import Header from '@/components/Header'
import { Button } from '@/components/landing'

export const metadata: Metadata = {
    title: 'API & widgets — coming soon | Can I Charge?',
    description: 'API access and embeddable EV readiness scores are in development. Explore the free charging readiness map today.',
    robots: { index: false, follow: true }
}

export default function ComingSoonPage() {
    return (
        <div className='scrollable-page bg-[#030712]'>
            <Header currentPage='launch' theme='dark' showAnimations={false} />
            <main className='flex min-h-[100dvh] items-center px-6 pt-28 pb-16 md:pt-32 md:pb-24'>
                <div className='mx-auto w-full max-w-3xl'>
                    <div className='mb-8 flex h-14 w-14 items-center justify-center rounded-xl bg-blue-600' aria-hidden='true'>
                        <Zap className='h-7 w-7 text-white' />
                    </div>
                    <h1 className='max-w-2xl text-4xl md:text-6xl font-bold tracking-tight leading-tight text-white'>
                        API and widgets are coming soon
                    </h1>
                    <p className='mt-6 max-w-2xl text-lg md:text-xl leading-relaxed text-slate-300'>
                        We’re developing embeddable readiness scores and API access for other
                        websites and apps. Integrations are not open for signup yet.
                    </p>
                    <div className='mt-10 border-t border-white/15 pt-8'>
                        <h2 className='text-xl font-semibold text-white'>The free map is ready to explore</h2>
                        <p className='mt-3 max-w-xl leading-relaxed text-slate-300'>
                            Compare current charging provision and the modeled 2030 gap
                            across states, counties, and ZIP codes. No account required.
                        </p>
                        <div className='mt-6 flex flex-col sm:flex-row items-start gap-4'>
                            <Button href='/explore'>Explore the map</Button>
                            <Button href='/methodology' variant='secondary'>How scores work</Button>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    )
}
