import { initComponents } from './components.js';
import { initLandingConfigurateur, initReveal } from './configurateur-landing.js';

// Prix indicatif par place assise (FCFA), structure massive + garnissage.
const BASE_PAR_PLACE = 85000;
const PLACES = { '3places': 3, '5places': 5, '7places': 7 };
// Essences locales : l'ayous est le plus accessible, l'iroko le plus dense.
const ESSENCE = { ayous: 0.8, sapelli: 1.0, iroko: 1.15 };
// Le cuir represente l'ecart le plus fort du configurateur.
const GARNISSAGE = { tissu: 1.0, velours: 1.25, cuir: 1.5 };
const VILLE = { yaounde: 1.0, douala: 1.05, autre: 1.0 };
// Table basse assortie : meme essence, donc indexee sur le coefficient d'essence.
const TABLE_BASSE = 120000;

const LABELS = {
    '3places': '3 places', '5places': '5 places', '7places': '7 places',
    iroko: 'iroko', sapelli: 'sapelli', ayous: 'ayous',
    tissu: 'tissu', velours: 'velours', cuir: 'cuir',
    yaounde: 'Yaoundé', douala: 'Douala', autre: 'autre ville',
};

const prix = (s) => {
    const essence = ESSENCE[s.essence] || 1;
    const assises = BASE_PAR_PLACE * (PLACES[s.composition] || 5)
        * essence * (GARNISSAGE[s.garnissage] || 1);
    const table = s.tablebasse === 'oui' ? TABLE_BASSE * essence : 0;
    return (assises + table) * (VILLE[s.ville] || 1);
};

const recap = (s) => {
    const table = s.tablebasse === 'oui' ? ', avec table basse assortie' : '';
    return `Salon ${LABELS[s.composition]} en ${LABELS[s.essence]}, garnissage ${LABELS[s.garnissage]}${table}, à ${LABELS[s.ville]}`;
};

document.addEventListener('DOMContentLoaded', () => {
    initComponents('home');
    if (window.lucide) window.lucide.createIcons();
    initLandingConfigurateur({
        fields: ['composition', 'essence', 'garnissage'],
        defaults: { ville: 'yaounde', tablebasse: 'non' },
        price: prix,
        recap,
        leadLabel: 'Configurateur salon',
        waIntro: 'Bonjour DKBOIS, voici ma configuration de salon.',
    });
    initReveal();
});
