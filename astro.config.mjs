import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Copie de test servie dans un sous-dossier (GitHub Pages) : TEST_BASE=/nom-du-depot.
const base = process.env.TEST_BASE?.replace(/\/$/, '') || undefined;

/** Les liens du site partent de la racine : on leur ajoute le sous-dossier, et on masque la copie des moteurs. */
const testCopy = {
  name: 'copie-de-test',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      const root = fileURLToPath(dir);
      const inside = `(?!/|${base.slice(1)}(?:[/"#?]|$))`;
      for (const file of await readdir(root, { recursive: true })) {
        if (!file.endsWith('.html')) continue;
        const html = await readFile(join(root, file), 'utf8');
        await writeFile(join(root, file), html
          .replace(new RegExp(`(\\s(?:href|src|srcset|action)=")/${inside}`, 'g'), `$1${base}/`)
          .replace(new RegExp(`(content="0;url=)/${inside}`, 'g'), `$1${base}/`)
          .replace(/<meta name="robots"[^>]*>|<link rel="canonical"[^>]*>/g, '')
          .replace('<title>', '<meta name="robots" content="noindex, nofollow"><title>'));
      }
    },
  },
};

export default defineConfig({
  site: 'https://www.hqtsystemes.fr',
  base,
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'auto' },
  devToolbar: { enabled: false },
  // Adresses de l'ancien site qui affichaient la même page qu'une autre.
  redirects: {
    '/home': '/',
    '/particulier': '/optimisation-energetique',
    '/professionnels': '/reseau',
    '/copropriete': '/reseau',
    '/realisations': '/points-de-charge',
  },
  integrations: base ? [testCopy] : [sitemap()],
});
