// Même palette, typographies et motif que la vitrine existante.
const config = {
    theme: {
        extend: {
            colors: {
                oak: '#8B4513',
                walnut: '#3E2723',
                maple: '#F5DEB3',
                offwhite: '#FAF9F6',
                forest: '#2F5233',
                gold: '#D4AF37',
                'gold-hover': '#bfa030',
                'gold-contrast': '#C19F2E'
            },
            fontFamily: {
                serif: ['"Playfair Display"', 'serif'],
                sans: ['"Lato"', 'sans-serif']
            },
            backgroundImage: {
                'wood-pattern': "url('data:image/svg+xml,%3Csvg width='20' height='20' viewBox='0 0 20 20' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%238B4513' fill-opacity='0.05' fill-rule='evenodd'%3E%3Ccircle cx='3' cy='3' r='3'/%3E%3Ccircle cx='13' cy='13' r='3'/%3E%3C/g%3E%3C/svg%3E')"
            }
        }
    }
};
config.content = ['./*.html', './*.js'];
export default config;
