'use client'

import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { useReducedMotionPreference } from '@/lib/use-reduced-motion'
import { Car, Zap, Building2, MapPin, Gauge } from 'lucide-react'
import {
    AnimatedSection,
    AnimatedCounter,
    AnimatedText,
    Button,
    USMapDots,
    AnimatedBarChart
} from '@/components/landing'
import EVScoreWidget, { ScoreData } from '@/components/EVScoreWidget'
import Header from '@/components/Header'
import AddressSearch from '@/components/AddressSearch'

// Illustrative preview data, never presented as a live location result.
const DEMO_SCORE_DATA: ScoreData = {
    score: 78,
    grade: 'B+',
    percentile: null,
    message: 'Illustrative readiness score',
    location: 'Example location',
    breakdown: {
        nearby_chargers: 63,
        fast_charging: 15,
        network_diversity: 0,
        charging_density: 0
    },
    chargers: {
        within_5_miles: 47,
        dcfast_count: 12,
        dcfast_within_5_miles: 12,
        nearest: {
            name: 'Example charging station',
            distance: 0.3
        }
    },
    nearest_charger_miles: 0.3
}

// Section theme configurations - Electric Blue palette with bold color blocking
const SECTION_THEMES = {
    hero: { bg: '#030712', text: 'white', navBg: 'rgba(3, 7, 18, 0.9)' },
    stats: { bg: '#ffffff', text: 'dark', navBg: 'rgba(255, 255, 255, 0.9)' },
    useCases: { bg: '#047857', text: 'white', navBg: 'rgba(4, 120, 87, 0.95)' }, // Emerald
    factors: { bg: '#1e293b', text: 'white', navBg: 'rgba(30, 41, 59, 0.9)' }, // Dark slate
    rankings: { bg: '#1e40af', text: 'white', navBg: 'rgba(30, 64, 175, 0.9)' }, // Bold blue
    widget: { bg: '#0f172a', text: 'white', navBg: 'rgba(15, 23, 42, 0.9)' }, // Darker slate
    cta: { bg: '#fafafa', text: 'dark', navBg: 'rgba(250, 250, 250, 0.9)' } // Subtle off-white
}

