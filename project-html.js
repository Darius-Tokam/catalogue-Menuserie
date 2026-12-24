import { parse, parseFragment, serialize } from 'parse5';
import { english } from './project-english.js';

function translateSchema(node) {
    const text = node.childNodes[0];
    if (!text?.value) return;
    try {
        const data = JSON.parse(text.value, (key, value) =>
            key === 'name' || key === 'description' ? english(value) : value);
        text.value = JSON.stringify(data).replaceAll('<', '\\u003c');
    } catch {
        // Préserver une donnée structurée non reconnue.
    }
}

// Only link projects in the same language. The canonical URL identifies
// the catalogue entry even when its name changes.
const guidance = new Map([
    ['banc', {
        details: 'The workshop in Yaoundé paired a sapele frame with a foam seat and burgundy Italian upholstery. This commission took two weeks. For a bench at the foot of a bed, measure the clear width between the bedposts and the passage left when a wardrobe door is open. For a terrace, tell the workshop whether rain can reach the seat before choosing the upholstery.',
        next: 'fauteuil', label: 'Compare the armchair for a single seat',
    }],
    ['meuble-de-rangement-de-boutique', {
        details: 'For this hair salon in Yaoundé, the client chose a black stain on ayous wood. The cabinet spans 3 metres of wall and stands 2.30 metres tall. At 34 centimetres deep, it leaves room in front of the display. The lower doors slide sideways, so opening them takes no extra aisle space. To size a similar cabinet, measure your tallest bottle and your deepest storage box, including the lid.',
        next: 'comptoire-de-boutique', label: 'See the ayous shop counter',
    }],
    ['fauteuil', {next: 'banc', label: 'Compare the upholstered sapele bench'}],
    ['canape-plus-gueridon-centrale', {next: 'banc', label: 'See the sapele bench with a burgundy seat'}],
    ['comptoire-de-boutique', {next: 'meuble-de-rangement-de-boutique', label: 'See how a salon used ayous for its display cabinet'}],
    ['commode-meuble-de-rangement', {next: 'meuble-de-rangement-de-boutique', label: 'Compare a cabinet with sliding doors for a narrow aisle'}],
]);

export function translateProject(html) {
    if (!html.includes('<html lang="en">')) return html;
    const tree = parse(html);
    const find = (node, name) => node.attrs?.find(a => a.name === name);
    let summary;
    let canonical;
    const paragraphs = [];
    function visit(node) {
        const tag = node.tagName;
        if (tag === 'link' && find(node, 'rel')?.value === 'canonical') canonical = find(node, 'href')?.value;
        if (tag === 'p' && node.childNodes.length === 1 && node.childNodes[0].nodeName === '#text') paragraphs.push(node);
        if (tag === 'script') {
            if (find(node, 'type')?.value === 'application/ld+json') translateSchema(node);
            return;
        }
        if (['h1', 'p', 'span', 'title'].includes(tag)) {
            for (const child of node.childNodes) {
                if (child.nodeName !== '#text') continue;
                const suffix = tag === 'title' && child.value.endsWith(' | DKBOIS') ? ' | DKBOIS' : '';
                const value = suffix ? child.value.slice(0, -suffix.length) : child.value;
                const translated = english(value);
                if (tag === 'p' && !summary && translated !== value) summary = {value, translated};
                child.value = translated + suffix;
            }
        }
        for (const attr of ['alt', 'aria-label']) {
            const label = find(node, attr);
            if (label) label.value = label.value.replace(/^(.+?)( - [0-9]+)?$/, (_, name, suffix) => english(name) + (suffix || ''));
        }
        for (const child of node.childNodes || []) visit(child);
    }
    visit(tree);
    const project = guidance.get(canonical?.match(/[?&]id=([^&]+)/)?.[1]);
    const [intro, details] = paragraphs;
    if (project && intro && details && details.parentNode.childNodes.some(n => n.tagName === 'h2' && n.childNodes[0]?.value === 'Project details')) {
        // Preserve any new description supplied by the workshop.
        if (project.details && summary && details.childNodes[0].value === summary.translated && intro.childNodes[0].value === summary.translated) {
            details.childNodes[0].value = project.details;
        }
        const link = parseFragment(`<a class="mt-4 inline-block text-oak underline underline-offset-4 transition-transform active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-oak" href="/project.html?id=${project.next}&amp;lang=en">${project.label}</a>`).childNodes[0];
        link.parentNode = details.parentNode;
        details.parentNode.childNodes.push(link);
    }
    const head = tree.childNodes.find(n => n.tagName === 'html').childNodes.find(n => n.tagName === 'head');
    for (const node of head.childNodes.filter(n => n.tagName === 'meta')) {
        const key = find(node, 'property')?.value || find(node, 'name')?.value;
        const content = find(node, 'content');
        if (!content || !['description','og:title','og:description'].includes(key)) continue;
        content.value = summary && content.value === summary.value.slice(0,160)
            ? summary.translated.slice(0,160) : english(content.value);
    }
    return serialize(tree);
}
