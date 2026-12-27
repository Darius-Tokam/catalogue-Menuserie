/**
 * Configurateur partage par les landings produit DKBOIS.
 *
 * Chaque landing decrit ses etapes dans le HTML (.step[data-step] +
 * .opt[data-field][data-value]) et passe ici sa formule de prix et son
 * libelle de recapitulatif. Le parcours, la validation, l'envoi du lead et
 * le lien WhatsApp sont identiques partout : les dupliquer par page etait la
 * source des ecarts de comportement entre landings.
 *
 * La page doit livrer son outil : sans JS le formulaire de contact reste
 * accessible plus bas, et le configurateur ne masque jamais du contenu.
 */
import { API } from './api-config.js';

const d = document;
const WHATSAPP_NUMBER = '237694469929';

/** Arrondit a la dizaine de milliers et espace les milliers : 1 250 000 FCFA. */
export const fcfa = (n) =>
    `${Math.round(n / 10000) * 10000}`.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' FCFA';

export function initLandingConfigurateur({
    fields, defaults = {}, price, recap, details,
    projectType = 'interior', leadLabel = 'Configurateur', waIntro,
}) {
    const state = { ...defaults };
    fields.forEach((f) => { if (!(f in state)) state[f] = null; });

    const total = fields.length;
    let step = 1;
    let estimate = null;
    const clearShare = () => {
        const wa = d.getElementById('k-wa');
        wa.removeAttribute('href');
        wa.classList.add('hidden');
        wa.classList.remove('flex');
    };
    if (details) d.getElementById('k-form').addEventListener('input', clearShare);
    const invalidate = () => {
        if (!details || !estimate) return;
        estimate = null;
        clearShare();
        d.getElementById('k-result').classList.add('hidden');
    };

    const renderStep = () => {
        d.querySelectorAll('.step').forEach((el) => {
            el.classList.toggle('hidden', Number(el.dataset.step) !== step);
        });
        for (let i = 1; i <= total; i += 1) {
            const bar = d.getElementById(`bar-${i}`);
            if (!bar) continue;
            bar.classList.toggle('bg-gold', i <= step);
            bar.classList.toggle('bg-oak/15', i > step);
        }
        d.getElementById('k-prev').classList.toggle('hidden', step === 1);
        const next = d.getElementById('k-next');
        next.textContent = step === total ? 'Voir mon estimation' : 'Continuer';
        next.disabled = !state[fields[step - 1]];
    };

    const compute = () => {
        const mid = price(state);
        estimate = {
            range: `${fcfa(mid * 0.85)} à ${fcfa(mid * 1.15)}`,
            recap: recap(state),
        };
        return estimate;
    };

    d.querySelectorAll('.opt').forEach((btn) => {
        btn.addEventListener('click', () => {
            invalidate();
            const { field, value } = btn.dataset;
            state[field] = value;
            btn.closest('.step').querySelectorAll(`.opt[data-field="${field}"]`)
                .forEach((o) => o.classList.toggle('selected', o === btn));
            d.getElementById('k-next').disabled = false;
        });
    });

    // Champs libres optionnels (ville, finition...) : id `k-<champ>`.
    Object.keys(defaults).forEach((champ) => {
        const el = d.getElementById(`k-${champ}`);
        if (el) el.addEventListener('change', () => { invalidate(); state[champ] = el.value; });
    });

    d.getElementById('k-prev').addEventListener('click', () => {
        if (step > 1) { invalidate(); step -= 1; renderStep(); }
    });

    d.getElementById('k-next').addEventListener('click', () => {
        if (!state[fields[step - 1]]) return;
        if (step < total) { step += 1; renderStep(); return; }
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

        const extra = details ? details() : '';
        if (extra === null || (details && !estimate)) return;
        const est = estimate || compute();
        const resume = `${est.recap}${extra}\nEstimation : ${est.range}\nNom : ${nom}`;
        const wa = d.getElementById('k-wa');
        wa.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`${waIntro}\n${resume}`)}`;
        wa.classList.remove('hidden');
        wa.classList.add('flex');

        const btn = d.getElementById('k-submit');
        btn.disabled = true;
        btn.textContent = 'Envoi en cours…';
        try {
            await API.contact.submit({
                firstname: nom,
                lastname: leadLabel,
                email,
                phone: whatsapp,
                project_type: projectType,
                description: `${est.recap}${extra}. Estimation : ${est.range}.`,
                files: [],
                gdpr_consent: true,
            });
            btn.textContent = 'Demande envoyée ✓';
        } catch (err) {
            errorEl.textContent = "Envoi non confirmé. Vérifiez votre connexion ou utilisez le lien WhatsApp ci-dessous.";
            errorEl.classList.remove('hidden');
            btn.disabled = false;
            btn.textContent = 'Recevoir mon récapitulatif';
        }
    });

    renderStep();
}

/**
 * Reveal au scroll. Le masquage est ajoute par JS uniquement : sans JS ou en
 * reduced-motion tout reste visible, et opacity/transform n'induisent aucun CLS.
 */
export function initReveal(groups = [
    { sel: '#benefits-grid > div', stagger: true },
    { sel: '#configurateur .text-center.mb-10', stagger: false },
    { sel: '.prose-content h2', stagger: false },
    { sel: '#galerie figure', stagger: true },
    { sel: '#faq h2, #faq details', stagger: true },
    { sel: '#cta-final > div', stagger: false },
]) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!('IntersectionObserver' in window)) return;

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
}
