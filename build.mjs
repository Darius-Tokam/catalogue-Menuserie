import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import sharp from 'sharp';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import config from './tailwind.config.js';
import { API } from './api-config.js';
import { translations } from './data.js';
import { createNavbar } from './navbar-component.js';
import { createFooter } from './footer-component.js';
import { projectCard, allProjectsFor, localizeLinks } from './catalogue.js';

const domain = 'https://fdkbois.com';
const pages = {
    index: ['home', 'Custom woodworking in Cameroon', translations.en.hero.subtitle],
    about: ['about', 'About DKBOIS in Yaoundé', translations.en.about_page.hero_subtitle],
    portfolio: ['portfolio', 'Woodworking projects in Cameroon', translations.en.portfolio_page.hero_subtitle],
    services: ['services', 'Woodworking services in Cameroon', translations.en.services_page.hero_subtitle],
    contact: ['contact', 'Contact the DKBOIS workshop in Yaoundé', translations.en.contact_page.hero_subtitle],
    'mathurin-defehe': ['mathurin', 'Mathurin Defehe, master craftsman', translations.en.mathurin_page.hero_subtitle],
};

await mkdir('dist/site/en', {recursive: true});
await mkdir('dist/site/fr', {recursive: true});
// Django consulte ce fichier public pour générer le sitemap des pages commerciales.
await cp('landing-pages.json', 'dist/site/landing-pages.json');
await cp('image', 'dist/site/image', {recursive: true});
const css = await postcss([tailwindcss(config)]).process(
    '@tailwind base; @tailwind components; @tailwind utilities;', {from: undefined});
await writeFile('dist/site/catalogue.css', css.css);
for (const file of await readdir('.')) {
    // Une page directement à la racine masquerait la règle ?lang=en de Vercel.
    if (file === 'project-html.js' || file === 'tailwind.config.js' || Object.keys(pages).some(name => file === name + '.html')) continue;
    if (/\.(js|html|css)$/.test(file) || /^(robots|[a-f0-9]{32})\.txt$/.test(file))
        await cp(file, 'dist/site/' + file);
}

const hero = await fetch('https://r2.flowith.net/files/jpeg/FE8CF-hero_section_woodworking_placeholder_index_2@1024x1024.jpeg', {signal: AbortSignal.timeout(20000)});
if (!hero.ok) throw new Error('Missing original homepage image');
const original = Buffer.from(await hero.arrayBuffer());
for (const width of [640, 1024])
    await sharp(original).resize({width}).webp({quality: 82}).toFile('dist/site/image/wood-' + width + '.webp');
for (const scale of [1, 2])
    await sharp('image/Création sans titre.svg').resize({height: 96 * scale}).webp({quality: 93})
        .toFile('dist/site/image/logo-nav' + (scale === 1 ? '' : '-2x') + '.webp');

for (const lang of ['fr','en']) {
    const projects = await allProjectsFor(page => API.projects.list(lang, { page }));
    if (!projects.length) throw new Error('Empty catalogue');
    for (const [name, [active, title, description]] of Object.entries(pages)) {
        const path = name === 'index' ? '/' : '/' + name + '.html';
        const canonical = domain + path + (lang === 'en' ? '?lang=en' : '');
        const dom = new JSDOM(await readFile(name + '.html','utf8'), { url: canonical });
        const d = dom.window.document;
        // Réutiliser les composants du navigateur. Les conteneurs sont
        // remplacés au démarrage par les mêmes composants avec leurs événements.
        globalThis.document = d;
        d.querySelector('#navbar-placeholder').append(createNavbar(active));
        d.querySelector('#footer-placeholder').append(createFooter());
        delete globalThis.document;
        // Même mise en page avant les scripts et lorsque JavaScript est désactivé.
        const cdn = d.querySelector('script[src*="cdn.tailwindcss.com"]');
        if (!cdn?.nextElementSibling?.textContent.includes('tailwind.config')) throw new Error(name);
        cdn.nextElementSibling.remove();
        const sheet = d.createElement('link');
        sheet.rel = 'stylesheet';
        sheet.href = '/catalogue.css';
        cdn.replaceWith(sheet);
        if (active === 'mathurin') {
            const accent = d.createElement('style');
            accent.textContent = '.text-gold-contrast{color:#E8C547}';
            d.head.append(accent);
        }
        d.documentElement.lang = lang;
        for (const el of d.querySelectorAll('[data-i18n]')) {
            const value = el.dataset.i18n.split('.').reduce((obj,k) => obj?.[k], translations[lang]);
            if (typeof value === 'string') el.innerHTML = value;
        }
        for (const el of d.querySelectorAll('#lang-toggle,#mobile-lang-toggle'))
            el.textContent = lang === 'fr' ? 'EN' : 'FR';
        for (const link of d.querySelectorAll('link[hreflang]'))
            link.href = domain + path + (link.hreflang === 'en' ? '?lang=en' : '');
        d.querySelector('link[rel=canonical]').href = canonical;
        for (const el of d.querySelectorAll('meta[property="og:url"]')) el.content = canonical;
        if (lang === 'en') {
            d.title = title + ' | DKBOIS';
            for (const el of d.querySelectorAll('meta[property="og:title"],meta[name="twitter:title"]')) el.content = d.title;
            for (const el of d.querySelectorAll('meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]')) el.content = description;
            for (const el of d.querySelectorAll('meta[property="og:locale"]')) el.content = 'en_CM';
        }
        if (name === 'portfolio') {
            const grid = d.querySelector('#projects-grid');
            for (const project of projects) grid.append(projectCard(d, project, lang));
        }
        localizeLinks(d, lang);
        await writeFile('dist/site/' + lang + '/' + name + '.html', dom.serialize());
        dom.window.close();
    }
    console.log(lang, Object.keys(pages).length, 'pages', projects.length, 'projects');
}
