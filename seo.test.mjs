import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { allProjectsFor, projectCard } from './catalogue.js';
import { canonicalLinks } from './api/blog.js';
import { canonicalSitemap, withLandingPages } from './api/sitemap.js';

const origin = 'https://fdkbois.com';
const xml = canonicalSitemap(await (await fetch(origin + '/sitemap.xml')).text());
const map = new JSDOM(xml, {contentType:'text/xml'}).window.document;
const projects = [...map.querySelectorAll('loc')].map(x => x.textContent).filter(x => x.includes('/project.html?id='));
const config = JSON.parse(readFileSync('vercel.json', 'utf8'));

test('Les deux pages de résultats et les garde-fous de pagination', async () => {
    const items = await allProjectsFor(page => ({ count: 2, next: page === 1, results: [{slug:'slug-'+page}] }));
    assert.equal(items.length, 2);
    await assert.rejects(allProjectsFor(() => ({ count: 2, next: true, results: [{slug:'repeat'}] })));
    await assert.rejects(allProjectsFor(() => ({ count: 2, results: [{slug:'only'}] })));
});

test('Les cibles françaises des projets utilisent la même URL que la canonique', () => {
    assert.ok(projects.length > 20);
    assert.ok(!xml.includes('lang=fr'));
    assert.equal(canonicalSitemap('<urlset><link href="https://fdkbois.com/project.html?id=a&amp;lang=fr"/></urlset>'),
        '<urlset><link href="https://fdkbois.com/project.html?id=a"/></urlset>');
});

test('Les fiches traitent le contenu du catalogue comme texte', () => {
    const d = new JSDOM('').window.document;
    const card = projectCard(d, {slug:'table',title:'<table>', tags:['<i>'], short_desc:'<a>'}, 'fr');
    assert.equal(card.querySelector('h3').textContent, '<table>');
    assert.equal(card.querySelector('a, table'), null);
});

for (const name of ['index','about','services','contact','mathurin-defehe','portfolio']) {
    const path = name === 'index' ? '/' : '/' + name + '.html';
    const url = origin + path;
    for (const lang of ['fr','en']) test(name + ' ' + lang, () => {
        const file = '/' + lang + '/' + name + '.html';
        assert.equal(existsSync(config.outputDirectory + '/' + name + '.html'), false);
        const matched = config.rewrites.find(rule => rule.source === path &&
            (!rule.has || rule.has.every(t => t.key === 'lang' && t.value === lang)));
        assert.equal(matched?.destination, file);
        const dom = new JSDOM(readFileSync(config.outputDirectory + file, 'utf8'), {url});
        const d = dom.window.document;
        assert.equal(d.documentElement.lang, lang);
        assert.equal(d.querySelectorAll('h1').length, 1);
        assert.ok(!d.body.textContent.includes('interface.'));
        if (name === 'portfolio') assert.ok(d.body.textContent.includes(lang === 'en' ? 'Explore our work' : 'Explorer nos réalisations'));
        assert.ok(d.querySelector('h1').textContent.trim().length > 5);
        assert.equal(d.querySelector('link[rel=canonical]').href, url + (lang === 'en' ? '?lang=en' : ''));
        for (const l of ['fr','en','x-default']) {
            assert.equal(d.querySelector('link[hreflang="' + l + '"]').href, url + (l === 'en' ? '?lang=en' : ''));
        }
        if (lang === 'en') assert.ok(config.rewrites.some(rule => rule.source === path && rule.destination === file &&
            rule.has?.some(x => x.type === 'query' && x.key === 'lang' && x.value === 'en')));
        assert.ok(d.querySelector('link[href="/catalogue.css"]'));
        assert.equal(d.querySelector('a[href*="lang=fr"]'), null);
        if (name === 'portfolio') {
            const urls = [...d.querySelectorAll('#projects-grid a.project-card')].map(a=>a.href);
            assert.deepEqual(urls.sort(), projects.map(x=>x+(lang==='en'?'&lang=en':'')).sort());
        }
        dom.window.close();
    });
}

test('Les liens HTML du blog ciblent directement les articles et conservent les filtres', () => {
    const html = '<a href="/blog/article?lang=fr">A</a><link rel="alternate" hreflang="fr" href="https://fdkbois.com/blog/article?lang=fr">';
    assert.equal(canonicalLinks(html), html.replaceAll('?lang=fr', ''));
    assert.equal(canonicalLinks('<a href="/blog?category=bois&amp;lang=fr&amp;page=2">'), '<a href="/blog?category=bois&amp;page=2">');
    assert.equal(canonicalLinks('<a href="/index.html?lang=fr">'), '<a href="/">');
    const keep = '<a href="/blog?lang=en">English</a><a href="https://example.org/?lang=fr">Externe</a>';
    assert.equal(canonicalLinks(keep), keep);
});