export default function LandingPage() {
    const reduceMotion = useReducedMotionPreference()
    const [scoreResult, setScoreResult] = useState<ScoreData | null>(null)
    const resultRef = useRef<HTMLDivElement>(null)
    const [topStates, setTopStates] = useState<
        { state: string; score: number }[]
    >([])
    const [statesStatus, setStatesStatus] = useState<'loading' | 'ready' | 'error'>('loading')
    const [statesAttempt, setStatesAttempt] = useState(0)
    const [currentSection, setCurrentSection] =
        useState<keyof typeof SECTION_THEMES>('hero')

    // Track which section is in view using Intersection Observer
    useEffect(() => {
        const sectionElements = document.querySelectorAll(
            'section[data-section]'
        )

        // Create observer that triggers when section crosses the top of viewport
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    // When a section enters from below (scrolling down) or is intersecting
                    if (entry.isIntersecting) {
                        const sectionId = entry.target.getAttribute(
                            'data-section'
                        ) as keyof typeof SECTION_THEMES
                        if (sectionId) {
                            setCurrentSection(sectionId)
                        }
                    }
                })
            },
            {
                // Trigger when element crosses 10% from top of viewport
                rootMargin: '-10% 0px -85% 0px',
                threshold: 0
            }
        )

        sectionElements.forEach((section) => observer.observe(section))

        return () => observer.disconnect()
    }, [])

    // Update theme-color meta tag for Safari browser chrome
    useEffect(() => {
        // Solid colors for theme-color (Safari doesn't support rgba)
        const solidColors: Record<keyof typeof SECTION_THEMES, string> = {
            hero: '#030712',
            stats: '#ffffff',
            useCases: '#047857',
            factors: '#1e293b',
            rankings: '#1e40af',
            widget: '#0f172a',
            cta: '#fafafa'
        }

        const color = solidColors[currentSection]

        // Next.js owns this metadata node. Update it without removing React's DOM.
        const existingMeta = document.querySelector('meta[name="theme-color"]')
        if (existingMeta) {
            existingMeta.setAttribute('content', color)
            return
        }

        const newMeta = document.createElement('meta')
        newMeta.name = 'theme-color'
        newMeta.content = color
        document.head.appendChild(newMeta)
        return () => newMeta.remove()
    }, [currentSection])

    useEffect(() => {
        const controller = new AbortController()
        let active = true
        const timer = setTimeout(() => controller.abort(), 10000)
        async function fetchTopStates() {
            try {
                const response = await fetch('/api/top-states', { signal: controller.signal })
                if (!response.ok) throw new Error('State comparison unavailable')
                const rows: unknown = await response.json()
                if (!Array.isArray(rows)) throw new Error('Invalid state comparison')
                const valid = rows.filter((row): row is { state: string; score: number } =>
                    row !== null && typeof row === 'object' &&
                    typeof row.state === 'string' && Number.isFinite(row.score) &&
                    row.score >= 0 && row.score <= 100)
                if (!valid.length) throw new Error('No state comparison available')
                if (active) { setTopStates(valid.slice(0, 8)); setStatesStatus('ready') }
            } catch {
                if (active) setStatesStatus('error')
            } finally { clearTimeout(timer) }
        }
        void fetchTopStates()
        return () => { active = false; clearTimeout(timer); controller.abort() }
    }, [statesAttempt])

    const handleScoreResult = (data: ScoreData) => setScoreResult(data)

    useEffect(() => {
        if (!scoreResult) return
        resultRef.current?.focus({ preventScroll: true })
        resultRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
    }, [scoreResult])

    return (
        <>
            <style jsx global>{`
                html,
                body {
                    overflow-x: hidden !important;
                    overflow-y: auto !important;
                    scroll-behavior: smooth;
                }
                .scrollbar-hide {
                    -ms-overflow-style: none;
                    scrollbar-width: none;
                }
                .scrollbar-hide::-webkit-scrollbar {
                    display: none;
                }
            `}</style>

            <div className='text-foreground'>
                {/* Navigation - Dynamic color based on section */}
                <Header
                    currentPage='home'
                    theme={
                        SECTION_THEMES[currentSection].text === 'dark'
                            ? 'light'
                            : 'dark'
                    }
                    navBg={SECTION_THEMES[currentSection].navBg}
                    borderColor={
                        SECTION_THEMES[currentSection].text === 'dark'
                            ? 'rgba(0,0,0,0.05)'
                            : 'rgba(255,255,255,0.05)'
                    }
                />

                <main>
                {/* Hero Section - Dark */}
                <section
                    data-section='hero'
                    className='relative min-h-[100dvh] flex items-center justify-center px-6 pt-28 pb-16 md:pt-32 md:pb-24 bg-[#030712]'
                >
                    {/* US Map visualization in background */}
                    <USMapDots />

                    <div className='relative z-10 w-full min-w-0 max-w-4xl mx-auto text-center'>
                        <AnimatedText
                            text='Is your area EV ready?'
                            as='h1'
                            animation='words'
                            className='text-5xl md:text-7xl font-bold tracking-tight mb-6'
                            highlightWords={['EV', 'ready']}
                        />

                        <AnimatedSection delay={0.4}>
                            <p className='text-xl md:text-2xl text-white/75 mb-10 max-w-2xl mx-auto'>
                                See how reported public charging ports compare
                                with estimated EV demand, today and in a 2030
                                planning scenario.
                            </p>
                        </AnimatedSection>

                        <AnimatedSection delay={0.6}>
                            <AddressSearch
                                variant='hero'
                                showButton={true}
                                buttonText='Get Score'
                                showAnimatedPlaceholder={!reduceMotion}
                                showScoreCard={false}
                                onScoreResult={handleScoreResult}
                                className='mb-8'
                            />
                        </AnimatedSection>

                        <p className='text-sm text-white/70 leading-relaxed mb-8'>
                            Current readiness: 0–100. Higher means more of the modeled target is met.{' '}
                            <a href='/methodology' className='underline underline-offset-4 text-blue-300 hover:text-white'>How scores work</a>
                        </p>

                        {scoreResult && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ duration: reduceMotion ? 0 : 0.2 }}
                                ref={resultRef}
                                tabIndex={-1}
                                className='mx-auto w-full max-w-md scroll-mt-24 [&>div]:max-w-full'
                                role='region'
                                aria-label='Readiness result'
                                aria-live='polite'
                            >
                                <EVScoreWidget
                                    demoData={scoreResult}
                                    size='detailed'
                                    theme='glass'
                                    showBreakdown={true}
                                    showBranding={false}
                                />
                            </motion.div>
                        )}
                    </div>
                </section>

                {/* Stats Section - Clean White */}
                <section
                    data-section='stats'
                    className='py-16 md:py-24 px-6 bg-white'
                >
                    <div className='max-w-6xl mx-auto w-full'>
                        <AnimatedSection className='text-center mb-16'>
                            <h2 className='text-4xl md:text-6xl font-bold mb-4 text-gray-900'>
                                <span className='text-blue-600'>
                                    Real data.
                                </span>{' '}
                                Real coverage.
                            </h2>
                            <p className='text-xl text-gray-600'>
                                Aggregated from the National Renewable Energy
                                Laboratory
                            </p>
                        </AnimatedSection>

                        <div className='grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-8 lg:gap-12'>
                            {[
                                {
                                    value: 84000,
                                    suffix: '+',
                                    label: 'Charging Stations',
                                    color: '#2563eb'
                                },
                                {
                                    value: 33000,
                                    suffix: '+',
                                    label: 'ZIP Codes Scored',
                                    color: '#0891b2'
                                },
                                {
                                    value: 3100,
                                    suffix: '+',
                                    label: 'Counties Analyzed',
                                    color: '#059669'
                                }
                            ].map((stat, i) => (
                                <AnimatedSection key={i} delay={i * 0.15}>
                                    <div className='text-center min-w-0 px-2'>
                                        <div
                                            className='text-4xl sm:text-5xl md:text-5xl lg:text-6xl xl:text-7xl font-bold tabular-nums whitespace-nowrap mb-4'
                                            style={{ color: stat.color }}
                                        >
                                            <AnimatedCounter
                                                target={stat.value}
                                                suffix={stat.suffix}
                                            />
                                        </div>
                                        <div className='text-gray-600 text-lg font-medium'>
                                            {stat.label}
                                        </div>
                                    </div>
                                </AnimatedSection>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Use Cases Section - Emerald */}
                <section
                    data-section='useCases'
                    className='py-16 md:py-24 px-6 bg-[#047857]'
                >
                    <div className='max-w-5xl mx-auto w-full'>
                        <AnimatedSection className='text-center mb-16'>
                            <h2 className='text-4xl md:text-6xl font-bold mb-4 text-white'>
                                Built for the EV ecosystem
                            </h2>
                            <p className='text-xl text-emerald-100'>
                                From daily drivers to infrastructure planners
                            </p>
                        </AnimatedSection>

                        <div className='grid grid-cols-1 md:grid-cols-3 gap-12'>
                            {[
                                {
                                    icon: Car,
                                    title: 'EV Owners',
                                    description:
                                        'Know the charging landscape before you move, travel, or buy.'
                                },
                                {
                                    icon: Zap,
                                    title: 'Operators',
                                    description:
                                        'Compare current provision and modeled 2030 gaps before investigating a site.'
                                },
                                {
                                    icon: Building2,
                                    title: 'Real Estate',
                                    description:
                                        'Understand an area’s public charging provision alongside local property research.'
                                }
                            ].map((item, i) => (
                                <AnimatedSection key={i} delay={i * 0.15}>
                                    <motion.div
                                        className='text-center group'
                                        whileHover={{ y: -8 }}
                                        transition={{
                                            type: 'spring',
                                            stiffness: 300
                                        }}
                                    >
                                        <div className='w-20 h-20 mx-auto mb-6 rounded-2xl bg-white/10 flex items-center justify-center group-hover:bg-white/20 transition-colors'>
                                            <item.icon
                                                className='w-10 h-10 text-white'
                                                strokeWidth={1.5}
                                            />
                                        </div>
                                        <h3 className='text-2xl font-bold text-white mb-3'>
                                            {item.title}
                                        </h3>
                                        <p className='text-emerald-50 leading-relaxed'>
                                            {item.description}
                                        </p>
                                    </motion.div>
                                </AnimatedSection>
                            ))}
                        </div>
                    </div>
                </section>

                {/* How It Works Section - Dark Slate */}
                <section
                    data-section='factors'
                    className='py-16 md:py-24 px-6 bg-[#1e293b]'
                >
                    <div className='max-w-6xl mx-auto w-full'>
                        <AnimatedSection className='text-center mb-16'>
                            <h2 className='text-4xl md:text-6xl font-bold mb-4 text-white'>
                                Supply. Demand. Readiness.
                            </h2>
                            <p className='text-xl text-slate-400 max-w-2xl mx-auto'>
                                Reported public ports compared with fleet-based
                                charging targets
                            </p>
                        </AnimatedSection>

                        <div className='grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-12'>
                            {[
                                {
                                    icon: MapPin,
                                    title: 'Demand',
                                    subtitle: 'Registered or estimated EV fleet',
                                    color: '#10b981'
                                },
                                {
                                    icon: Zap,
                                    title: 'Level 2',
                                    subtitle: 'Destination charging target',
                                    color: '#06b6d4'
                                },
                                {
                                    icon: Building2,
                                    title: 'Fast Charging',
                                    subtitle: 'BEV fast-charging target',
                                    color: '#3b82f6'
                                },
                                {
                                    icon: Gauge,
                                    title: '2030 Scenario',
                                    subtitle: 'Projected provision gap',
                                    color: '#8b5cf6'
                                }
                            ].map((factor, i) => (
                                <AnimatedSection key={i} delay={i * 0.1}>
                                    <motion.div
                                        className='text-center'
                                        whileHover={{ y: -4 }}
                                        transition={{
                                            type: 'spring',
                                            stiffness: 300
                                        }}
                                    >
                                        <div
                                            className='w-16 h-16 md:w-20 md:h-20 rounded-2xl flex items-center justify-center mx-auto mb-5'
                                            style={{
                                                backgroundColor: `${factor.color}20`
                                            }}
                                        >
                                            <factor.icon
                                                className='w-8 h-8 md:w-10 md:h-10'
                                                style={{ color: factor.color }}
                                                strokeWidth={1.5}
                                            />
                                        </div>
                                        <h3 className='text-xl md:text-2xl font-bold text-white mb-1'>
                                            {factor.title}
                                        </h3>
                                        <p className='text-slate-400 text-sm'>
                                            {factor.subtitle}
                                        </p>
                                    </motion.div>
                                </AnimatedSection>
                            ))}
                        </div>
                    </div>
                </section>

                {/* State Rankings Section - Bold Blue */}
                <section
                    data-section='rankings'
                    className='py-16 md:py-24 px-6 bg-[#1e40af]'
                >
                    <div className='max-w-6xl mx-auto w-full'>
                        <div className='grid grid-cols-1 lg:grid-cols-2 gap-16 items-center'>
                            <AnimatedSection direction='left'>
                                <h2 className='text-4xl md:text-5xl font-bold mb-6 text-white'>
                                    Charging provision, state by state
                                </h2>
                                <p className='text-xl text-blue-100 mb-8'>
                                    Each score compares public ports with charging targets
                                    based on the state’s EV fleet. A score of 100 means
                                    both modeled targets are met. These states are shown
                                    in score order; peer rankings do not affect the score.
                                </p>
                                <Button href='/explore' variant='secondary'>Explore Full Map</Button>
                                <a href='/methodology' className='block mt-5 text-blue-100 underline'>How this score works</a>
                            </AnimatedSection>

                            <AnimatedSection direction='right'>
                                <div className='bg-white/10 backdrop-blur-sm rounded-2xl p-6'>
                                    {statesStatus === 'ready' ? <AnimatedBarChart data={topStates} /> :
                                        statesStatus === 'loading' ? <p role='status' className='py-12 text-blue-100'>Loading state scores…</p> :
                                            <div className='py-8 space-y-4'>
                                                <p role='status' className='text-blue-100'>State scores are temporarily unavailable.</p>
                                                <button type='button' className='underline underline-offset-4 text-white' onClick={() => {
                                                    setStatesStatus('loading')
                                                    setStatesAttempt(attempt => attempt + 1)
                                                }}>Try loading scores again</button>
                                                <a href='/explore' className='block text-blue-100 underline'>Explore the map</a>
                                            </div>}

                                </div>
                            </AnimatedSection>
                        </div>
                    </div>
                </section>

                {/* Widget Showcase Section - Dark Slate */}
                <section
                    data-section='widget'
                    className='py-16 md:py-24 px-6 bg-[#0f172a]'
                >
                    <div className='max-w-6xl mx-auto w-full'>
                        <div className='grid grid-cols-1 lg:grid-cols-2 gap-16 items-center'>
                            <AnimatedSection direction='left'>
                                <h2 className='text-4xl md:text-5xl font-bold mb-6 text-white'>
                                    EV readiness on your website
                                </h2>
                                <p className='text-xl text-slate-300 mb-6 leading-relaxed'>
                                    Embeddable scores and API access are in development.
                                    The free map is available now; integrations are coming later.
                                </p>
                                <p className='text-slate-300 mb-8 leading-relaxed'>
                                    This illustrative preview shows how a location score could
                                    appear on your site. It is not a live location result.
                                </p>
                                <Button href='/coming-soon' variant='primary'>
                                    About API &amp; widgets
                                </Button>
                            </AnimatedSection>
                            {/* Widget Preview */}
                            <AnimatedSection direction='right'>
                                <div className='mx-auto w-full max-w-sm'>
                                    <p className='text-sm text-slate-300 mb-4'>Illustrative widget preview</p>
                                    <motion.div
                                        className='[&>div]:max-w-full'
                                        animate={{ y: reduceMotion ? 0 : [0, -8, 0] }}
                                        transition={{
                                            duration: 4,
                                            repeat: reduceMotion ? 0 : Infinity,
                                            ease: 'easeInOut'
                                        }}
                                    >
                                        <EVScoreWidget
                                            demoData={DEMO_SCORE_DATA}
                                            size='standard'
                                            theme='glass'
                                            showBreakdown={false}
                                            showBranding={true}
                                        />
                                    </motion.div>
                                </div>
                            </AnimatedSection>
                        </div>
                    </div>
                </section>
                {/* CTA Section - Simple off-white */}
                <section data-section='cta' className='py-20 md:py-28 px-6 bg-[#fafafa]'>
                    <div className='max-w-4xl mx-auto text-center'>
                        <AnimatedSection>
                            <h2 className='text-4xl md:text-6xl font-bold mb-6 text-gray-900'>
                                Ready to explore?
                            </h2>
                            <p className='text-xl text-gray-600 mb-10 max-w-xl mx-auto'>
                                Discover EV charging infrastructure across the
                                United States.
                            </p>
                            <Button href='/explore' variant='primary' size='lg'>
                                Open the Map
                            </Button>
                        </AnimatedSection>
                    </div>
                </section>
                </main>
                {/* Footer - Clean Gray */}
                <footer className='bg-gray-100 border-t border-gray-200'>
                    <div className='max-w-6xl mx-auto px-6 py-16'>
                        {/* Footer Grid */}
                        <div className='grid grid-cols-2 md:grid-cols-4 gap-8 mb-12'>
                            {/* Brand */}
                            <div className='col-span-2 md:col-span-1'>
                                <div className='flex items-center gap-2.5 mb-4'>
                                    <div className='w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center'>
                                        <Zap
                                            className='w-4 h-4 text-white'
                                            fill='currentColor'
                                            strokeWidth={0}
                                        />
                                    </div>
                                    <span className='text-lg font-semibold text-gray-900'>
                                        Can I Charge
                                        <span className='text-blue-500'>?</span>
                                    </span>
                                </div>
                                <p className='text-gray-600 text-sm leading-relaxed'>
                                    The EV Readiness Score for any US location.
                                </p>
                            </div>
                            {/* Product */}
                            <div>
                                <div className='text-sm font-semibold text-gray-900 mb-4'>
                                    Product
                                </div>
                                <ul className='space-y-3 text-sm'>
                                    <li>
                                        <a
                                            href='/explore'
                                            className='text-gray-600 hover:text-gray-900 transition-colors'
                                        >
                                            Interactive Map
                                        </a>
                                    </li>
                                    <li>
                                        <a
                                            href='/coming-soon'
                                            className='text-gray-600 hover:text-gray-900 transition-colors'
                                        >
                                            API &amp; widgets · coming soon
                                        </a>
                                    </li>

                                </ul>
                            </div>
                            {/* Resources */}
                            <div>
                                <div className='text-sm font-semibold text-gray-900 mb-4'>
                                    Resources
                                </div>
                                <ul className='space-y-3 text-sm'>
                                    <li>
                                        <a
                                            href='/methodology'
                                            className='text-gray-600 hover:text-gray-900 transition-colors'
                                        >
                                            How scores work
                                        </a>
                                    </li>
                                    <li>
                                        <a
                                            href='/support'
                                            className='text-gray-600 hover:text-gray-900 transition-colors'
                                        >
                                            Support
                                        </a>
                                    </li>
                                    <li>
                                        <a
                                            href='https://polar.sh/canicharge/portal'
                                            target='_blank'
                                            rel='noopener noreferrer'
                                            className='text-gray-600 hover:text-gray-900 transition-colors'
                                        >
                                            Manage Subscription
                                        </a>
                                    </li>
                                </ul>
                            </div>
                            {/* Connect */}
                            <div>
                                <div className='text-sm font-semibold text-gray-900 mb-4'>
                                    Connect
                                </div>
                                <ul className='space-y-3 text-sm'>
                                    <li>
                                        <a
                                            href='/support#feedback'
                                            className='text-gray-600 hover:text-gray-900 transition-colors'
                                        >
                                            Feedback
                                        </a>
                                    </li>
                                </ul>
                            </div>
                        </div>
                        {/* Bottom Bar */}
                        <div className='border-t border-gray-200 pt-8 flex flex-col md:flex-row items-center justify-between gap-4'>
                            <div className='text-gray-600 text-sm'>
                                © {new Date().getFullYear()} Can I Charge?
                            </div>
                            <div className='text-sm text-gray-600'>
                                Data from{' '}
                                <a
                                    href='https://afdc.energy.gov'
                                    target='_blank'
                                    rel='noopener noreferrer'
                                    className='text-gray-600 hover:text-gray-900 transition-colors'
                                >
                                    NREL AFDC
                                </a>
                            </div>
                        </div>
                    </div>
                </footer>
            </div>
        </>
    )
}
