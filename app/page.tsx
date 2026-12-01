'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpRight, Zap } from 'lucide-react'
import AddressSearch, { type CityOutline } from '@/components/AddressSearch'
import Header from '@/components/Header'
import PlaceReport from '@/components/landing/PlaceReport'
import StateAtlas from '@/components/landing/StateAtlas'
import PublisherExample from '@/components/landing/PublisherExample'
import type { MapSearchResult } from '@/lib/api-validation'
import './landing.css'

export default function LandingPage() {
    const [result, setResult] = useState<MapSearchResult | null>(null)
    const [outline, setOutline] = useState<CityOutline | null>(null)
    const [future, setFuture] = useState(false)
    const nextOutline = useRef<CityOutline | null>(null)
    const report = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (!result || !report.current) return
        report.current.focus({ preventScroll: true })
        report.current.scrollIntoView({ block: 'center' })
    }, [result])

    function showResult(data: MapSearchResult) {
        setOutline(nextOutline.current)
        setResult(data)
    }

    return <div className="landing" id="top">
        <Header currentPage="home"/>
        <main>
            <section className="road-hero" aria-labelledby="home-title">
                <div className="terrain" aria-hidden="true">
                    <div className="terrain-lines">{Array.from({ length: 19 }, (_, index) =>
                        <i key={index} style={{ inset: (index * 2.35) + '%' }}/>)}</div>
                </div>
                <div className="shell road-content">
                    <h1 id="home-title">Is your area <br/><em>EV ready?</em></h1>
                    <p>Find out whether your area has enough public chargers for local drivers and travelers.</p>
                    <div className="location-field">
                        <span>City, address or ZIP code</span>
                        <AddressSearch variant="hero" showButton buttonText="Get score" showScoreCard={false}
                            onCityOutline={value => { nextOutline.current = value }} onScoreResult={showResult}/>
                    </div>
                    <a className="hero-down" href="#atlas"><ArrowDown size={15}/> Explore by state</a>
                </div>
            </section>
            {result && <div className="shell local-result" tabIndex={-1} ref={report} aria-live="polite">
                <PlaceReport result={result} outline={outline}/>
                <a href="#top">Search another place <ArrowUp size={15}/></a>
            </div>}
            <section id="atlas" className="atlas-section"><div className="shell atlas-layout">
                <div className="atlas-intro"><h2>Charging across <br/>America.</h2>
                    <p>Select a state to see how its public charging network measures up to local EV ownership and traffic.</p>
                    <a className="action-link" href="/explore">Explore counties and ZIP codes <ArrowUpRight size={17}/></a>
                </div><StateAtlas/>
            </div></section>
            <section className="model-section" id="scoring"><div className="shell model-layout">
                <div><h2>What does the <br/>score tell you?</h2>
                    <p>Parking for the afternoon and stopping on a long drive take different kinds of chargers. We measure both.</p>
                    <a className="action-link" href="/methodology">How scores work <ArrowUpRight size={17}/></a></div>
                <div className="model-desk">
                    <div className="switch-group" aria-label="Scoring period">
                        <button aria-pressed={!future} onClick={() => setFuture(false)}>Today</button>
                        <button aria-pressed={future} onClick={() => setFuture(true)}>2030 scenario</button>
                    </div>
                    <div key={String(future)} className="model-readout" aria-live="polite">
                        <h3>{future ? 'Projected charging gap' : 'Current readiness'}</h3>
                        <p>{future ? 'How much of the projected 2030 charging target would still be missing with today’s ports?' : 'How much of today’s estimated charging need do the available public ports cover?'}</p>
                        <div className={'instrument-scale' + (future ? ' reverse' : '')} aria-hidden="true"/>
                        <div className="scale-labels"><span>{future ? '0% · No gap' : '0 · No coverage'}</span><span>{future ? '100% · Full gap' : '100 · Targets met'}</span></div>
                        <a href={future ? '/explore?mode=opportunity' : '/explore'}>{future ? 'Explore projected gaps' : 'Explore current readiness'} <ArrowRight size={16}/></a>
                    </div>
                </div>
            </div></section>
            <PublisherExample/>
        </main>
        <footer className="road-footer"><div className="shell"><a className="road-brand" href="#top"><Zap size={21} fill="currentColor"/> Can I Charge?</a>
            <div><a href="https://afdc.energy.gov">Charging data from NREL AFDC</a><a href="/support">Support &amp; feedback</a><a href="https://polar.sh/canicharge/portal">Manage subscription</a></div>
            <a href="#top" aria-label="Back to top"><ArrowUp size={18}/></a>
        </div></footer>
    </div>
}
