import { SITE } from '../data/site';

/** Les données structurées de l'ancien site pointaient vers le CDN de Squarespace. */
export const images = (json: string) =>
  json
    .replace(/https?:\/\/images\.squarespace-cdn\.com\/[^"]*LogoHQT[^"]*/g, `${SITE.url}/logo-hqt-systemes.png`)
    .replace(/https?:\/\/(images\.squarespace-cdn|static1\.squarespace)\.com\/[^"]*/g, `${SITE.url}/partage-hqt-systemes.jpg`);
