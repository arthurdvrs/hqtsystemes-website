import type { Station } from './house';

const $ = <T extends Element>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const $$ = <T extends Element>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];

// Menu : sous-menus au clic, au survol sur ordinateur, Échap pour fermer.
const header = $<HTMLElement>('.top')!;
const burger = $<HTMLButtonElement>('.burger', header)!;
const subs = $$<HTMLButtonElement>('nav button[aria-controls]', header);
const closeSubs = (except?: Element) => subs.forEach((b) => b !== except && b.setAttribute('aria-expanded', 'false'));
const setMenu = (open: boolean) => {
  burger.setAttribute('aria-expanded', String(open));
  document.documentElement.classList.toggle('menu-open', open);
};
burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
const wide = matchMedia('(min-width: 1100px) and (hover: hover)');
for (const b of subs) {
  b.addEventListener('click', (e) => {
    // Au survol le menu est déjà ouvert : un clic de souris ne doit pas le refermer.
    const open = b.getAttribute('aria-expanded') === 'true' && !(wide.matches && e.detail > 0);
    closeSubs(b);
    b.setAttribute('aria-expanded', String(!open));
  });
  const li = b.parentElement!;
  li.addEventListener('pointerenter', (e) => { if (wide.matches && e.pointerType === 'mouse') { closeSubs(b); b.setAttribute('aria-expanded', 'true'); } });
  li.addEventListener('pointerleave', (e) => { if (wide.matches && e.pointerType === 'mouse') b.setAttribute('aria-expanded', 'false'); });
  li.addEventListener('focusout', (e) => { if (wide.matches && !li.contains(e.relatedTarget as Node)) b.setAttribute('aria-expanded', 'false'); });
}
document.addEventListener('click', (e) => { if (!header.contains(e.target as Node)) closeSubs(); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const open = subs.find((b) => b.getAttribute('aria-expanded') === 'true');
  if (open) { closeSubs(); open.focus(); } else if (burger.getAttribute('aria-expanded') === 'true') { setMenu(false); burger.focus(); }
});

// Scène 3D : chargée après le premier affichage ; l'image fixe reste si WebGL manque.
const scene = $<HTMLElement>('[data-scene]');
if (scene) {
  const start = async () => {
    try {
      const { createHouse } = await import('./house');
      const house = createHouse(scene, () => scene.classList.add('live'));
      // Même condition que dans global.css : texte à côté de la maison, ou au-dessus.
      const side = matchMedia('(min-width: 900px), (min-width: 640px) and (orientation: landscape)');
      const steps = $$<HTMLElement>('[data-station]');
      const journey = $<HTMLElement>('.journey');
      const slot = $<HTMLElement>('.slot');
      let current: HTMLElement | undefined;
      const follow = () => house.setScroll(!side.matches && current?.contains(slot) ? -scrollY : 0);
      const place = (step = current) => {
        current = step;
        const w = scene.clientWidth, h = scene.clientHeight;
        const night = (step?.dataset.night ?? scene.dataset.night) === '1';
        house.go((step?.dataset.station ?? scene.dataset.scene) as Station);
        house.setNight(night ? 1 : 0);
        journey?.classList.toggle('night', night);
        const text = step && $<HTMLElement>('.step-text, h2', step);
        if (side.matches) house.setRegion(w * 0.45, h * 0.05, w * 0.53, h * 0.88);
        else if (slot && step?.contains(slot)) {
          const top = slot.getBoundingClientRect().top + scrollY - journey!.offsetTop;
          house.setRegion(slot.offsetLeft, top, slot.offsetWidth, slot.offsetHeight);
        } else if (text) house.setRegion(0, 12, w, step.clientHeight - text.offsetHeight - 24);
        else house.setRegion(w * 0.03, h * 0.08, w * 0.94, h * 0.84);
        follow();
      };
      place(steps[0]);
      house.jump();
      addEventListener('scroll', follow, { passive: true });
      new ResizeObserver(() => place()).observe(scene);
      side.addEventListener('change', () => place());
      void document.fonts?.ready.then(() => place());
      const seen = new IntersectionObserver((entries) => {
        for (const e of entries) if (e.isIntersecting) place(e.target as HTMLElement);
      }, { rootMargin: '-50% 0px -50% 0px' });
      steps.forEach((s) => seen.observe(s));
    } catch (error) {
      console.warn('Scène 3D indisponible, image fixe conservée.', error);
    }
  };
  if ('requestIdleCallback' in window) requestIdleCallback(() => void start(), { timeout: 1200 });
  else setTimeout(() => void start(), 300);
}

// Apparition des blocs et ligne de courant des étapes.
const reveal = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); }
}, { rootMargin: innerWidth < 900 ? '0px 0px 8% 0px' : '0px 0px -12% 0px' });
$$('[data-reveal], .steps').forEach((el) => reveal.observe(el));

// Avis Google : le widget du site actuel, chargé seulement à l'approche de la section.
const reviews = $<HTMLElement>('[data-reviews]');
if (reviews) {
  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    const s = document.createElement('script');
    s.src = 'https://widgets.sociablekit.com/google-reviews/widget.js';
    s.defer = true;
    document.body.append(s);
  }, { rootMargin: '600px' }).observe(reviews);
}

// Formulaire : envoi vers PUBLIC_FORM_ENDPOINT, sinon ouverture de la messagerie.
const form = $<HTMLFormElement>('.form');
form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = new FormData(form);
  const status = $<HTMLElement>('.form-status', form)!;
  if (!form.dataset.endpoint) {
    const body = `${data.get('message')}\n\n${data.get('prenom')} ${data.get('nom')}\n${data.get('email')}`;
    location.href = `mailto:${form.dataset.email}?subject=${encodeURIComponent('Demande depuis le site')}&body=${encodeURIComponent(body)}`;
    status.textContent = 'Votre messagerie s’ouvre avec le message prêt à envoyer.';
    return;
  }
  const button = $<HTMLButtonElement>('button', form)!;
  button.disabled = true;
  try {
    const res = await fetch(form.dataset.endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(String(res.status));
    form.reset();
    status.textContent = 'Message envoyé.';
  } catch {
    status.textContent = 'Le message n’est pas parti. Réessayez ou appelez le 07 43 53 84 48.';
  } finally {
    button.disabled = false;
  }
});
