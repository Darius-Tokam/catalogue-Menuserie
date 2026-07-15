"""
Server-rendered, SEO-first frontend views proxied under fdkbois.com:

  /blog                -> blog_list   (Gridar-backed article list)
  /blog/<slug>         -> blog_detail (article, 301/404 aware)
  /project.html?id=..  -> project_detail (SSR of a portfolio project)

These render full HTML server-side (title, meta, canonical, OG, JSON-LD,
hreflang) so crawlers and social scrapers get real content, unlike the static
client-rendered pages. Vercel rewrites the matching paths to this backend.
"""
import json
import os
import re
from datetime import date, datetime

from django.http import Http404, HttpResponsePermanentRedirect, HttpResponseRedirect
from django.shortcuts import render

from . import gridar
from .models import Project

DOMAIN = os.environ.get('FRONTEND_URL', 'https://fdkbois.com').rstrip('/')

_MONTHS = {
    'fr': ['', 'janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet',
           'août', 'septembre', 'octobre', 'novembre', 'décembre'],
    'en': ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July',
           'August', 'September', 'October', 'November', 'December'],
}

UI = {
    'fr': {
        'nav_home': 'Accueil', 'nav_about': 'À Propos', 'nav_services': 'Services',
        'nav_portfolio': 'Réalisations', 'nav_blog': 'Blog', 'nav_contact': 'Contact',
        'cta_quote': 'Devis gratuit',
        'footer_about': "DKBOIS, menuiserie et ébénisterie sur mesure à Yaoundé, Cameroun.",
        'footer_links': 'Navigation', 'footer_contact': 'Contact',
        'footer_news': 'Recevez nos actualités et nos conseils.',
        'footer_rights': 'Tous droits réservés.',
        'blog_heading': 'Le Blog', 'blog_intro': "Conseils, savoir-faire et actualités de la menuiserie au Cameroun.",
        'blog_filtered': 'Catégorie :', 'blog_clear_filter': 'Voir tout',
        'min_read': 'min de lecture', 'prev': 'Précédent', 'next': 'Suivant',
        'blog_empty': 'Aucun article pour le moment.',
        'blog_empty_sub': 'Revenez bientôt, de nouveaux articles arrivent.',
        'home': 'Accueil', 'back_to_blog': 'Retour au blog',
        'notfound_title': 'Article introuvable',
        'notfound_body': "Cet article n'existe pas ou a été déplacé.",
        'p_details': 'Détails du projet', 'p_challenge': 'Le Défi', 'p_gallery': 'Galerie',
        'p_sheet': 'Fiche Technique', 'p_materials': 'Matériaux', 'p_duration': 'Durée',
        'p_location': 'Lieu', 'p_finish': 'Finition', 'p_back': 'Retour aux réalisations',
        'p_cta': 'Un projet similaire ?',
    },
    'en': {
        'nav_home': 'Home', 'nav_about': 'About', 'nav_services': 'Services',
        'nav_portfolio': 'Projects', 'nav_blog': 'Blog', 'nav_contact': 'Contact',
        'cta_quote': 'Free quote',
        'footer_about': "DKBOIS, custom carpentry and cabinetmaking in Yaoundé, Cameroon.",
        'footer_links': 'Navigation', 'footer_contact': 'Contact',
        'footer_news': 'Get our news and tips.',
        'footer_rights': 'All rights reserved.',
        'blog_heading': 'The Blog', 'blog_intro': "Tips, craft and news from woodworking in Cameroon.",
        'blog_filtered': 'Category:', 'blog_clear_filter': 'View all',
        'min_read': 'min read', 'prev': 'Previous', 'next': 'Next',
        'blog_empty': 'No articles yet.',
        'blog_empty_sub': 'Check back soon, new articles are coming.',
        'home': 'Home', 'back_to_blog': 'Back to the blog',
        'notfound_title': 'Article not found',
        'notfound_body': "This article does not exist or has moved.",
        'p_details': 'Project details', 'p_challenge': 'The Challenge', 'p_gallery': 'Gallery',
        'p_sheet': 'Specifications', 'p_materials': 'Materials', 'p_duration': 'Duration',
        'p_location': 'Location', 'p_finish': 'Finish', 'p_back': 'Back to projects',
        'p_cta': 'A similar project?',
    },
}

