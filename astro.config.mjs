import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://www.hqtsystemes.fr',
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
  integrations: [sitemap()],
});
