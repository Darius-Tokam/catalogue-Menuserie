import { allProjectsFor, projectCard, localizeLinks } from "./catalogue.js";
import { translations, filterOptions } from './data.js';
import { UXEnhancements } from './ux-enhancements.js';
import { initComponents } from './components.js';
import { API } from './api-config.js';

let currentLang = 'fr';
let allProjects = [];
const d = document;

const keyPath = path => path.split('.').reduce((acc, part) => acc && acc[part], translations[currentLang]) || path;
const updateContent = () => d.querySelectorAll('[data-i18n]').forEach(el => el.innerHTML = keyPath(el.dataset.i18n));

const setupLanguage = async () => {
    currentLang = new URLSearchParams(window.location.search).get('lang') === 'en' ? 'en' : 'fr';
    d.documentElement.lang = currentLang;
    const langToggle = d.getElementById('lang-toggle');
    if (langToggle) langToggle.textContent = currentLang === 'fr' ? 'EN' : 'FR';
    const mobileLangToggle = d.getElementById('mobile-lang-toggle');
    if (mobileLangToggle) mobileLangToggle.textContent = currentLang === 'fr' ? 'EN' : 'FR';
    updateContent();
    localizeLinks(d, currentLang);
    initFilters();
    await loadProjects();
};

const switchLanguage = () => {
    currentLang = currentLang === 'fr' ? 'en' : 'fr';
    const url = new URL(window.location);
    if (currentLang === 'en') url.searchParams.set('lang', 'en');
    else url.searchParams.delete('lang');
    window.history.pushState({}, '', url);
    setupLanguage();
};

const populateSelect = (select, options, type) => {
    if (!select) return;
    select.innerHTML = `<option value="all">${keyPath('portfolio_page.filters.' + type)}</option>`;
    options.forEach(opt => select.innerHTML += `<option value="${opt.value}">${opt.label[currentLang]}</option>`);
};

const initFilters = () => {
    populateSelect(d.getElementById('filter-category'), filterOptions.category, 'category');
    populateSelect(d.getElementById('filter-type'), filterOptions.type, 'type');
    populateSelect(d.getElementById('filter-material'), filterOptions.material, 'material');
};

const loadProjects = async () => {
    const grid = d.getElementById('projects-grid');
    const emptyState = d.getElementById('empty-state');
    if (grid && !grid.querySelector('.project-card')) grid.innerHTML = `<p class="col-span-full text-center text-walnut/60 py-12">${currentLang === 'fr' ? 'Chargement…' : 'Loading…'}</p>`;
    if (emptyState) emptyState.classList.add('hidden');

    try {
        const lang = currentLang;
        const projects = await allProjectsFor(page => API.projects.list(lang, { page }));
        if (currentLang !== lang) return;
        allProjects = projects;
        applyFilters();
    } catch (error) {
        console.error('Failed to load projects:', error);
        if (grid && !grid.querySelector('.project-card')) grid.innerHTML = `<p class="col-span-full text-center text-red-600 py-12">${currentLang === 'fr' ? 'Erreur de chargement' : 'Loading error'}</p>`;
    }
};

const applyFilters = () => {
    const filters = {
        category: d.getElementById('filter-category')?.value || 'all',
        type: d.getElementById('filter-type')?.value || 'all',
        material: d.getElementById('filter-material')?.value || 'all',
    };
    const filtered = allProjects.filter(p =>
        Object.keys(filters).every(key => filters[key] === 'all' || p[key] === filters[key])
    );
    renderGrid(filtered);
};

const renderGrid = (projects) => {
    const grid = d.getElementById('projects-grid');
    const emptyState = d.getElementById('empty-state');
    if (!grid) return;
    grid.innerHTML = '';

    if (projects.length === 0) {
        if (emptyState) emptyState.classList.remove('hidden');
        return;
    }
    if (emptyState) emptyState.classList.add('hidden');

    projects.forEach(p => grid.appendChild(projectCard(d, p, currentLang)));
    lucide.createIcons();
};

const setupInteractions = () => {
    d.getElementById('lang-toggle')?.addEventListener('click', switchLanguage);
    d.getElementById('mobile-lang-toggle')?.addEventListener('click', switchLanguage);

    d.querySelectorAll('.filter-select').forEach(sel => sel.addEventListener('change', applyFilters));
    d.getElementById('reset-filters')?.addEventListener('click', () => {
        d.querySelectorAll('.filter-select').forEach(sel => sel.value = 'all');
        applyFilters();
    });
};

d.addEventListener('DOMContentLoaded', () => {
    initComponents('portfolio');
    setupLanguage();
    setupInteractions();
    lucide.createIcons();
    UXEnhancements.runEnhancements();
});