_NAV = [
    ('home', '/index.html'), ('about', '/about.html'), ('services', '/services.html'),
    ('portfolio', '/portfolio.html'), ('blog', '/blog'), ('contact', '/contact.html'),
]


def _lang(request):
    lang = request.GET.get('lang', 'fr')
    return lang if lang in ('fr', 'en') else 'fr'


def _format_date(value, lang):
    """Format an ISO date/datetime string as '15 juillet 2026' / 'July 15, 2026'."""
    if not value:
        return ''
    try:
        if isinstance(value, (date, datetime)):
            d = value
        else:
            d = datetime.fromisoformat(str(value).replace('Z', '+00:00'))
    except (ValueError, TypeError):
        try:
            d = datetime.strptime(str(value)[:10], '%Y-%m-%d')
        except ValueError:
            return ''
    month = _MONTHS[lang][d.month]
    return f"{d.day} {month} {d.year}" if lang == 'fr' else f"{month} {d.day}, {d.year}"


def _toggle_url(request, lang):
    other = 'en' if lang == 'fr' else 'fr'
    params = request.GET.copy()
    params['lang'] = other
    return f"{request.path}?{params.urlencode()}"


def _chrome(request, lang, active):
    """Shared context: nav links, language toggle, UI strings."""
    ui = UI[lang]
    nav_links = [{
        'key': key,
        'href': f"{path}?lang={lang}",
        'label': ui[f'nav_{key}'],
        'active': key == active,
    } for key, path in _NAV]
    return {
        'lang': lang,
        'ui': ui,
        'domain': DOMAIN,
        'nav_links': nav_links,
        'toggle_url': _toggle_url(request, lang),
        'alt_lang_label': 'EN' if lang == 'fr' else 'FR',
    }


def _cache_headers(response):
    response['Cache-Control'] = 'public, max-age=0, s-maxage=300, stale-while-revalidate=600'
    return response


def _abs_url(url):
    """Absolutise a site-relative URL. OG/JSON-LD image URLs must be absolute."""
    if not url:
        return url
    if url.startswith(('http://', 'https://')):
        return url
    if url.startswith('//'):
        return 'https:' + url
    return DOMAIN + (url if url.startswith('/') else '/' + url)


def _json_ld(obj):
    """
    Serialise a dict to JSON safe to embed inside <script>...</script>.

    json.dumps does NOT escape '</script>', '<', '>' or the U+2028/U+2029 line
    separators, so a value containing '</script><script>...' would break out of
    the ld+json block and execute. Escape those to their \\u forms.
    """
    return (
        json.dumps(obj, ensure_ascii=False)
        .replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')
        .replace(' ', '\\u2028').replace(' ', '\\u2029')
    )


def _canonical_suffix(lang):
    """En pages self-canonicalise to ?lang=en; fr (default) stays bare."""
    return '?lang=en' if lang == 'en' else ''


# --------------------------------------------------------------------------- #
# Blog                                                                          #
# --------------------------------------------------------------------------- #

def blog_list(request):
    lang = _lang(request)
    try:
        page = max(1, int(request.GET.get('page', 1)))
    except (TypeError, ValueError):
        page = 1
    category = request.GET.get('category') or None

    data = gridar.get_posts(page=page, page_size=12, category=category, language=lang)
    posts = data.get('results', [])
    for post in posts:
        post['published_display'] = _format_date(post.get('published_at'), lang)

    def page_url(p):
        qs = f"?page={p}&lang={lang}"
        return f"/blog{qs}&category={category}" if category else f"/blog{qs}"

    ctx = _chrome(request, lang, 'blog')
    ctx.update({
        'page_title': ('Blog | DKBOIS - Menuiserie au Cameroun' if lang == 'fr'
                       else 'Blog | DKBOIS - Woodworking in Cameroon'),
        'meta_description': UI[lang]['blog_intro'],
        # Consolidate category/paginated variants onto the canonical list URL
        # (every article is independently discoverable via the sitemap).
        'canonical': f"{DOMAIN}/blog" + _canonical_suffix(lang),
        'posts': posts,
        'count': data.get('count', 0),
        'category': category,
        'has_prev': bool(data.get('previous')),
        'has_next': bool(data.get('next')),
        'prev_url': page_url(data.get('previous')) if data.get('previous') else None,
        'next_url': page_url(data.get('next')) if data.get('next') else None,
    })
    return _cache_headers(render(request, 'portfolio/blog_list.html', ctx))


