import { BACKEND } from '../api-config.js';

const site = 'https://fdkbois.com';

// Aligner les liens de navigation et hreflang sur les canoniques du blog.
// Conserver les filtres, les numéros de page, les ancres et les liens externes.
export function canonicalLinks(html) {
    return html.replace(/(<(?:a|link)\b[^>]*?\shref=")([^"]+)"/gi, (original, prefix, href) => {
        if (!href.startsWith('/') && !href.startsWith(site + '/')) return original;
        if (!href.includes('lang=fr') && !href.includes('index.html')) return original;
        const url = new URL(href.replaceAll('&amp;', '&'), site);
        if (url.origin !== site) return original;
        if (url.pathname === '/index.html') url.pathname = '/';
        if (url.searchParams.get('lang') === 'fr') url.searchParams.delete('lang');
        if (url.searchParams.get('category') === '') url.searchParams.delete('category');
        const result = href.startsWith('/') ? url.pathname + url.search + url.hash : url.href;
        return prefix + result.replaceAll('&', '&amp;') + '"';
    });
}

export default async function blog(req, res) {
    if (!['GET', 'HEAD'].includes(req.method)) return res.status(405).end();
    const { slug } = req.query;
    if (slug && (typeof slug !== 'string' || !/^[\w-]+$/.test(slug))) return res.status(404).end();
    const url = new URL(slug ? '/blog/' + slug : '/blog', BACKEND);
    for (const key of ['lang', 'page', 'category']) {
        if (typeof req.query[key] === 'string') url.searchParams.set(key, req.query[key]);
    }
    try {
        const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
        const location = response.headers.get('location');
        if (location && response.status >= 300 && response.status < 400) {
            const target = new URL(location, BACKEND);
            if (target.origin !== BACKEND || !target.pathname.startsWith('/blog/')) return res.status(502).end();
            return res.redirect(response.status, target.pathname + target.search);
        }
        if (![200,404].includes(response.status)) return res.status(503).end();
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', response.headers.get('cache-control') || 'no-store');
        res.status(response.status).send(canonicalLinks(await response.text()));
    } catch {
        res.status(503).send('Blog temporarily unavailable');
    }
}
