export function createFooter() {
    const footer = document.createElement('footer');
    footer.className = 'bg-white pt-20 border-t border-oak/10';

    footer.innerHTML = `
        <div class="container mx-auto px-6 pb-12 max-w-7xl">
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-16">
                <!-- Brand -->
                <div class="space-y-6">
                    <a href="index.html" class="flex items-center gap-2 group">
                         <img src="/image/logo-nav.webp" srcset="/image/logo-nav.webp 1x, /image/logo-nav-2x.webp 2x" alt="DKbois Logo" class="h-24 w-auto object-contain group-hover:opacity-80 transition-all">
                    </a>
                    <p class="text-walnut/70 text-sm leading-relaxed" data-i18n="footer.about"></p>
                    <div class="flex gap-4 text-oak">
                        <a href="#" aria-label="Instagram"><i data-lucide="instagram" class="w-5 h-5 hover:text-gold transition-colors" aria-hidden="true"></i></a>
                        <a href="#" aria-label="Facebook"><i data-lucide="facebook" class="w-5 h-5 hover:text-gold transition-colors" aria-hidden="true"></i></a>
                        <a href="#" aria-label="LinkedIn"><i data-lucide="linkedin" class="w-5 h-5 hover:text-gold transition-colors" aria-hidden="true"></i></a>
                    </div>
                </div>

                <!-- Quick Links -->
                <div>
                    <h3 class="font-serif font-bold text-walnut mb-6" data-i18n="footer.links"></h3>
                    <ul class="space-y-3 text-sm text-walnut/80">
                        <li><a href="index.html" class="hover:text-oak transition-colors" data-i18n="nav.home"></a></li>
                        <li><a href="about.html" class="hover:text-oak transition-colors" data-i18n="nav.about"></a></li>
                        <li><a href="mathurin-defehe.html" class="hover:text-gold transition-colors font-serif" data-i18n="nav.mathurin"></a></li>
                        <li><a href="services.html" class="hover:text-oak transition-colors" data-i18n="nav.services"></a></li>
                        <li><a href="portfolio.html" class="hover:text-oak transition-colors" data-i18n="nav.portfolio"></a></li>
                        <li><a href="/blog" class="hover:text-oak transition-colors" data-i18n="nav.blog"></a></li>
                        <li><a href="contact.html" class="hover:text-oak transition-colors" data-i18n="nav.contact"></a></li>
                    </ul>
                </div>

                <!-- Contact -->
                <div>
                    <h3 class="font-serif font-bold text-walnut mb-6" data-i18n="footer.contact"></h3>
                    <ul class="space-y-4 text-sm text-walnut/80">
                        <li class="flex gap-3">
                            <i data-lucide="map-pin" class="w-5 h-5 text-oak flex-shrink-0 mt-1" aria-hidden="true"></i>
                            <span>Yaoundé, Quartier Mendong<br>Cameroun</span>
                        </li>
                        <li class="flex gap-3">
                            <i data-lucide="phone" class="w-5 h-5 text-oak flex-shrink-0 mt-1" aria-hidden="true"></i>
                            <a href="tel:+237694469929" class="hover:text-gold transition-colors">+237 6 94 46 99 29</a>
                        </li>
                        <li class="flex gap-3">
                            <i data-lucide="mail" class="w-5 h-5 text-oak flex-shrink-0 mt-1" aria-hidden="true"></i>
                            <a href="mailto:defehekamdemfobhamathurin@gmail.com" class="hover:text-gold transition-colors">defehekamdemfobhamathurin@gmail.com</a>
                        </li>
                    </ul>
                </div>

                <!-- Newsletter -->
                <div>
                    <h3 class="font-serif font-bold text-walnut mb-6">Newsletter</h3>
                    <p class="text-sm text-walnut/70 mb-4" data-i18n="interface.newsletter">Recevez nos actualités et nos conseils.</p>
                     <form id="mailchimp-form" class="flex">
                        <input type="email" placeholder="Votre email" class="w-full bg-white border border-oak/20 py-2 px-3 text-sm focus:outline-none focus:border-gold rounded-l-sm" required>
                        <button type="submit" class="bg-oak text-white px-3 hover:bg-gold transition-colors rounded-r-sm" aria-label="S'inscrire à la newsletter"><i data-lucide="arrow-right" class="w-4 h-4" aria-hidden="true"></i></button>
                    </form>
                </div>
            </div>

            <!-- Pages sur mesure : lien interne site-wide vers chaque landing.
                 Sans ce bloc elles restent orphelines et ne se positionnent pas. -->
            <div class="border-t border-oak/10 mt-12 pt-8">
                <h3 class="font-serif font-bold text-walnut mb-4 text-sm" data-i18n="interface.estimateShort">Estimez votre projet</h3>
                <ul class="flex flex-wrap gap-x-6 gap-y-2 text-sm text-walnut/80">
                    <li><a href="/cuisine-bois-massif-cameroun" class="hover:text-oak transition-colors" data-i18n="interface.kitchen">Cuisine en bois massif</a></li>
                    <li><a href="/salon-en-bois-cameroun" class="hover:text-oak transition-colors" data-i18n="interface.living">Salon en bois</a></li>
                    <li><a href="/lit-bois-massif-cameroun" class="hover:text-oak transition-colors" data-i18n="interface.bed">Lit en bois massif</a></li>
                    <li><a href="/table-bois-massif-cameroun" class="hover:text-oak transition-colors" data-i18n="interface.table">Table en bois massif</a></li>
                    <li><a href="/porte-bois-massif-cameroun" class="hover:text-oak transition-colors" data-i18n="interface.door">Porte en bois massif</a></li>
                    <li><a href="/plafond-bois-cameroun" class="hover:text-oak transition-colors" data-i18n="interface.ceiling">Plafond en bois</a></li>
                    <li><a href="/prix-menuiserie-cameroun" class="hover:text-oak transition-colors" data-i18n="interface.prices">Prix de la menuiserie</a></li>
                    <li><a href="/ebeniste-yaounde-devis" class="hover:text-oak transition-colors" data-i18n="interface.cabinetmaker">Ébéniste à Yaoundé</a></li>
                    <li><a href="/menuisier-douala" class="hover:text-oak transition-colors" data-i18n="interface.douala">Menuisier à Douala</a></li>
                </ul>
            </div>

            <div class="border-t border-oak/10 mt-8 pt-8 flex flex-col md:flex-row justify-between items-center text-xs text-walnut/60">
                <p>&copy; 2024 DKbois. <span data-i18n="footer.rights"></span></p>
                <div class="flex gap-6 mt-4 md:mt-0">
                    <a href="#" class="hover:text-oak" data-i18n="interface.legal">Mentions Légales</a>
                    <a href="#" class="hover:text-oak" data-i18n="interface.privacy">Politique de confidentialité</a>
                </div>
            </div>
        </div>
    `;

    return footer;
}

export function initFooter() {
    const footerPlaceholder = document.getElementById('footer-placeholder');
    if (footerPlaceholder) {
        const footer = createFooter();
        footerPlaceholder.replaceWith(footer);
    }
}