def _strip_scripts(raw):
    """
    Light hardening of trusted-but-rich Gridar HTML before rendering with |safe.

    Gridar is our own CMS, so this is not a full sanitizer, but it removes the
    obvious script vectors: <script>/<iframe>/<object>/<embed> tags, inline
    on*= event handlers, and javascript: URIs.
    """
    if not raw:
        return ''
    html = re.sub(r'(?is)<(script|iframe|object|embed)\b.*?</\1\s*>', '', raw)
    html = re.sub(r'(?is)<(script|iframe|object|embed)\b[^>]*>', '', html)
    html = re.sub(r'(?is)\son\w+\s*=\s*"[^"]*"', '', html)
    html = re.sub(r"(?is)\son\w+\s*=\s*'[^']*'", '', html)
    html = re.sub(r'(?is)\son\w+\s*=\s*[^\s>]+', '', html)
    html = re.sub(r'(?is)(href|src)\s*=\s*(["\'])\s*javascript:[^"\']*\2', r'\1=\2#\2', html)
    return html


def _article_hreflang(post, translations, lang):
    seen = {lang: post.get('slug')}
    for t in translations:
        tl = t.get('language')
        if tl and t.get('slug') and tl not in seen:
            seen[tl] = t['slug']
    entries = [{'lang': l, 'url': f"{DOMAIN}/blog/{s}?lang={l}"} for l, s in seen.items()]
    default_slug = seen.get('fr') or post.get('slug')
    entries.append({'lang': 'x-default', 'url': f"{DOMAIN}/blog/{default_slug}"})
    return entries


def blog_detail(request, slug):
    lang = _lang(request)
    outcome, payload = gridar.get_post(slug, lang)

    if outcome == 'redirect':
        return HttpResponsePermanentRedirect(f"/blog/{payload}?lang={lang}")
    if outcome != 'ok':
        ctx = _chrome(request, lang, 'blog')
        ctx['page_title'] = f"404 | {UI[lang]['notfound_title']} | DKBOIS"
        return render(request, 'portfolio/blog_404.html', ctx, status=404)

    post = payload
    post['content'] = _strip_scripts(post.get('content', ''))
    post['published_display'] = _format_date(post.get('published_at'), lang)
    canonical = f"{DOMAIN}/blog/{post.get('slug', slug)}"
    excerpt = post.get('excerpt') or ''
    cover = post.get('cover_image') or ''

    article = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        'headline': (post.get('title') or '')[:110],
        'description': excerpt,
        'datePublished': post.get('published_at'),
        'dateModified': post.get('updated_at') or post.get('published_at'),
        'author': {'@type': 'Organization', 'name': post.get('author') or 'DKBOIS'},
        'publisher': {
            '@type': 'Organization', 'name': 'DKBOIS',
            'logo': {'@type': 'ImageObject', 'url': f"{DOMAIN}/image/logoFK.png"},
        },
        'mainEntityOfPage': {'@type': 'WebPage', '@id': canonical},
    }
    if cover:
        article['image'] = [cover]

    breadcrumb = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': UI[lang]['home'], 'item': f"{DOMAIN}/"},
            {'@type': 'ListItem', 'position': 2, 'name': 'Blog', 'item': f"{DOMAIN}/blog"},
            {'@type': 'ListItem', 'position': 3, 'name': post.get('title') or '', 'item': canonical},
        ],
    }

    ctx = _chrome(request, lang, 'blog')
    ctx.update({
        'post': post,
        'page_title': f"{post.get('title', '')} | DKBOIS",
        'meta_description': excerpt[:160],
        'canonical': canonical,
        'hreflang': _article_hreflang(post, gridar.get_translations(slug), lang),
        'jsonld_article': _json_ld(article),
        'jsonld_breadcrumb': _json_ld(breadcrumb),
    })
    return _cache_headers(render(request, 'portfolio/blog_detail.html', ctx))


