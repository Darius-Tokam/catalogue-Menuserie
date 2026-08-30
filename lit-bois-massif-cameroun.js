import { initComponents } from './components.js';
import { initLandingConfigurateur, initReveal } from './configurateur-landing.js';

// Prix indicatif du cadre + sommier a lattes (FCFA), avant coefficients.
// Aligne sur la fourchette lit du simulateur general : 150 000 a 500 000.
const BASE_TAILLE = { '1place': 150000, '2places': 240000, king: 320000 };
// Essences locales : l'ayous est le plus accessible, l'iroko le plus dense.
const ESSENCE = { ayous: 0.8, sapelli: 1.0, iroko: 1.15 };
// La tete de lit est la partie la plus visible et la plus travaillee.
const TETE = { simple: 1.0, lamelles: 1.15, capitonnee: 1.3 };
const VILLE = { yaounde: 1.0, douala: 1.05, autre: 1.0 };
// Chevet assorti : meme essence, donc indexe sur le coefficient d'essence.
const CHEVET = 45000;

const LABELS = {
    '1place': 'une place (90 x 190)', '2places': 'deux places (140-160 x 190)', king: 'king (180-200 x 200)',
    iroko: 'iroko', sapelli: 'sapelli', ayous: 'ayous',
    simple: 'panneau simple', lamelles: 'lamelles', capitonnee: 'capitonnée',
    yaounde: 'Yaoundé', douala: 'Douala', autre: 'autre ville',
};

const prix = (s) => {
    const essence = ESSENCE[s.essence] || 1;
    const lit = (BASE_TAILLE[s.taille] || 240000) * essence * (TETE[s.tete] || 1);
    const chevets = CHEVET * Number(s.chevets || 0) * essence;
    return (lit + chevets) * (VILLE[s.ville] || 1);
};

const recap = (s) => {
    const n = Number(s.chevets || 0);
    const chevets = n ? `, avec ${n} chevet${n > 1 ? 's' : ''} assorti${n > 1 ? 's' : ''}` : '';
    return `Lit ${LABELS[s.taille]} en ${LABELS[s.essence]}, tête ${LABELS[s.tete]}${chevets}, à ${LABELS[s.ville]}`;
};

document.addEventListener('DOMContentLoaded', () => {
    initComponents('home');
    if (window.lucide) window.lucide.createIcons();
    initLandingConfigurateur({
        fields: ['taille', 'essence', 'tete'],
        defaults: { ville: 'yaounde', chevets: '0' },
        price: prix,
        recap,
        leadLabel: 'Configurateur lit',
        waIntro: 'Bonjour DKBOIS, voici ma configuration de lit.',
    });
    initReveal();
});
