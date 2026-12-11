import { useEffect } from 'react';

export interface PageMetaOptions {
  title: string;
  description: string;
  canonicalPath?: string;
  jsonLdId?: string;
  jsonLd?: Record<string, unknown>;
}

function upsertMeta(selector: string, attrs: Record<string, string>) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    document.head.appendChild(el);
  }
  Object.entries(attrs).forEach(([key, val]) => el!.setAttribute(key, val));
}

export function usePageMeta({
  title,
  description,
  canonicalPath,
  jsonLdId,
  jsonLd,
}: PageMetaOptions) {
  useEffect(() => {
    document.title = title;
    upsertMeta('meta[name="description"]', { name: 'description', content: description });
    upsertMeta('meta[property="og:title"]', { property: 'og:title', content: title });
    upsertMeta('meta[property="og:description"]', {
      property: 'og:description',
      content: description,
    });
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: title });
    upsertMeta('meta[name="twitter:description"]', {
      name: 'twitter:description',
      content: description,
    });

    const canonicalUrl = `${window.location.origin}${canonicalPath ?? window.location.pathname}`;
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
    upsertMeta('meta[property="og:url"]', { property: 'og:url', content: canonicalUrl });

    let scriptEl: HTMLScriptElement | null = null;
    if (jsonLd && jsonLdId) {
      scriptEl = document.head.querySelector<HTMLScriptElement>(
        `script[data-jsonld="${jsonLdId}"]`
      );
      if (!scriptEl) {
        scriptEl = document.createElement('script');
        scriptEl.type = 'application/ld+json';
        scriptEl.setAttribute('data-jsonld', jsonLdId);
        document.head.appendChild(scriptEl);
      }
      scriptEl.textContent = JSON.stringify(jsonLd);
    }

    return () => {
      if (scriptEl && scriptEl.parentNode) {
        scriptEl.parentNode.removeChild(scriptEl);
      }
    };
  }, [title, description, canonicalPath, jsonLdId, jsonLd]);
}