# --------------------------------------------------------------------------- #
# Project detail (SSR of the portfolio project page)                           #
# --------------------------------------------------------------------------- #

_LEGACY_ID = re.compile(r'^p\d+$', re.IGNORECASE)


def _resolve_image(url):
    if not url:
        return ''
    if url.startswith(('http://', 'https://', '//')):
        return url
    return url if url.startswith('/') else f"/{url}"


def _pick(obj, base, lang):
    return getattr(obj, f"{base}_{lang}", '') or getattr(obj, f"{base}_fr", '') or ''


def project_detail(request):
    lang = _lang(request)
    slug = request.GET.get('slug') or request.GET.get('id')

    if not slug:
        return HttpResponseRedirect(f"/portfolio.html?lang={lang}")

    try:
        project = Project.objects.get(slug=slug)
    except Project.DoesNotExist:
        # Old numeric ids (p1, p2, ...) were indexed but no longer exist:
        # send their crawl equity to the portfolio instead of a dead 404.
        if _LEGACY_ID.match(slug):
            return HttpResponsePermanentRedirect(f"/portfolio.html?lang={lang}")
        raise Http404('Project not found')

    title = _pick(project, 'title', lang)
    short_desc = _pick(project, 'short_desc', lang)
    full_desc = _pick(project, 'full_desc', lang)
    challenge = _pick(project, 'challenge', lang)
    images = [_resolve_image(i) for i in (project.images or []) if i]
    cover = images[0] if images else ''
    base = f"{DOMAIN}/project.html?id={project.slug}"
    canonical = base + ('&lang=en' if lang == 'en' else '')

    p = {
        'title': title, 'short_desc': short_desc, 'full_desc': full_desc,
        'challenge': challenge, 'tags': project.tags or [], 'images': images,
        'cover': cover, 'slug': project.slug,
        'material': project.material or '',
        'duration': _pick(project, 'duration', lang) or '—',
        'location': project.location or '—',
        'finish': _pick(project, 'finish', lang) or '—',
    }

    breadcrumb = {
        '@context': 'https://schema.org', '@type': 'BreadcrumbList',
        'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': UI[lang]['home'], 'item': f"{DOMAIN}/"},
            {'@type': 'ListItem', 'position': 2, 'name': UI[lang]['nav_portfolio'], 'item': f"{DOMAIN}/portfolio.html"},
            {'@type': 'ListItem', 'position': 3, 'name': title, 'item': canonical},
        ],
    }
    abs_images = [_abs_url(i) for i in images]
    creative = {
        '@context': 'https://schema.org', '@type': 'CreativeWork',
        'name': title, 'description': short_desc,
        'dateModified': project.updated_at.strftime('%Y-%m-%d') if project.updated_at else None,
        'creator': {'@type': 'Organization', 'name': 'DKBOIS'},
    }
    if abs_images:
        creative['image'] = abs_images

    fallback_desc = (title + ' — DKBOIS, menuiserie sur mesure à Yaoundé.') if lang == 'fr' \
        else (title + ' — DKBOIS, custom woodworking in Yaoundé.')

    ctx = _chrome(request, lang, 'portfolio')
    ctx.update({
        'p': p,
        'page_title': f"{title} | DKBOIS",
        'meta_description': (short_desc or full_desc or fallback_desc)[:160],
        'canonical': canonical,
        'og_image': _abs_url(cover),
        # fr (default) canonicalises to the bare URL, en to &lang=en; hreflang
        # points each language at its own canonical form.
        'hreflang': [
            {'lang': 'fr', 'url': base},
            {'lang': 'en', 'url': base + '&lang=en'},
            {'lang': 'x-default', 'url': base},
        ],
        'jsonld_breadcrumb': _json_ld(breadcrumb),
        'jsonld_creative': _json_ld(creative),
    })
    return _cache_headers(render(request, 'portfolio/project_detail.html', ctx))
