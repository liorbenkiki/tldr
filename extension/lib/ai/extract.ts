import { cleanArticleText, looksPaywalled, MIN_ARTICLE_CHARS } from './sanitize';
import type { ArticleText } from './types';

const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'NAV', 'FOOTER', 'ASIDE', 'FORM', 'IFRAME']);

function visibleText(root: ParentNode): string {
  const parts: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as Element;
      if (SKIP.has(el.tagName)) return;
      if (el.getAttribute('aria-hidden') === 'true') return;
      const tag = el.tagName;
      if (tag === 'P' || tag === 'H1' || tag === 'H2' || tag === 'LI' || tag === 'BLOCKQUOTE' || tag === 'FIGCAPTION') {
        const t = el.textContent?.replace(/\s+/g, ' ').trim();
        if (t) parts.push(t);
        return;
      }
    }
    for (const child of node.childNodes) walk(child);
  };
  walk(root as Node);
  return parts.join('\n');
}

function pickRoot(doc: Document): ParentNode {
  return (
    doc.querySelector('article') ||
    doc.querySelector('[itemprop="articleBody"]') ||
    doc.querySelector('[role="article"]') ||
    doc.querySelector('main') ||
    doc.body ||
    doc.documentElement
  );
}

function pageTitle(doc: Document): string | null {
  return (
    doc.querySelector<HTMLMetaElement>('meta[property="og:title"]')?.content?.trim() ||
    doc.querySelector('h1')?.textContent?.trim() ||
    doc.title.trim() ||
    null
  );
}

/** Read the article the user is currently looking at. */
export function extractFromDocument(doc: Document, url: string, source: ArticleText['source']): ArticleText {
  const title = pageTitle(doc);
  const text = cleanArticleText(visibleText(pickRoot(doc)));
  const htmlHint = doc.documentElement?.innerHTML?.slice(0, 8000) ?? '';
  const paywalled = looksPaywalled(text, htmlHint) || text.length < MIN_ARTICLE_CHARS;
  return { url, title, text, paywalled, source };
}

/** Parse fetched HTML without executing it. */
export function extractFromHtml(html: string, url: string): ArticleText {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return extractFromDocument(doc, url, 'fetch');
}
