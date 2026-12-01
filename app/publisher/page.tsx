import PublisherSetup from './PublisherSetup'

export default async function PublisherPage({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(await searchParams)) {
        if (typeof value === 'string') params.set(key, value)
    }
    const checkoutEnabled = Boolean(process.env.POLAR_ACCESS_TOKEN && process.env.POLAR_PRODUCT_ID && process.env.POLAR_WEBHOOK_SECRET && process.env.NEXT_PUBLIC_URL)
    return <PublisherSetup query={params.toString()} checkoutEnabled={checkoutEnabled}/>
}
