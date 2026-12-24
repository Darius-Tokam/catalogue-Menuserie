import { parse, serialize } from 'parse5';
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

export function translateProject(html) {
    if (!html.includes('<html lang="en">')) return html;
    const tree = parse(html);
    const find = (node, name) => node.attrs?.find(a => a.name === name);
    let summary;
    function visit(node) {
        const tag = node.tagName;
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
        const alt = find(node, 'alt');
        if (alt) alt.value = english(alt.value);
        for (const child of node.childNodes || []) visit(child);
    }
    visit(tree);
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
