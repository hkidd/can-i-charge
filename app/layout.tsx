import type { Metadata, Viewport } from 'next'
import { Analytics } from '@vercel/analytics/react'
import { GeistSans } from 'geist/font/sans'
import { GeistMono } from 'geist/font/mono'
import './globals.css'

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
    themeColor: '#172320'
}

export const metadata: Metadata = {
    title: 'Can I Charge? | EV Charging Readiness',
    description:
        'Explore public charging readiness across US states, counties, and ZIP codes. Compare reported ports with modeled EV demand today and in a 2030 scenario.',
    keywords: [
        'EV charging',
        'electric vehicle',
        'charging stations',
        'EV infrastructure',
        'electric car charging',
        'Tesla charging',
        'DC fast charging',
        'Level 2 charging'
    ],
    metadataBase: new URL(process.env.NEXT_PUBLIC_URL || 'https://www.canicharge.com'),
    openGraph: {
        title: 'Can I Charge? | EV Charging Readiness',
        description: 'Compare public charging provision with estimated EV demand. Explore current readiness and the modeled 2030 gap.',
        url: '/',
        siteName: 'Can I Charge?',
        images: [
            {
                url: '/opengraph-image',
                width: 1200,
                height: 630,
                alt: 'Can I Charge? - EV Charging Infrastructure Map'
            }
        ],
        locale: 'en_US',
        type: 'website'
    },
    twitter: {
        card: 'summary_large_image',
        title: 'Can I Charge? | EV Charging Readiness',
        description: 'Explore current public charging readiness and the modeled 2030 gap.',
        images: ['/opengraph-image']
    },
    robots: {
        index: true,
        follow: true,
        googleBot: {
            index: true,
            follow: true,
            'max-video-preview': -1,
            'max-image-preview': 'large',
            'max-snippet': -1
        }
    }
}

export default function RootLayout({
    children
}: {
    children: React.ReactNode
}) {
    return (
        <html lang='en' className={`${GeistSans.variable} ${GeistMono.variable}`}>
            <body className={GeistSans.className}>
                {children}
                <Analytics />
            </body>
        </html>
    )
}
