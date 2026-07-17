import { initComponents } from './components.js';
import { translations } from './data.js';
import { API } from './api-config.js';

const d = document;
const WHATSAPP_NUMBER = '237694469929';

// Prix indicatif au mètre linéaire de meubles (FCFA), ajusté par les coefficients.
const BASE_PER_ML = 200000;
const ML = { petite: 3, moyenne: 5, grande: 8 };
// Essences locales camerounaises : l'ayous est le plus accessible, l'iroko le plus dense/durable.
const ESSENCE_FACTOR = { ayous: 0.8, sapelli: 1.0, iroko: 1.15 };
const STYLE_FACTOR = { contemporain: 1.15, classique: 1.0, rustique: 1.05 };
const VILLE_FACTOR = { yaounde: 1.0, douala: 1.05, autre: 1.0 };
const LABELS = {
    iroko: 'iroko', sapelli: 'sapelli', ayous: 'ayous',
    contemporain: 'contemporain', classique: 'classique', rustique: 'rustique',
    petite: 'petite', moyenne: 'moyenne', grande: 'grande',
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

const state = { essence: null, style: null, taille: null, ville: 'yaounde' };
let step = 1;
let estimate = null;

const FIELD_BY_STEP = { 1: 'essence', 2: 'style', 3: 'taille' };

const renderStep = () => {
    d.querySelectorAll('.step').forEach((el) => {
        el.classList.toggle('hidden', Number(el.dataset.step) !== step);
    });
    [1, 2, 3].forEach((i) => {
        const bar = d.getElementById(`bar-${i}`);
        bar.classList.toggle('bg-gold', i <= step);
        bar.classList.toggle('bg-oak/15', i > step);
    });
    d.getElementById('k-prev').classList.toggle('hidden', step === 1);
    const next = d.getElementById('k-next');
    next.textContent = step === 3 ? 'Voir mon estimation' : 'Continuer';
    next.disabled = !state[FIELD_BY_STEP[step]];
};

const compute = () => {
    const ml = ML[state.taille] || 5;
    const mid = BASE_PER_ML * ml
        * (ESSENCE_FACTOR[state.essence] || 1)
        * (STYLE_FACTOR[state.style] || 1)
        * (VILLE_FACTOR[state.ville] || 1);
    estimate = {
        range: `${fcfa(mid * 0.85)} à ${fcfa(mid * 1.15)}`,
        recap: `Cuisine ${LABELS[state.taille]} (~${ml} m linéaires) en ${LABELS[state.essence]}, style ${LABELS[state.style]}, à ${LABELS[state.ville]}`,
    };
    return estimate;
};

const setupWizard = () => {
    d.querySelectorAll('.opt').forEach((btn) => {
        btn.addEventListener('click', () => {
            const { field, value } = btn.dataset;
            state[field] = value;
            // une seule option sélectionnée par étape
            btn.closest('.step').querySelectorAll(`.opt[data-field="${field}"]`)
                .forEach((o) => o.classList.toggle('selected', o === btn));
            d.getElementById('k-next').disabled = false;
        });
    });

    const villeSel = d.getElementById('k-ville');
    if (villeSel) villeSel.addEventListener('change', () => { state.ville = villeSel.value; });

    d.getElementById('k-prev').addEventListener('click', () => {
        if (step > 1) { step -= 1; renderStep(); }
    });

    d.getElementById('k-next').addEventListener('click', () => {
        if (!state[FIELD_BY_STEP[step]]) return;
        if (step < 3) { step += 1; renderStep(); return; }
        const est = compute();
        d.getElementById('k-range').textContent = est.range;
        d.getElementById('k-recap').textContent = est.recap;
        const result = d.getElementById('k-result');
        result.classList.remove('hidden');
        if (window.lucide) window.lucide.createIcons();
        result.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    d.getElementById('k-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errorEl = d.getElementById('k-error');
        errorEl.classList.add('hidden');

        const nom = d.getElementById('k-nom').value.trim();
        const whatsapp = d.getElementById('k-whatsapp').value.trim();
        const email = d.getElementById('k-email').value.trim();
        const consent = d.getElementById('k-consent').checked;
        if (!nom || !whatsapp || !email || !consent) {
            errorEl.textContent = 'Merci de remplir votre nom, WhatsApp, e-mail et le consentement.';
            errorEl.classList.remove('hidden');
            return;
        }

        const est = estimate || compute();
        const summary = `${est.recap}\nEstimation : ${est.range}\nNom : ${nom}`;
        const wa = d.getElementById('k-wa');
        wa.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('Bonjour DKBOIS, voici ma configuration de cuisine.\n' + summary)}`;
        wa.classList.remove('hidden');
        wa.classList.add('flex');

        const btn = d.getElementById('k-submit');
        btn.disabled = true;
        btn.textContent = 'Envoi en cours…';
        try {
            await API.contact.submit({
                firstname: nom,
                lastname: 'Configurateur cuisine',
                email,
                phone: whatsapp,
                project_type: 'interior',
                description: `${est.recap}. Estimation : ${est.range}.`,
                files: [],
                gdpr_consent: true,
            });
            btn.textContent = 'Demande envoyée ✓';
        } catch (err) {
            console.error('Lead submit error:', err);
            btn.disabled = false;
            btn.textContent = 'Recevoir mon récapitulatif';
        }
    });

    renderStep();
};

// Reveal au scroll. Masquage ajouté par JS uniquement : sans JS ou en
// reduced-motion tout reste visible. Transform/opacity => aucun CLS.
const setupReveal = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!('IntersectionObserver' in window)) return;

    const groups = [
        { sel: '#benefits-grid > div', stagger: true },
        { sel: '#configurateur .text-center.mb-10', stagger: false },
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
    setupWizard();
    setupReveal();
});
