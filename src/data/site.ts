import type { Station } from '../scripts/house';

export const SITE = {
  name: 'HQT Systèmes',
  url: 'https://www.hqtsystemes.fr',
  phone: '07 43 53 84 48',
  phoneHref: 'tel:+33743538448',
  email: 'hqt@hqtsystemes.com',
  whatsapp: 'https://wa.me/33743538448',
  maps: 'https://maps.app.goo.gl/VVk9mPWPA2rG8Exr9',
};

/** Adresse qui reçoit le formulaire de contact. Vide : le message s'ouvre dans la messagerie du visiteur. */
export const FORM_ENDPOINT: string = import.meta.env.PUBLIC_FORM_ENDPOINT ?? '';

export const NAV: { label: string; href?: string; items?: { label: string; href: string }[] }[] = [
  { label: 'Conseils', href: '/conseils-actualite' },
  { label: 'Particuliers', items: [
    { label: 'Optimisation Energétique', href: '/optimisation-energetique' },
    { label: 'Rénovations/mise aux normes', href: '/renovationsmiseauxnormes' },
    { label: 'Borne de Recharge', href: '/borne-de-recharge' },
    { label: 'Audio Immersif', href: '/audio-immersif' },
    { label: 'Domotique et connectée', href: '/domoconnect' },
    { label: 'Climatisation', href: '/climatisation-reversible-atlantic' },
  ] },
  { label: 'Pro', items: [
    { label: 'Réseau', href: '/reseau' },
    { label: 'Borne de Recharge', href: '/borne-de-recharge' },
    { label: 'Audio Immersif', href: '/audio-immersif' },
    { label: 'GTB', href: '/gtb' },
    { label: 'Climatisation', href: '/climatisation-reversible-atlantic' },
  ] },
  { label: 'Copro', items: [
    { label: 'Réseau', href: '/reseau' },
    { label: 'Borne De Recharge', href: '/borne-de-recharge' },
    { label: 'Maintenance', href: '/maintenance' },
  ] },
  { label: 'Réalisations', items: [
    { label: 'Points de charge', href: '/points-de-charge' },
    { label: 'Rénovation', href: '/renovation' },
    { label: 'Energie', href: '/energie' },
    { label: 'Autres chantiers', href: '/autres-chantiers' },
  ] },
];

/** Vue de la maison 3D affichée en tête de chaque page. */
export const STATIONS: Record<string, Station> = {
  about: 'building',
  contact: 'overview',
  'optimisation-energetique': 'solar',
  renovationsmiseauxnormes: 'panel',
  'borne-de-recharge': 'charger',
  'borne-de-recharge-voisins-le-bretonneux': 'charger',
  'audio-immersif': 'home',
  domoconnect: 'home',
  'climatisation-reversible-atlantic': 'climate',
  reseau: 'network',
  gtb: 'building',
  maintenance: 'panel',
  'points-de-charge': 'charger',
  renovation: 'panel',
  energie: 'solar',
  'autres-chantiers': 'kitchen',
};

/** Ordre des vues pour les huit domaines d'expertise de l'accueil. */
export const SERVICE_STATIONS: Station[] = ['panel', 'charger', 'home', 'solar', 'network', 'building', 'kitchen', 'climate'];
