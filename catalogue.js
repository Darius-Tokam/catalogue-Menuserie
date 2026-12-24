import { english } from './project-english.js';

// Le serveur limite une réponse à 20 fiches. Ne suivre que le numéro
// de page local, jamais une adresse absolue fournie par l’API.
export async function allProjectsFor(fetchPage) {
    const projects = new Map();
    for (let page = 1; ; page++) {
        const data = await fetchPage(page);
        const previous = projects.size;
        for (const project of data.results ?? data) {
            if (!/^[\w-]+$/.test(project.slug)) throw new Error('Invalid project slug');
            projects.set(project.slug, project);
        }
        if (!data.next) {
            if (data.count != null && projects.size !== data.count) throw new Error('Incomplete catalogue');
            return [...projects.values()];
        }
        if (projects.size === previous || page >= 100) throw new Error('Invalid pagination');
    }
}

export function projectPath(slug, lang) {
    return '/project.html?id=' + encodeURIComponent(slug) + (lang === 'en' ? '&lang=en' : '');
}

export function localizeLinks(root, lang) {
    const canonical = root.querySelector('link[rel="canonical"]');
    const alternate = root.querySelector('link[hreflang="' + lang + '"]');
    if (canonical && alternate) canonical.href = alternate.href;
    const origin = new URL(root.URL).origin;
    for (const link of root.querySelectorAll('a[href]')) {
        const href = link.getAttribute('href');
        if (!href || href.startsWith('#')) continue;
        const url = new URL(href, root.URL);
        if (url.origin !== origin) continue;
        if (url.pathname === '/index.html') url.pathname = '/';
        if (!['/', '/services.html', '/portfolio.html', '/about.html', '/contact.html',
              '/mathurin-defehe.html', '/project.html', '/blog'].includes(url.pathname)) continue;
        if (lang === 'en') url.searchParams.set('lang', 'en');
        else url.searchParams.delete('lang');
        link.setAttribute('href', url.pathname + url.search + url.hash);
    }
}

function resolveImageUrl(url) {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('//')) return url;
    return url.startsWith('/') ? url : `/${url}`;
}

const escapeHTML = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;')
    .replaceAll('>','&gt;').replaceAll('"','&quot;');

export function projectCard(d, p, currentLang) {
    if (currentLang === 'en') p = {...p, title: english(p.title), short_desc: english(p.short_desc),
        tags: p.tags?.map(english)};
    const card = d.createElement('a');
    card.href = projectPath(p.slug, currentLang);
    card.className = 'project-card group block bg-white rounded-sm overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300 transform hover:-translate-y-1 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-oak';
    const firstImage = resolveImageUrl((p.images || [])[0]) || '/image/logoFK.png';
    const tag = (p.tags || [])[0] || '';
    card.innerHTML = `
        <div class="relative h-64 overflow-hidden">
            <img loading="lazy" decoding="async" src="${escapeHTML(firstImage)}" alt="${escapeHTML(p.title)} - DKBOIS" class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105">
            <div class="absolute inset-0 bg-black/20 group-hover:bg-black/0 transition-colors"></div>
            ${tag ? `<div class="absolute top-4 left-4"><span class="bg-white/90 text-oak text-xs font-bold px-2 py-1 rounded-sm uppercase tracking-widest">${escapeHTML(tag)}</span></div>` : ''}
        </div>
        <div class="p-6">
            <h3 class="font-serif font-bold text-xl text-walnut mb-2 group-hover:text-oak transition-colors">${escapeHTML(p.title)}</h3>
            <p class="text-walnut/60 text-sm line-clamp-2">${escapeHTML(p.short_desc || '')}</p>
            <div class="mt-4 pt-4 border-t border-oak/10 flex justify-between items-center text-xs text-oak">
                <span class="uppercase tracking-wider">${currentLang === 'fr' ? 'Voir détails' : 'View details'}</span>
                <i data-lucide="arrow-right" class="w-4 h-4 transform group-hover:translate-x-1 transition-transform"></i>
            </div>
        </div>`;
    return card;
}
