import { initComponents } from './components.js';
import { translations } from './data.js';
import { API } from './api-config.js';

const d = document;
const WHATSAPP_NUMBER = '237694469929';

// Fourchettes de base en FCFA par type [min, max], ajustées par les facteurs.
const BASE_PRICE = {
    porte: [90000, 350000],
    placard: [200000, 800000],
    meuble: [150000, 600000],
    table: [120000, 450000],
    cuisine: [600000, 2500000],
    lit: [150000, 500000],
    bibliotheque: [180000, 700000],
};
const SIZE_FACTOR = { petit: 0.8, moyen: 1.0, grand: 1.3 };
// Essences du marché intérieur camerounais, du plus accessible au plus premium.
const ESSENCE_FACTOR = {
    ayous: 0.8, sapelli: 1.0, movingui: 1.05, iroko: 1.12,
    bibolo: 1.2, padouk: 1.25, doussie: 1.35, bubinga: 1.45,
};
const VILLE_FACTOR = { yaounde: 1.0, douala: 1.05, autre: 1.0 };
const LABELS = {
    porte: 'Porte', placard: 'Placard / dressing', meuble: 'Meuble', table: 'Table',
    cuisine: 'Cuisine', lit: 'Lit', bibliotheque: 'Bibliothèque',
    petit: 'petit', moyen: 'moyen', grand: 'grand',
    ayous: 'ayous', sapelli: 'sapelli', movingui: 'movingui', iroko: 'iroko',
    bibolo: 'bibolo', padouk: 'padouk', doussie: 'doussié', bubinga: 'bubinga',
    yaounde: 'Yaoundé', douala: 'Douala', autre: 'autre ville',
};

const fcfa = (n) => `${Math.round(n / 10000) * 10000}`.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' FCFA';

const applyI18n = () => {
    const t = translations.fr;
    d.querySelectorAll('[data-i18n]').forEach((el) => {
        const val = el.dataset.i18n.split('.').reduce((a, k) => a && a[k], t);
        if (val) el.innerHTML = val;
    });
};

let lastEstimate = null;

const compute = () => {
    const type = d.getElementById('c-type').value;
    const taille = d.getElementById('c-taille').value;
    const essence = d.getElementById('c-essence').value;
    const ville = d.getElementById('c-ville').value;
    const base = BASE_PRICE[type] || BASE_PRICE.porte;
    const f = (SIZE_FACTOR[taille] || 1) * (ESSENCE_FACTOR[essence] || 1) * (VILLE_FACTOR[ville] || 1);
    const min = base[0] * f;
    const max = base[1] * f;
    const range = `${fcfa(min)} à ${fcfa(max)}`;
    lastEstimate = {
        type, taille, essence, ville, range,
        detail: `${LABELS[type]} ${LABELS[taille]} en ${LABELS[essence]}, à ${LABELS[ville]}`,
    };
    return lastEstimate;
};

const setupCalculator = () => {
    const btn = d.getElementById('c-calc');
    if (!btn) return;

    const clearEstimate = () => {
        lastEstimate = null;
        for (const id of ['c-result', 'c-lead', 'l-wa', 'l-error']) {
            d.getElementById(id).classList.add('hidden');
        }
        const wa = d.getElementById('l-wa');
        wa.classList.remove('flex');
        wa.removeAttribute('href');
    };
    for (const id of ['c-type', 'c-taille', 'c-essence', 'c-ville']) {
        d.getElementById(id).addEventListener('change', clearEstimate);
    }
    btn.addEventListener('click', () => {
        const est = compute();
        d.getElementById('c-porte').classList.toggle('hidden', est.type !== 'porte');
        d.getElementById('c-range').textContent = est.range;
        d.getElementById('c-detail').textContent = est.detail;
        d.getElementById('c-result').classList.remove('hidden');
        d.getElementById('c-lead').classList.remove('hidden');
        if (window.lucide) window.lucide.createIcons();
        d.getElementById('c-result').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    const form = d.getElementById('lead-form');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const errorEl = d.getElementById('l-error');
        errorEl.classList.add('hidden');

        const nom = d.getElementById('l-nom').value.trim();
        const whatsapp = d.getElementById('l-whatsapp').value.trim();
        const email = d.getElementById('l-email').value.trim();
        const consent = d.getElementById('l-consent').checked;
        if (!nom || !whatsapp || !email || !consent) {
            errorEl.textContent = 'Merci de remplir votre nom, WhatsApp, e-mail et le consentement.';
            errorEl.classList.remove('hidden');
            return;
        }

        const est = compute();
        const summary = `Estimation menuiserie : ${est.detail}\nFourchette : ${est.range}\nNom : ${nom}`;
        const waLink = d.getElementById('l-wa');
        waLink.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('Bonjour DKBOIS, je souhaite un devis de menuiserie.\n' + summary)}`;
        waLink.classList.remove('hidden');
        waLink.classList.add('flex');

        const submitBtn = d.getElementById('l-submit');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Envoi en cours…';
        try {
            await API.contact.submit({
                firstname: nom,
                lastname: 'Simulateur prix',
                email,
                phone: whatsapp,
                project_type: 'cabinetry',
                description: `${est.detail}. Fourchette estimée : ${est.range}.`,
                files: [],
                gdpr_consent: true,
            });
            submitBtn.textContent = 'Demande envoyée ✓';
        } catch (err) {
            errorEl.textContent = "Envoi non confirmé. Vérifiez votre connexion ou utilisez le lien WhatsApp ci-dessous.";
            errorEl.classList.remove('hidden');
            submitBtn.disabled = false;
            submitBtn.textContent = 'Recevoir mon devis détaillé';
        }
    });
};

// Reveal au scroll. Masquage ajouté par JS uniquement : sans JS ou en
// reduced-motion, tout reste visible. Transform/opacity => aucun CLS.
const setupReveal = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!('IntersectionObserver' in window)) return;

    const groups = [
        { sel: '#benefits-grid > div', stagger: true },
        { sel: '#simulateur .text-center.mb-10', stagger: false },
        { sel: '.prose-content h2', stagger: false },
        { sel: '#faq h2, #faq details', stagger: true },
        { sel: '#cta-final > div', stagger: false },
    ];
    const io = new IntersectionObserver((entries, obs) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                obs.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    groups.forEach((g) => {
        d.querySelectorAll(g.sel).forEach((el, i) => {
            el.classList.add('reveal-ready');
            if (g.stagger) el.style.transitionDelay = `${Math.min(i, 6) * 70}ms`;
            io.observe(el);
        });
    });
};

d.addEventListener('DOMContentLoaded', () => {
    initComponents('home');
    applyI18n();
    if (window.lucide) window.lucide.createIcons();
    setupCalculator();
    setupReveal();
});
