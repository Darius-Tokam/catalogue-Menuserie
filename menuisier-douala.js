import { initComponents } from './components.js';
import { initLandingConfigurateur, initReveal } from './configurateur-landing.js';

// Prix indicatif d'UNE PIECE COMPLETE par nature de projet (FCFA), avant
// coefficients. L'ampleur ramene ensuite a un element seul ou l'etend a
// plusieurs pieces.
const BASE_PROJET = { cuisine: 900000, rangement: 500000, mobilier: 600000, batiment: 450000 };
const AMPLEUR = { element: 0.4, piece: 1.0, plusieurs: 2.2 };
const ESSENCE = { ayous: 0.8, sapelli: 1.0, iroko: 1.15 };
// Priorisation d'atelier : le projet passe devant la file en cours.
const DELAI = { standard: 1.0, urgent: 1.15 };
// Transport du bois et deplacement de l'equipe depuis l'atelier de Mendong.
// La page ne concerne que Douala, le coefficient est donc constant.
const DEPLACEMENT_DOUALA = 1.05;

const LABELS = {
    cuisine: 'Cuisine', rangement: 'Dressing et placards',
    mobilier: 'Mobilier', batiment: 'Menuiserie du bâtiment',
    element: 'un élément', piece: 'une pièce complète', plusieurs: 'plusieurs pièces',
    iroko: 'iroko', sapelli: 'sapelli', ayous: 'ayous',
    standard: 'délai standard', urgent: 'délai urgent',
    akwa: 'Akwa', bonanjo: 'Bonanjo', bonapriso: 'Bonapriso',
    bonamoussadi: 'Bonamoussadi', makepe: 'Makepe', deido: 'Deido',
    logbessou: 'Logbessou', bonaberi: 'Bonabéri', autre: 'Douala',
};

const prix = (s) => (BASE_PROJET[s.projet] || 600000)
    * (AMPLEUR[s.ampleur] || 1)
    * (ESSENCE[s.essence] || 1)
    * (DELAI[s.delai] || 1)
    * DEPLACEMENT_DOUALA;

const recap = (s) => `${LABELS[s.projet]}, ${LABELS[s.ampleur]}, en ${LABELS[s.essence]}, ${LABELS[s.delai]}, à ${LABELS[s.quartier]}`;

document.addEventListener('DOMContentLoaded', () => {
    initComponents('home');
    if (window.lucide) window.lucide.createIcons();
    initLandingConfigurateur({
        fields: ['projet', 'ampleur', 'essence'],
        defaults: { quartier: 'akwa', delai: 'standard' },
        price: prix,
        recap,
        leadLabel: 'Projet Douala',
        waIntro: 'Bonjour DKBOIS, voici mon projet de menuiserie à Douala.',
    });
    initReveal();
});