test('Fiches du portfolio, navigation canonique et anciennes URL', async t => {
    const {default: project, projectHtml} = await import('./api/project.js');
    assert.equal(config.rewrites.find(r => r.source === '/project.html').destination, '/api/project');
    const res = {
        setHeader() {}, status(code) { this.code = code; return this; },
        end() {}, send(body) { this.body = body; }, redirect(code,path) { this.code=code; this.path=path; },
    };
    let response;
    assert.match(projectHtml('<head></head>'), /<noscript><style>.*max-width:100%.*<\/style><\/noscript><\/head>/);
    const spy = t.mock.method(globalThis, 'fetch', async () => response);
    for (const lang of ['fr', 'en']) {
        const query = {id:'banc',lang};
        const suffix = lang === 'en' ? '?lang=en' : '';
        response = new Response('<a href="/index.html?lang=' + lang + '">Accueil</a>');
        await project({method:'GET',query}, res);
        const url = spy.mock.calls.at(-1).arguments[0];
        assert.equal(url.pathname + url.search, '/project.html?id=banc&lang=' + lang);
        assert.equal(res.code,200);
        assert.equal(res.body,'<a href="/' + suffix + '">Accueil</a>');
        response = new Response(null,{status:301,headers:{location:'/portfolio.html?lang=' + lang}});
        await project({method:'GET',query:{id:'p1',lang}},res);
        assert.equal(res.code,301);
        assert.equal(res.path,'/portfolio.html' + suffix);
    }
    response = new Response(null,{status:302,headers:{location:'https://example.org/portfolio.html'}});
    await project({method:'GET',query:{}},res);
    assert.equal(res.code,502);
    response = new Response('Introuvable',{status:404});
    await project({method:'GET',query:{id:'absent'}},res);
    assert.equal(res.code,404);
    await project({method:'POST',query:{}},res);
    assert.equal(res.code,405);
});

test('Le manifeste public et le sitemap conservent toutes les pages commerciales une seule fois', () => {
    const pages = JSON.parse(readFileSync('landing-pages.json', 'utf8'));
    assert.deepEqual(JSON.parse(readFileSync(config.outputDirectory + '/landing-pages.json', 'utf8')), pages);
    const seen = new Set(pages.map(p => p.slug));
    assert.equal(seen.size, pages.length);
    assert.ok(seen.has('menuisier-douala'));
    for (const slug of seen) {
        assert.ok(existsSync(config.outputDirectory + '/' + slug + '.html'));
        assert.ok(config.rewrites.some(rule => rule.source === '/' + slug && rule.destination === '/' + slug + '.html'));
    }
    const partial = '<urlset xmlns:xhtml="http://www.w3.org/1999/xhtml"><url><loc>' + origin +
        '/menuisier-douala</loc></url><url><loc>' + origin + '/blog</loc></url></urlset>';
    for (const sample of [partial,xml]) {
        const out = withLandingPages(sample);
        assert.equal(withLandingPages(out), out);
        const doc = new JSDOM(out,{contentType:'text/xml'}).window.document;
        const locations = [...doc.querySelectorAll('loc')].map(l => l.textContent);
        for (const slug of seen) assert.equal(locations.filter(l => l === origin + '/' + slug).length, 1);
        assert.ok(locations.includes(origin + '/blog'));
    }
});

test('Fiches anglaises, seuls les textes français connus sont traduits', async () => {
    const {translateProject} = await import('./project-html.js');
    const doc = '<html lang="en"><head><title>Banc | DKBOIS</title><meta property="og:title" content="Banc">' +
        '<script type="application/ld+json">{"name":"Banc"}</script></head><body><h1>Banc</h1>' +
        '<p>New text from the workshop</p><img alt="Banc" src="/Banc"><script>let x="Banc"</script></body></html>';
    const fr = doc.replace('lang="en"', 'lang="fr"');
    assert.equal(translateProject(fr),fr);
    const out = translateProject(doc);
    assert.ok(out.includes('<title>Sapele bench | DKBOIS</title>'));
    assert.ok(out.includes('<h1>Sapele bench</h1>'));
    assert.ok(out.includes('content="Sapele bench"'));
    assert.ok(out.includes('{"name":"Sapele bench"}'));
    assert.ok(out.includes('<p>New text from the workshop</p>'));
    assert.ok(out.includes('alt="Sapele bench" src="/Banc"'));
    assert.ok(out.includes('let x="Banc"'));
});

test('La fiche anglaise garde le texte fourni et renvoie à un projet voisin dans la même langue', async () => {
    const {translateProject} = await import('./project-html.js');
    const fromApi = '<html lang="en"><head><link rel="canonical" href="https://fdkbois.com/project.html?id=banc&amp;lang=en"></head>' +
        '<body><p>Short</p><div><h2>Project details</h2><p>Workshop update</p></div><img alt="Banc - 1"></body></html>';
    const out = translateProject(fromApi);
    assert.match(out, /Workshop update/);
    assert.match(out, /Sapele bench - 1/);
    assert.match(out, /id=fauteuil&amp;lang=en/);
    assert.equal(translateProject(fromApi.replace('lang="en"', 'lang="fr"')),fromApi.replace('lang="en"', 'lang="fr"'));
});
