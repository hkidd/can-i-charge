'use client'

import { useState } from 'react'
import { Check, X } from 'lucide-react'
import Header from '@/components/Header'

const FEATURES = [
    { name: 'Interactive US map', free: true, pro: true },
    { name: 'Search any location', free: true, pro: true },
    { name: 'View EV scores & grades', free: true, pro: true },
    { name: 'State & county rankings', free: true, pro: true },
    { name: 'API access (100 requests/mo)', free: false, pro: true },
    { name: 'Embeddable widget (500 loads/mo)', free: false, pro: true },
    { name: 'Commercial use', free: false, pro: true },
    { name: 'Email support', free: false, pro: true },
]

function ProPricing() {
    const [annual, setAnnual] = useState(false)

    return (
        <>
            {/* Billing toggle */}
            <div className="flex items-center gap-3 mb-4">
                <button
                    onClick={() => setAnnual(false)}
                    className={`text-sm font-medium ${!annual ? 'text-white' : 'text-white/40'}`}
                >
                    Monthly
                </button>
                <button
                    onClick={() => setAnnual(!annual)}
                    className={`w-11 h-6 rounded-full transition-colors ${annual ? 'bg-brand-accent' : 'bg-white/20'}`}
                >
                    <div className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${annual ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </button>
                <button
                    onClick={() => setAnnual(true)}
                    className={`text-sm font-medium ${annual ? 'text-white' : 'text-white/40'}`}
                >
                    Annual
                    <span className="ml-1.5 text-xs text-emerald-400">Save 17%</span>
                </button>
            </div>

            <div className="mb-6">
                {annual ? (
                    <>
                        <span className="text-4xl font-bold text-white">$290</span>
                        <span className="text-white/40">/year</span>
                        <span className="block text-sm text-white/50 mt-1">$24.17/month, billed annually</span>
                    </>
                ) : (
                    <>
                        <span className="text-4xl font-bold text-white">$29</span>
                        <span className="text-white/40">/month</span>
                    </>
                )}
            </div>

            <a
                href={annual ? '/api/checkout?plan=annual' : '/api/checkout?plan=monthly'}
                className="block w-full py-3 rounded-lg bg-brand-accent hover:bg-amber-300 text-brand-ink font-medium text-center transition-colors mb-8"
            >
                Get Started
            </a>
        </>
    )
}

export default function PricingPage() {
    return (
        <div className="scrollable-page brand-page">
            <Header currentPage="pricing" />

            <main className="pt-28 pb-20 px-6">
                <div className="max-w-4xl mx-auto">
                    <div className="text-center mb-12">
                        <h1 className="text-4xl font-bold text-white mb-4">Pricing</h1>
                        <p className="text-white/60">
                            Explore for free, or unlock API and widget access for your business.
                        </p>
                    </div>

                    {/* Pricing cards */}
                    <div className="grid md:grid-cols-2 gap-6 mb-16">
                        {/* Free */}
                        <div className="p-8 rounded-2xl bg-white/[0.02] border border-white/10">
                            <h2 className="text-2xl font-bold text-white mb-2">Free</h2>
                            <p className="text-white/50 text-sm mb-6">
                                Explore EV infrastructure across the US
                            </p>

                            <div className="mb-6">
                                <span className="text-4xl font-bold text-white">$0</span>
                                <span className="text-white/40">/month</span>
                            </div>

                            <a
                                href="/explore"
                                className="block w-full py-3 rounded-lg bg-white/10 hover:bg-white/15 text-white font-medium text-center transition-colors mb-8"
                            >
                                Open Map
                            </a>

                            <ul className="space-y-3">
                                {FEATURES.map((f) => (
                                    <li key={f.name} className="flex items-center gap-3 text-sm">
                                        {f.free ? (
                                            <Check className="w-4 h-4 text-emerald-400" />
                                        ) : (
                                            <X className="w-4 h-4 text-white/20" />
                                        )}
                                        <span className={f.free ? 'text-white/70' : 'text-white/30'}>
                                            {f.name}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* Pro */}
                        <div className="p-8 rounded-2xl bg-white/[0.02] border border-brand-accent/30">
                            <h2 className="text-2xl font-bold text-white mb-2">Pro</h2>
                            <p className="text-white/50 text-sm mb-6">
                                Full API & widget access for your business
                            </p>

                            <ProPricing />

                            <ul className="space-y-3">
                                {FEATURES.map((f) => (
                                    <li key={f.name} className="flex items-center gap-3 text-sm">
                                        <Check className="w-4 h-4 text-emerald-400" />
                                        <span className="text-white/70">{f.name}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>

                    {/* Enterprise */}
                    <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/10 flex flex-wrap items-center justify-between gap-4 mb-16">
                        <div>
                            <h3 className="text-white font-semibold">Need higher limits?</h3>
                            <p className="text-white/50 text-sm">
                                Contact us for enterprise pricing and custom integrations.
                            </p>
                        </div>
                        <a
                            href="/support"
                            className="px-5 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-white font-medium transition-colors"
                        >
                            Contact Us
                        </a>
                    </div>

                    {/* FAQ */}
                    <section>
                        <h2 className="text-xl font-semibold text-white text-center mb-8">
                            Common questions
                        </h2>
                        <div className="grid md:grid-cols-2 gap-4">
                            {[
                                {
                                    q: 'What counts as a request?',
                                    a: 'Each API call or widget load counts as one request. The interactive map on our site is free and unlimited.'
                                },
                                {
                                    q: 'Can I cancel anytime?',
                                    a: 'Yes, cancel anytime from your account. Access continues until the end of your billing period.'
                                },
                                {
                                    q: 'Do you offer refunds?',
                                    a: "If you're not satisfied within the first 7 days, contact us for a full refund."
                                },
                                {
                                    q: 'What happens if I exceed my limit?',
                                    a: "We'll email you at 80% usage. At 100%, access pauses until your monthly reset."
                                }
                            ].map((faq, i) => (
                                <div key={i} className="p-5 rounded-2xl bg-white/[0.02] border border-white/10">
                                    <h3 className="text-white font-medium mb-2">{faq.q}</h3>
                                    <p className="text-white/50 text-sm">{faq.a}</p>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>
            </main>
        </div>
    )
}
