import type { ImageMetadata } from 'astro';

export type Node =
  | { t: 'h'; l: number; html: string }
  | { t: 'p' | 'eyebrow' | 'caption'; html: string }
  | { t: 'ul' | 'ol'; items: string[] }
  | { t: 'img'; src: string; alt: string }
  | { t: 'table'; head: string[]; rows: string[][] }
  | { t: 'cta'; html: string; href: string }
  | { t: 'link'; href: string; nodes: Node[] }
  | { t: 'reviews'; id: string }
  | { t: 'form' };
export type Img = Extract<Node, { t: 'img' }>;

export interface Page {
  slug: string;
  title: string;
  description: string;
  ld: Record<string, unknown>[];
  h1?: string;
  dateText?: string;
  sections: { kind?: 'free' | 'list'; nodes: Node[] }[];
}

/** Un bloc de page : un titre et ce qui le suit. */
export interface Chunk {
  eyebrow?: string;
  title?: string;
  level: number;
  layout: 'hero' | 'cards' | 'faq' | 'zone' | 'cases' | 'steps' | 'gallery' | 'split' | 'reviews' | 'text';
  nodes: Node[];
}
type Draft = Omit<Chunk, 'layout'>;

const files = import.meta.glob<{ default: Page }>('../data/pages/*.json', { eager: true });
/** Espaces insécables avant la ponctuation double française. */
const typo = <T>(x: T): T =>
  (typeof x === 'string' ? x.replace(/ (?=[:;?!»%€])/g, '\u00a0').replace(/« /g, '«\u00a0')
  : Array.isArray(x) ? x.map(typo)
  : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, ['src', 'href', 'alt'].includes(k) ? v : typo(v)]))
  : x) as T;
export const pages: Page[] = Object.values(files).map(({ default: p }) => ({ ...p, h1: typo(p.h1), sections: typo(p.sections) }));
export const getPage = (slug: string) => {
  const page = pages.find((p) => p.slug === slug);
  if (!page) throw new Error(`Page inconnue : ${slug}`);
  return page;
};

const images = import.meta.glob<{ default: ImageMetadata }>('../assets/img/*.{png,jpg}', { eager: true });
export const image = (name: string): ImageMetadata => {
  const img = images[`../assets/img/${name}`];
  if (!img) throw new Error(`Image absente : ${name}`);
  return img.default;
};

