import { initComponents } from './components.js';
import { initReveal } from './configurateur-landing.js';
import { API } from './api-config.js';

/**
 * Calculateur de surface pour un plafond en bois.
 *
 * Pourquoi il ne donne PAS de prix, contrairement aux autres landings : la
 * grille du site (voir prix-menuiserie-cameroun.js) couvre portes, placards,
 * meubles, tables, cuisines, lits et bibliotheques. Le plafond n'y figure pas,
 * et aucun prix au metre carre n'est documente nulle part dans le depot.
 * Afficher un montant reviendrait a l'inventer, puis a laisser le menuisier
 * expliquer au client pourquoi le devis ne correspond pas.
 *
 * Ce que le calculateur fait a la place, et qui est verifiable : de la
 * geometrie. Il rend la surface nette, la marge de coupe correspondant a la
 * pose choisie, et la surface a commander. La marge est AFFICHEE, pas cachee
 * dans le calcul, pour que le client puisse la discuter avec le menuisier.
 *
 * Le jour ou le prix au metre carre est connu, il s'ajoute ici en une ligne.
 */

const d = document;
const WHATSAPP_NUMBER = '237694469929';

// Marge de coupe habituelle en menuiserie, selon l'angle de pose. Une lame
// posee droite se coupe a 90 degres et se raboute ; en chevrons chaque lame
// est coupee en biais, donc la chute grimpe. Les caissons ajoutent les
// traverses de l'ossature.
const MARGE = { lambris: 0.10, chevrons: 0.18, caissons: 0.25 };

const LABELS = {
    lambris: 'lambris droit', chevrons: 'chevrons', caissons: 'caissons',
    iroko: 'iroko', sapelli: 'sapelli', ayous: 'ayous',
    yaounde: 'Yaoundé', douala: 'Douala', autre: 'autre ville',
    oui: 'avec éclairage encastré', non: 'sans éclairage encastré',
};

const state = { pose: null, essence: null, ville: 'yaounde', eclairage: 'non' };
const CHAMPS = ['pose', 'essence'];
let etape = 1;
let resultat = null;

const nombre = (n) => n.toFixed(1).replace('.0', '').replace('.', ',');

const rendreEtape = () => {
    d.querySelectorAll('.step').forEach((el) => {
        el.classList.toggle('hidden', Number(el.dataset.step) !== etape);
    });
    [1, 2, 3].forEach((i) => {
        const bar = d.getElementById(`bar-${i}`);
        bar.classList.toggle('bg-gold', i <= etape);
        bar.classList.toggle('bg-oak/15', i > etape);
    });
    d.getElementById('k-prev').classList.toggle('hidden', etape === 1);
    const next = d.getElementById('k-next');
    next.textContent = etape === 3 ? 'Calculer ma surface' : 'Continuer';
    next.disabled = etape < 3 ? !state[CHAMPS[etape - 1]] : false;
};

const calculer = () => {
    const L = Math.max(0, parseFloat(d.getElementById('k-longueur').value) || 0);
    const l = Math.max(0, parseFloat(d.getElementById('k-largeur').value) || 0);
    const nette = L * l;
    const marge = MARGE[state.pose] ?? 0.1;
    resultat = {
        nette,
        margePct: Math.round(marge * 100),
        commander: nette * (1 + marge),
        recap: `Plafond ${LABELS[state.pose]} en ${LABELS[state.essence]}, ${nombre(L)} m x ${nombre(l)} m, ${LABELS[state.eclairage]}, à ${LABELS[state.ville]}`,
    };
    return resultat;
};

const setup = () => {
    d.querySelectorAll('.opt').forEach((btn) => {
        btn.addEventListener('click', () => {
            const { field, value } = btn.dataset;
            state[field] = value;
            btn.closest('.step').querySelectorAll(`.opt[data-field="${field}"]`)
                .forEach((o) => o.classList.toggle('selected', o === btn));
            d.getElementById('k-next').disabled = false;
        });
    });

    ['ville', 'eclairage'].forEach((champ) => {
        const el = d.getElementById(`k-${champ}`);
        if (el) el.addEventListener('change', () => { state[champ] = el.value; });
    });

    d.getElementById('k-prev').addEventListener('click', () => {
        if (etape > 1) { etape -= 1; rendreEtape(); }
    });

    d.getElementById('k-next').addEventListener('click', () => {
        if (etape < 3) {
            if (!state[CHAMPS[etape - 1]]) return;
            etape += 1;
            rendreEtape();
            return;
        }
        const r = calculer();
        const erreur = d.getElementById('k-dimensions-erreur');
        if (r.nette <= 0) {
            erreur.textContent = 'Entrez une longueur et une largeur en mètres.';
            erreur.classList.remove('hidden');
            return;
        }
        erreur.classList.add('hidden');
        d.getElementById('k-surface-nette').textContent = `${nombre(r.nette)} m²`;
        d.getElementById('k-surface-commander').textContent = `${nombre(r.commander)} m²`;
        d.getElementById('k-marge').textContent = `${r.margePct} %`;
        d.getElementById('k-recap').textContent = r.recap;
        const bloc = d.getElementById('k-result');
        bloc.classList.remove('hidden');
        if (window.lucide) window.lucide.createIcons();
        bloc.scrollIntoView({ behavior: 'smooth', block: 'center' });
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

        const r = resultat || calculer();
        const resume = `${r.recap}\nSurface nette : ${nombre(r.nette)} m²\nÀ prévoir avec ${r.margePct} % de coupe : ${nombre(r.commander)} m²\nNom : ${nom}`;
        const wa = d.getElementById('k-wa');
        wa.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Bonjour DKBOIS, voici mon projet de plafond en bois.\n${resume}`)}`;
        wa.classList.remove('hidden');
        wa.classList.add('flex');

        const btn = d.getElementById('k-submit');
        btn.disabled = true;
        btn.textContent = 'Envoi en cours…';
        try {
            await API.contact.submit({
                firstname: nom,
                lastname: 'Plafond bois',
                email,
                phone: whatsapp,
                project_type: 'interior',
                description: `${r.recap}. Surface nette ${nombre(r.nette)} m², à prévoir ${nombre(r.commander)} m² avec ${r.margePct} % de coupe.`,
                files: [],
                gdpr_consent: true,
            });
            btn.textContent = 'Demande envoyée ✓';
        } catch (err) {
            console.error('Lead submit error:', err);
            btn.disabled = false;
            btn.textContent = 'Recevoir mon devis au m²';
        }
    });

    rendreEtape();
};

document.addEventListener('DOMContentLoaded', () => {
    initComponents('home');
    if (window.lucide) window.lucide.createIcons();
    setup();
    initReveal();
});
