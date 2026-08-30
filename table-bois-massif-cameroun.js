import { initComponents } from './components.js';
import { initLandingConfigurateur, initReveal } from './configurateur-landing.js';

// Prix indicatif du plateau + pietement (FCFA), avant coefficients.
// Aligne sur la fourchette table du simulateur general : 120 000 a 450 000.
const BASE_TYPE = { basse: 120000, manger6: 240000, manger10: 380000 };
// Un plateau rond part d'un carre : une partie du bois devient chute, le
// chant courbe demande plus de poncage et le pietement doit etre tourne.
const FORME = { rectangulaire: 1.0, ronde: 1.15, ovale: 1.2 };
const ESSENCE = { ayous: 0.8, sapelli: 1.0, iroko: 1.15 };
const VILLE = { yaounde: 1.0, douala: 1.05, autre: 1.0 };
// Chaise assortie : meme essence, donc indexee sur le coefficient d'essence.
const CHAISE = 35000;

const LABELS = {
    basse: 'basse', manger6: 'de salle à manger 6 places', manger10: 'de salle à manger 8 à 10 places',
    rectangulaire: 'rectangulaire', ronde: 'ronde', ovale: 'ovale',
    iroko: 'iroko', sapelli: 'sapelli', ayous: 'ayous',
    yaounde: 'Yaoundé', douala: 'Douala', autre: 'autre ville',
};

const prix = (s) => {
    const essence = ESSENCE[s.essence] || 1;
    const table = (BASE_TYPE[s.type] || 240000) * (FORME[s.forme] || 1) * essence;
    const chaises = CHAISE * Number(s.chaises || 0) * essence;
    return (table + chaises) * (VILLE[s.ville] || 1);
};

const recap = (s) => {
    const n = Number(s.chaises || 0);
    const chaises = n ? `, avec ${n} chaises assorties` : '';
    return `Table ${LABELS[s.type]} ${LABELS[s.forme]} en ${LABELS[s.essence]}${chaises}, à ${LABELS[s.ville]}`;
};

document.addEventListener('DOMContentLoaded', () => {
    initComponents('home');
    if (window.lucide) window.lucide.createIcons();
    initLandingConfigurateur({
        fields: ['type', 'forme', 'essence'],
        defaults: { ville: 'yaounde', chaises: '0' },
        price: prix,
        recap,
        leadLabel: 'Configurateur table',
        waIntro: 'Bonjour DKBOIS, voici ma configuration de table.',
    });
    initReveal();
});
