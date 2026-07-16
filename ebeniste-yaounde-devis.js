import { initComponents } from './components.js';
import { translations } from './data.js';
import { API } from './api-config.js';

const d = document;
const WHATSAPP_NUMBER = '237694469929';

// Fourchettes indicatives en FCFA par type de meuble [min, max].
const BASE_PRICE = {
    table: [120000, 450000],
    armoire: [250000, 900000],
    lit: [150000, 500000],
    salon: [300000, 1200000],
    cuisine: [600000, 2500000],
    bibliotheque: [180000, 700000],
    porte: [90000, 350000],
    bureau: [150000, 600000],
    autre: [150000, 800000],
};
const SIZE_FACTOR = { petit: 0.8, moyen: 1.0, grand: 1.3 };
const TYPE_LABELS = {
    table: 'Table', armoire: 'Armoire / dressing', lit: 'Lit', salon: 'Salon / canapé',
    cuisine: 'Cuisine', bibliotheque: 'Bibliothèque', porte: 'Porte', bureau: 'Bureau', autre: 'Autre',
};

const fcfa = (n) => `${Math.round(n / 10000) * 10000}`.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' FCFA';

// Applique les libellés FR (navbar/footer utilisent data-i18n, vides sans ça).
const applyI18n = () => {
    const t = translations.fr;
    d.querySelectorAll('[data-i18n]').forEach((el) => {
        const val = el.dataset.i18n.split('.').reduce((a, k) => a && a[k], t);
        if (val) el.innerHTML = val;
    });
};

const estimate = (type, taille) => {
    const base = BASE_PRICE[type] || BASE_PRICE.autre;
    const factor = SIZE_FACTOR[taille] || 1;
    return [base[0] * factor, base[1] * factor];
};

const setupPhoto = () => {
    const input = d.getElementById('f-photo');
    const label = d.getElementById('f-photo-label');
    const preview = d.getElementById('f-photo-preview');
    if (!input) return;
    input.addEventListener('change', () => {
        const file = input.files[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
            label.textContent = 'Photo trop lourde (max 5 Mo)';
            input.value = '';
            return;
        }
        label.textContent = file.name;
        const reader = new FileReader();
        reader.onload = (e) => {
            preview.innerHTML = `<img src="${e.target.result}" alt="Aperçu" class="h-32 rounded-sm object-cover border border-oak/10">`;
        };
        reader.readAsDataURL(file);
    });
};

const setupForm = () => {
    const form = d.getElementById('devis-form');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const errorEl = d.getElementById('f-error');
        errorEl.classList.add('hidden');

        const type = d.getElementById('f-type').value;
        const taille = d.getElementById('f-taille').value;
        const budget = d.getElementById('f-budget').value;
        const dims = d.getElementById('f-dims').value.trim();
        const nom = d.getElementById('f-nom').value.trim();
        const whatsapp = d.getElementById('f-whatsapp').value.trim();
        const email = d.getElementById('f-email').value.trim();
        const consent = d.getElementById('f-consent').checked;
        const photoFile = d.getElementById('f-photo').files[0];

        if (!type || !taille || !nom || !whatsapp || !email || !consent) {
            errorEl.textContent = 'Merci de remplir le type, la taille, votre nom, WhatsApp, e-mail et le consentement.';
            errorEl.classList.remove('hidden');
            return;
        }

        // 1. Estimation immédiate (client, marche même si le backend est indisponible)
        const [min, max] = estimate(type, taille);
        const rangeText = `${fcfa(min)} à ${fcfa(max)}`;
        d.getElementById('devis-range').textContent = rangeText;

        const summary = [
            `Type : ${TYPE_LABELS[type] || type}`,
            `Taille : ${taille}`,
            dims ? `Dimensions : ${dims}` : null,
            budget ? `Budget indicatif : ${budget} FCFA` : null,
            `Estimation indicative : ${rangeText}`,
        ].filter(Boolean).join('\n');

        // Lien WhatsApp pré-rempli (filet de sécurité si l'API échoue)
        const waText = `Bonjour DKBOIS, je souhaite un devis d'ébéniste à Yaoundé.\n${summary}\nNom : ${nom}`;
        d.getElementById('devis-wa').href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`;

        const result = d.getElementById('devis-result');
        result.classList.remove('hidden');
        if (window.lucide) window.lucide.createIcons();
        result.scrollIntoView({ behavior: 'smooth', block: 'center' });

        // 2. Envoi du lead (upload photo puis contact). Best-effort : l'estimation
        //    et le lien WhatsApp restent valides même si un appel échoue.
        const submitBtn = d.getElementById('f-submit');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Envoi en cours…';
        try {
            let files = [];
            if (photoFile) {
                try {
                    const up = await API.upload.image(photoFile);
                    if (up && up.url) files = [up.url];
                } catch (_) { /* photo optionnelle : on continue sans */ }
            }
            await API.contact.submit({
                firstname: nom,
                lastname: 'Devis en ligne',
                email,
                phone: whatsapp,
                project_type: 'cabinetry',
                description: summary,
                files,
                gdpr_consent: true,
            });
            submitBtn.textContent = 'Demande envoyée ✓';
        } catch (err) {
            console.error('Lead submit error:', err);
            // On ne bloque pas l'utilisateur : le lien WhatsApp prend le relais.
            submitBtn.disabled = false;
            submitBtn.textContent = 'Recevoir mon estimation et mon devis';
        }
    });
};

// Reveal au scroll. Le masquage (.reveal-ready) n'est ajouté qu'ici : si ce JS
// ne tourne pas, ou en reduced-motion, tout le contenu reste visible par défaut.
const setupReveal = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!('IntersectionObserver' in window)) return;

    const groups = [
        { sel: '#benefits-grid > div', stagger: true },
        { sel: '#estimateur .text-center.mb-10, #devis-form', stagger: false },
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
    setupPhoto();
    setupForm();
    setupReveal();
});
