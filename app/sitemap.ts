import { MetadataRoute } from 'next'

export default function sitemap(): MetadataRoute.Sitemap {
    const baseUrl = process.env.NEXT_PUBLIC_URL || 'https://www.canicharge.com'
    
    return [
        { url: baseUrl, changeFrequency: 'weekly', priority: 1 },
        { url: `${baseUrl}/explore`, changeFrequency: 'daily', priority: 0.9 },
        { url: `${baseUrl}/methodology`, changeFrequency: 'monthly', priority: 0.8 },
        { url: `${baseUrl}/support`, changeFrequency: 'monthly', priority: 0.5 },
    ]
}
