import { BACKEND } from '../api-config.js';

// Les projets et les articles restent à jour entre deux mises en ligne.
export function canonicalSitemap(xml) {
    if (!xml.includes('<urlset') || !xml.includes('</urlset>')) throw new Error('Invalid sitemap');
    return xml.replace(/(\bhref="https:\/\/fdkbois\.com\/[^"]*?)(?:\?|&amp;)lang=fr"/g, '$1"');
}

export default async function sitemap(req, res) {
    try {
        const response = await fetch(BACKEND + '/sitemap.xml', {signal: AbortSignal.timeout(12000)});
        if (!response.ok) throw new Error('Sitemap unavailable');
        const xml = canonicalSitemap(await response.text());
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=86400');
        res.status(200).send(xml);
    } catch {
        res.status(503).send('Sitemap temporarily unavailable');
    }
}
