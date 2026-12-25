# HQT Systèmes

Site de [HQT Systèmes](https://www.hqtsystemes.fr), électricien et installateur IRVE. Astro, sans framework côté client. La maison 3D est modélisée en Three.js dans `src/scripts/house.ts`.

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # site statique dans dist/
```

## Modifier le site

| Quoi | Où |
|---|---|
| Textes d'une page | `src/data/pages/<adresse>.json` |
| Menu, téléphone, e-mail | `src/data/site.ts` |
| Couleurs | variables en tête de `src/styles/global.css` |
| Liste des articles | `src/data/articles.ts` |
| Photos | `src/assets/img/` (formats AVIF et WebP générés à la compilation) |
| Vues de la caméra 3D | `VIEWS` dans `src/scripts/house.ts` |

Les images fixes de `public/scene/` s'affichent avant la 3D, et à sa place si WebGL est absent. Refaites-les après un changement de la maison ou des vues.

## Mise en ligne

- **Formulaire de contact.** Définissez `PUBLIC_FORM_ENDPOINT` (une adresse qui accepte un POST, par exemple Formspree) à la compilation. Sans elle, le formulaire ouvre la messagerie du visiteur.
- **Hébergeur.** Les pages Mentions légales et Confidentialité citent Squarespace : à mettre à jour si l'hébergeur change.
- **Adresses.** Elles sont identiques à l'ancien site. L'hébergeur doit servir `/about` depuis `about.html`.
- **Copie de test.** `.github/workflows/pages-test.yml` publie `main` sur GitHub Pages, en `noindex`. À supprimer une fois l'hébergeur choisi.
