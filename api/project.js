import { translateProject } from '../project-html.js';
import { BACKEND } from '../api-config.js';
import { canonicalLinks } from './blog.js';

// Les fiches HTML proviennent de Django. Aligner le menu et le pied de page
// sur les mêmes URL que le catalogue, sans modifier les liens des images.
export function projectHtml(html) {
    // Sans le script Tailwind, les photos originales dépassent la largeur du mobile.
    const fallback = '<noscript><style>body{overflow-wrap:anywhere}img,button{max-width:100%;height:auto}#lightbox{display:none}</style></noscript>';
    return canonicalLinks(translateProject(html)).replace('</head>', fallback + '</head>');
}

export default async function project(req, res) {
    if (!['GET', 'HEAD'].includes(req.method)) return res.status(405).end();
    const url = new URL('/project.html', BACKEND);
    for (const key of ['id', 'slug', 'lang']) {
        const value = req.query[key];
        if (value === undefined) continue;
        if (typeof value !== 'string') return res.status(400).end();
        url.searchParams.set(key, value);
    }
    try {
        const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
        const location = response.headers.get('location');
        if (location && [301, 302, 307, 308].includes(response.status)) {
            const dest = new URL(location, BACKEND);
            if (dest.origin !== BACKEND || dest.pathname !== '/portfolio.html') return res.status(502).end();
            return res.redirect(response.status, dest.searchParams.get('lang') === 'en'
                ? '/portfolio.html?lang=en' : '/portfolio.html');
        }
        if (![200, 404].includes(response.status)) return res.status(503).end();
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', response.headers.get('cache-control') || 'no-store');
        if (response.headers.has('x-robots-tag')) res.setHeader('X-Robots-Tag', response.headers.get('x-robots-tag'));
        const html = await response.text();
        return res.status(response.status).send(response.ok ? projectHtml(html) : html);
    } catch {
        return res.status(503).end();
    }
}
