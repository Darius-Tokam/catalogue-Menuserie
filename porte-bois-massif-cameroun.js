import { initComponents } from './components.js';
import { initLandingConfigurateur, initReveal } from './configurateur-landing.js';

// Prix indicatif de l'ouvrant fini (FCFA), avant coefficients.
// Aligne sur la fourchette porte du simulateur general : 90 000 a 350 000.
const BASE_TYPE = { interieure: 90000, entree: 180000, double: 300000 };
// Le motif geometrique se dessine puis se taille piece par piece : c'est le
// poste de main-d'oeuvre le plus lourd du vantail.
const STYLE = { panneaux: 1.0, lamelles: 1.15, geometrique: 1.3 };
const ESSENCE = { ayous: 0.8, sapelli: 1.0, iroko: 1.15 };
const VILLE = { yaounde: 1.0, douala: 1.05, autre: 1.0 };
// Bati sur mesure, pose, reglage des paumelles et serrure.
const POSE = { fourniture: 1.0, pose: 1.25 };

const LABELS = {
    interieure: 'intérieure', entree: "d'entrée", double: 'double battant',
    panneaux: 'à panneaux classiques', lamelles: 'à lamelles', geometrique: 'à motif géométrique',
    iroko: 'iroko', sapelli: 'sapelli', ayous: 'ayous',
    fourniture: 'fourniture seule', pose: 'bâti et pose compris',
    yaounde: 'Yaoundé', douala: 'Douala', autre: 'autre ville',
};

const prix = (s) => (BASE_TYPE[s.type] || 90000)
    * (STYLE[s.style] || 1)
    * (ESSENCE[s.essence] || 1)
    * (POSE[s.pose] || 1)
    * (VILLE[s.ville] || 1);

const recap = (s) => `Porte ${LABELS[s.type]} ${LABELS[s.style]} en ${LABELS[s.essence]}, ${LABELS[s.pose]}, à ${LABELS[s.ville]}`;

document.addEventListener('DOMContentLoaded', () => {
    initComponents('home');
    if (window.lucide) window.lucide.createIcons();
    const mesures = ['largeur','hauteur'].map((key) => document.getElementById('k-' + key));
    const error = document.getElementById('mesure-erreur');
    for (const input of mesures) input.addEventListener('input', () => {
        error.textContent = '';
        mesures.forEach((el) => el.removeAttribute('aria-invalid'));
    });
    function dimensions() {
        const valeurs = mesures.map((el) => el.value.trim().replace(',', '.'));
        if (valeurs.every((v) => !v)) return '';
        const invalid = valeurs.findIndex((v) => !/^\d+(?:\.\d{1,2})?$/.test(v) || Number(v) <= 0);
        if (invalid !== -1) {
            error.textContent = 'Entrez la largeur et la hauteur en cm, avec deux décimales au maximum, ou laissez les deux champs vides.';
            mesures[invalid].setAttribute('aria-invalid', 'true');
            mesures[invalid].focus();
            return null;
        }
        return '. Ouverture (largeur × hauteur) ' + valeurs.map((v) => v.replace('.', ',')).join(' × ') + ' cm';
    }
    initLandingConfigurateur({
        details: dimensions,
        fields: ['type', 'style', 'essence'],
        defaults: { ville: 'yaounde', pose: 'fourniture' },
        price: prix,
        recap,
        leadLabel: 'Configurateur porte',
        waIntro: 'Bonjour DKBOIS, voici ma configuration de porte.',
    });
    initReveal();
});
