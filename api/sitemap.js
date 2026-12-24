import pages from '../landing-pages.json' with { type: 'json' };
import { BACKEND } from '../api-config.js';

// Les projets et les articles restent à jour entre deux mises en ligne.
export function canonicalSitemap(xml) {
    if (!xml.includes('<urlset') || !xml.includes('</urlset>')) throw new Error('Invalid sitemap');
    return xml.replace(/(\bhref="https:\/\/fdkbois\.com\/[^"]*?)(?:\?|&amp;)lang=fr"/g, '$1"');
}

// Un échec de lecture du manifeste par Django laisse un XML valide mais incomplet.
export function withLandingPages(xml) {
    const published = new Set([...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map(m => m[1]));
    const additions = [];
    for (const {slug} of pages) {
        if (!/^[a-z0-9-]+$/.test(slug)) throw new Error('Invalid page slug');
        const loc = 'https://fdkbois.com/' + slug;
        if (published.has(loc)) continue;
        published.add(loc);
        additions.push('<url><loc>' + loc + '</loc>' +
            '<xhtml:link rel="alternate" hreflang="fr" href="' + loc + '"/>' +
            '<xhtml:link rel="alternate" hreflang="x-default" href="' + loc + '"/></url>');
    }
    return xml.replace('</urlset>', additions.join('\n') + '</urlset>');
}

export default async function sitemap(req, res) {
    try {
        const response = await fetch(BACKEND + '/sitemap.xml', {signal: AbortSignal.timeout(12000)});
        if (!response.ok) throw new Error('Sitemap unavailable');
        const xml = withLandingPages(canonicalSitemap(await response.text()));
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=86400');
        res.status(200).send(xml);
    } catch {
        res.status(503).send('Sitemap temporarily unavailable');
    }
}
