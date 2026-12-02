import Header from '@/components/Header'

export default function PricingPage() {
    return <div className="scrollable-page brand-page min-h-screen text-white"><Header currentPage="pricing"/>
        <main className="mx-auto max-w-3xl space-y-6 px-5 pb-20 pt-32">
            <h1 className="text-4xl font-semibold">Publisher plans</h1>
            <section><h2 className="text-2xl">Free</h2>
                <p>100 scored API lookups and 500 branded widget loads each month. No card required.</p>
                <a className="underline" href="/publisher?use=api">Get an API key</a> · <a className="underline" href="/api-widgets">Try the widget</a>
            </section>
            <section><h2 className="text-2xl">EV readiness API</h2>
                <p>31,000 scored lookups per month for apps that display EV readiness in their own design. Includes 10,000 widget loads. Polar shows the subscription price before payment.</p>
                <a className="underline" href="/publisher?use=api">Open publisher account</a>
            </section>
            <p>Allowances reset on the first of each month, UTC. Usage stops at the limit with no automatic overage charge.</p>
        </main></div>
}
