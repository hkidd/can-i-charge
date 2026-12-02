import type { Metadata } from 'next'
import PublisherChecks from './PublisherChecks'
export const metadata: Metadata = { title: 'Publisher checks', robots: { index: false, follow: false } }
export default function Page() { return <PublisherChecks/> }
