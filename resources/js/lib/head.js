/** Al navegar sin recargar, deja en <head> los mismos metadatos que el servidor envía en una carga completa. */
export function syncHead(meta) {
    if (!meta) return;

    document.title = meta.title;
    const lang = meta.lang || 'es';
    document.documentElement.lang = lang;

    const setMeta = (attribute, name, content) => {
        let tag = document.head.querySelector(`meta[${attribute}="${name}"]`);
        if (!content) {
            tag?.remove();
            return;
        }
        if (!tag) {
            tag = document.createElement('meta');
            tag.setAttribute(attribute, name);
            document.head.appendChild(tag);
        }
        tag.setAttribute('content', content);
    };

    setMeta('name', 'description', meta.description);
    setMeta('name', 'robots', meta.canonical ? 'max-image-preview:large, max-snippet:-1' : 'noindex');
    setMeta('property', 'og:locale', lang === 'es' ? 'es_CO' : lang.replace('-', '_'));
    setMeta('property', 'og:title', meta.title);
    setMeta('property', 'og:description', meta.description);
    setMeta('property', 'og:url', meta.canonical);
    setMeta('property', 'og:image', meta.image);
    setMeta('name', 'twitter:title', meta.title);
    setMeta('name', 'twitter:description', meta.description);
    setMeta('name', 'twitter:image', meta.image);

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!meta.canonical) {
        canonical?.remove();
    } else {
        if (!canonical) {
            canonical = document.createElement('link');
            canonical.rel = 'canonical';
            document.head.appendChild(canonical);
        }
        canonical.href = meta.canonical;
    }

    // Versión en texto para asistentes de IA.
    document.head.querySelector('link[type="text/markdown"]')?.remove();
    if (meta.markdown) {
        const text = document.createElement('link');
        Object.assign(text, { rel: 'alternate', type: 'text/markdown', href: meta.markdown });
        document.head.appendChild(text);
    }

    document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((link) => link.remove());
    Object.entries(meta.alternates || {}).forEach(([language, url]) => {
        const link = document.createElement('link');
        link.rel = 'alternate';
        link.hreflang = language;
        link.href = url;
        document.head.appendChild(link);
    });

    document.head.querySelectorAll('script[type="application/ld+json"]').forEach((script) => script.remove());
    meta.jsonLd.forEach((schema) => {
        const script = document.createElement('script');
        script.type = 'application/ld+json';
        script.textContent = JSON.stringify(schema);
        document.head.appendChild(script);
    });
}