export const plain = (html: string) =>
  html.replace(/<br>/g, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

const FAQ = /^(questions fréquentes|faq\b)/i;
const ZONE = /^zone d.intervention/i;
const PLACE = /^(A|Au|Sur)\s[^.]{3,60}$/;
const CASE_PAGES = ['points-de-charge', 'renovation', 'energie', 'autres-chantiers'];
export const isPlace = (n?: Node) => n?.t === 'p' && PLACE.test(plain(n.html));

function layoutOf(c: Draft, slug: string): Chunk['layout'] {
  const title = plain(c.title ?? '');
  const imgs = c.nodes.filter((n) => n.t === 'img').length;
  if (c.nodes.some((n) => n.t === 'reviews')) return 'reviews';
  if (FAQ.test(title)) return 'faq';
  if (ZONE.test(title)) return 'zone';
  if (CASE_PAGES.includes(slug)) return 'cases';
  if (c.nodes.some((n) => n.t === 'ol')) return 'steps';
  if (imgs >= 3) return 'gallery';
  if (imgs) return 'split';
  return 'text';
}

/** Le texte isolé juste après une image est sa légende. */
function captions(nodes: Node[], slug: string): Node[] {
  if (CASE_PAGES.includes(slug) || slug.includes('/')) return nodes;
  return nodes.map((n, i) => {
    const next = nodes[i + 1];
    const alone = n.t === 'eyebrow' || (n.t === 'p' && (!next || next.t === 'img' || next.t === 'h'));
    return nodes[i - 1]?.t === 'img' && alone && !(n.t === 'eyebrow' && next?.t === 'h') ? { t: 'caption', html: n.html } : n;
  });
}

export function chunks(page: Page): Chunk[] {
  const out: Chunk[] = [];
  for (const section of page.sections) {
    if (section.kind === 'list') {
      const [first, ...rest] = section.nodes;
      out.push({ title: first.t === 'p' ? first.html : undefined, level: 2, layout: 'cards', nodes: rest });
      continue;
    }
    // Les sections sans h2 s'ouvrent sur un h3.
    const top = section.nodes.some((n) => n.t === 'h' && n.l <= 2) ? 2 : 3;
    const parts: Draft[] = [];
    let eyebrow: string | undefined;
    section.nodes.forEach((n, i) => {
      const next = section.nodes[i + 1];
      const cur = parts.at(-1);
      if ((n.t === 'eyebrow' || (i === 0 && n.t === 'p')) && next?.t === 'h' && next.l <= top) {
        eyebrow = n.html;
      } else if (n.t === 'h' && (n.l <= top || ZONE.test(plain(n.html)))) {
        // Une image placée avant le premier titre appartient à ce titre.
        const orphan = cur && !cur.title && cur.nodes.every((x) => x.t === 'img') ? parts.pop()!.nodes : [];
        parts.push({ eyebrow, title: n.html, level: n.l, nodes: [...orphan] });
        eyebrow = undefined;
      } else if (cur) cur.nodes.push(n);
      else parts.push({ level: 0, nodes: [n] });
    });
    for (const p of parts.map((d) => ({ ...d, nodes: captions(d.nodes, page.slug) }))) out.push({ ...p, layout: p.level === 1 ? 'hero' : layoutOf(p, page.slug) });
  }
  return out;
}

/** Regroupe titre + contenu : cartes, questions. */
export function groups(nodes: Node[]) {
  const lead: Node[] = [];
  const items: { title: string; nodes: Node[] }[] = [];
  let pending: Node[] = [];
  nodes.forEach((n, i) => {
    const strong = n.t === 'p' ? n.html.match(/^<strong>([^<]+\?)\s*<\/strong>\s*(?:<br>)?\s*(.*)$/) : null;
    if (n.t === 'h') { items.push({ title: n.html, nodes: pending }); pending = []; }
    else if (strong) items.push({ title: strong[1], nodes: strong[2] ? [{ t: 'p', html: strong[2] }] : [] });
    else if (n.t === 'img' && nodes[i + 1]?.t === 'h') pending.push(n);
    else (items.at(-1)?.nodes ?? lead).push(n);
  });
  return { lead, items };
}

/** Chantiers : un nouveau cas à chaque lieu, ou dès que du texte suit une photo. */
export function cases(nodes: Node[]) {
  const out: { text: Node[]; imgs: Img[] }[] = [];
  for (const n of nodes) {
    const cur = out.at(-1);
    if (n.t === 'img') {
      if (cur) cur.imgs.push(n);
      else out.push({ text: [], imgs: [n] });
    } else if (!cur || (cur.text.length > 0 && (cur.imgs.length > 0 || isPlace(n)))) out.push({ text: [n], imgs: [] });
    else cur.text.push(n);
  }
  return out;
}

/** Texte et images alternés : une rangée par titre, ou par série d'images. */
export function rows(nodes: Node[]) {
  const out: { text: Node[]; media: Node[] }[] = [];
  let last = '';
  nodes.forEach((n) => {
    const kind = n.t === 'img' || n.t === 'caption' ? 'media' : 'text';
    const row = out.at(-1);
    if (!row || n.t === 'h' || (n.t === 'img' && last === 'text' && row.media.length)) out.push({ text: [], media: [] });
    out.at(-1)![kind].push(n);
    last = kind;
  });
  return out;
}

/** Schémas larges : lisibles seulement en pleine largeur. */
export const isWide = (n: Node) => {
  if (n.t !== 'img') return false;
  const { width, height } = image(n.src);
  return width >= 1400 && width / height >= 1.5;
};

/** « Titre. Suite » : la phrase en gras se détache. Dans « Titre et suite », elle reste dans la phrase. */
export const isLed = (html: string) => /^<strong>[^<]*([.:!?]\s*<\/strong>|<\/strong>(\s*<br>|(?=[A-ZÀ-Ý])))/.test(html);
