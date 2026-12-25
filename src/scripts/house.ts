/**
 * Maison en coupe, modélisée en code. Chaque circuit part du tableau électrique
 * et alimente un équipement réel : borne, panneaux, clim, réseau, cuisine...
 * La maison reprend celle du logo : murs marine, courant orange, borne verte.
 * Les couleurs viennent des variables CSS --scene-* (voir styles/global.css).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Station =
  | 'overview' | 'panel' | 'charger' | 'home' | 'solar'
  | 'network' | 'building' | 'kitchen' | 'climate';

type Vec = [number, number, number];
type Mat = 'shell' | 'floor' | 'dark' | 'metal' | 'white' | 'wood' | 'pv' | 'paint' | 'glass' | 'navy' | 'green' | 'accent' | 'lamp';

/** Par étape : direction de la caméra, point visé, et largeur × hauteur (en mètres) à garder dans le cadre. */
export const VIEWS: Record<Station, { eye: Vec; at: Vec; fit: [number, number] }> = {
  overview: { eye: [13.6, 7.4, 21.6], at: [1.9, 3.2, 0], fit: [16.5, 9.6] },
  panel: { eye: [1.6, 2.3, 5.4], at: [0, 1.5, -2.6], fit: [3.9, 2.9] },
  charger: { eye: [13.2, 2.9, 7.2], at: [7, 1.05, 0.1], fit: [6.6, 3.5] },
  home: { eye: [5.2, 2.6, 7.2], at: [2.9, 1.1, -1.4], fit: [4.6, 2.9] },
  solar: { eye: [7.5, 11.4, 13], at: [0.2, 6.1, 0.9], fit: [12.5, 7] },
  network: { eye: [3.6, 4.7, 5.9], at: [3, 4.3, -2], fit: [4.6, 2.9] },
  building: { eye: [-8.5, 5.6, 16.5], at: [0.6, 3.5, 0], fit: [14, 9.6] },
  kitchen: { eye: [-1.6, 2.6, 6.2], at: [-3.4, 1.1, -2], fit: [4.8, 3] },
  climate: { eye: [-2.2, 4.9, 6.2], at: [-2.9, 4.35, -2], fit: [4.2, 2.8] },
};

/** Circuits : chaque tracé démarre au tableau (0, 1.6, -2.75). */
const START: Vec = [0, 2.35, -2.78];
const CIRCUITS: { id: Station[]; path: Vec[] }[] = [
  { id: ['charger'], path: [START, [0, 2.62, -2.78], [5.3, 2.62, -2.6], [5.3, 2.62, -0.6], [5.3, 1.6, -0.6]] },
  { id: ['solar'], path: [START, [0.12, 5.5, -2.78], [0.12, 5.62, 2.9], [0.12, 5.9, 3.02], [0.12, 6.7, 1.85]] },
  { id: ['network'], path: [START, [0.24, 3.25, -2.78], [4.2, 3.25, -2.78], [4.2, 3.7, -2.7]] },
  { id: ['network'], path: [[4.2, 3.25, -2.78], [2.2, 3.25, -2.78], [2.2, 5.3, -2.78], [2.2, 5.44, -0.6]] },
  { id: ['kitchen'], path: [START, [0, 2.5, -2.78], [-3.05, 2.5, -2.78], [-3.05, 1.0, -2.78]] },
  { id: ['kitchen'], path: [[-3.05, 2.5, -2.78], [-4.55, 2.5, -2.78], [-4.55, 1.9, -2.78]] },
  { id: ['climate'], path: [START, [-0.24, 3.15, -2.78], [-3, 3.15, -2.78], [-3, 5.0, -2.78]] },
  { id: ['climate'], path: [[-3, 3.15, -2.78], [-5.3, 3.15, -2.78], [-5.3, 3.15, -1], [-5.3, 0.8, -1]] },
  { id: ['home'], path: [START, [0.12, 2.5, -2.78], [2.9, 2.5, -2.78], [2.9, 2.68, -0.8], [2.9, 2.45, -0.8]] },
  { id: ['home'], path: [[2.9, 2.5, -2.78], [4.4, 2.5, -2.78], [4.4, 1.5, -2.78]] },
];

const css = (el: Element, name: string, fallback: string) =>
  getComputedStyle(el).getPropertyValue(name).trim() || fallback;

export interface House {
  go(station: Station): void;
  /** Zone de la toile, en pixels, où le sujet doit tenir. */
  setRegion(x: number, y: number, w: number, h: number): void;
  /** Décalage vertical immédiat, pour suivre le défilement. */
  setScroll(y: number): void;
  setNight(night: number): void;
  jump(): void;
  renderOnce(): void;
  dispose(): void;
}

export function createHouse(host: HTMLElement, onFirstFrame?: () => void): House {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // la maison ne bouge pas : ombres calculées une fois
  renderer.shadowMap.needsUpdate = true;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 120);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.42;

  const accent = new THREE.Color(css(host, '--scene-accent', '#f49819'));
  const idle = new THREE.Color(css(host, '--scene-cable', '#8a97ad'));
  const std = (color: string, roughness: number, metalness = 0, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

  const mats: Record<Mat, THREE.Material> = {
    shell: std(css(host, '--scene-shell', '#eef1f6'), 0.86),
    floor: std(css(host, '--scene-floor', '#c4cbd6'), 0.7),
    dark: std('#1b2027', 0.42, 0.2),
    metal: std('#a9b1ba', 0.3, 0.85),
    white: std('#f4f6f8', 0.38),
    wood: std('#a98663', 0.62),
    pv: std('#0b1a30', 0.16, 0.55),
    paint: new THREE.MeshPhysicalMaterial({ color: css(host, '--scene-paint', '#e9edf4'), roughness: 0.35, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08 }),
    glass: std('#10161d', 0.05, 0.6),
    navy: std(css(host, '--scene-navy', '#15234a'), 0.62),
    green: std(css(host, '--scene-green', '#8cc040'), 0.45),
    accent: std('#000', 0.5, 0, { emissive: accent, emissiveIntensity: 1.5 }),
    lamp: std('#fff', 0.5, 0, { emissive: '#ffe2b0', emissiveIntensity: 2.2 }),
  };

  // Géométries regroupées par matière : une douzaine d'appels de dessin au total.
  const bins = new Map<Mat, THREE.BufferGeometry[]>();
  const add = (mat: Mat, geo: THREE.BufferGeometry, at: Vec, rot: Vec = [0, 0, 0]) => {
    const flat = geo.index ? geo.toNonIndexed() : geo;
    for (const name of Object.keys(flat.attributes)) {
      if (!['position', 'normal', 'uv'].includes(name)) flat.deleteAttribute(name);
    }
    flat.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1)));
    if (!bins.has(mat)) bins.set(mat, []);
    bins.get(mat)!.push(flat);
  };
  const box = (mat: Mat, w: number, h: number, d: number, at: Vec, r = 0, rot?: Vec) =>
    add(mat, r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), at, rot);
  const cyl = (mat: Mat, r: number, h: number, at: Vec, rot?: Vec, r2 = r) =>
    add(mat, new THREE.CylinderGeometry(r, r2, h, 36), at, rot);

  buildHouse();
  buildCar();
  for (const [mat, geos] of bins) {
    const mesh = new THREE.Mesh(mergeGeometries(geos), mats[mat]);
    mesh.castShadow = mat !== 'accent' && mat !== 'lamp';
    mesh.receiveShadow = mat !== 'accent' && mat !== 'lamp';
    scene.add(mesh);
    geos.forEach((g) => g.dispose());
  }

  function buildHouse() {
    box('floor', 5.1, 0.06, 7, [7.7, -0.08, 0.5]);
    // Dalles, murs arrière et pignons. La façade avant est ouverte.
    box('floor', 10.4, 0.2, 6.2, [0, -0.02, 0]);
    box('shell', 10.4, 0.24, 6.1, [0, 2.92, -0.05]);
    box('shell', 10.4, 5.6, 0.2, [0, 2.8, -3]);
    box('shell', 0.2, 5.6, 6, [-5.1, 2.8, 0]);
    box('shell', 0.2, 5.6, 6, [5.1, 2.8, 0]);
    box('shell', 0.12, 2.8, 4, [-1.35, 1.4, -1]);
    box('shell', 0.12, 2.8, 4, [1.35, 1.4, -1]);
    box('shell', 0.12, 2.6, 5.4, [0, 4.3, -0.3]);
    box('wood', 9.95, 0.03, 5.8, [0, 3.06, 0]);
    // Peau extérieure marine, comme la maison du logo.
    for (const x of [-1, 1]) {
      box('navy', 0.07, 5.72, 6.2, [x * 5.235, 2.8, 0]);
      box('navy', 0.27, 5.72, 0.07, [x * 5.135, 2.8, 3.03]);
    }
    box('navy', 10.54, 5.72, 0.07, [0, 2.8, -3.135]);
    box('navy', 10.54, 0.26, 0.07, [0, 2.92, 3.03]);
    box('navy', 10.54, 0.24, 0.07, [0, -0.02, 3.11]);
    // Toit deux pans, faîtage le long de x.
    const slope = Math.atan2(2.3, 3.4);
    const len = Math.hypot(2.3, 3.4) + 0.12;
    box('navy', 11, 0.14, len, [0, 6.76, 1.7], 0, [slope, 0, 0]);
    box('navy', 11, 0.14, len, [0, 6.76, -1.7], 0, [-slope, 0, 0]);
    for (const x of [-5.1, 5.1]) {
      const g = new THREE.Shape([new THREE.Vector2(-3, 0), new THREE.Vector2(3, 0), new THREE.Vector2(0, 2.05)]);
      add('navy', new THREE.ExtrudeGeometry(g, { depth: 0.24, bevelEnabled: false }), [x - 0.12, 5.6, 0], [0, Math.PI / 2, 0]);
    }
    // Douze panneaux solaires, posés parallèlement au pan avant.
    const nrm = new THREE.Vector3(0, Math.cos(slope), Math.sin(slope));
    for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) {
      const s = r ? 0.86 : -0.86;
      const cx = -4.1 + c * 1.64;
      const cy = 6.76 - Math.sin(slope) * s, cz = 1.7 + Math.cos(slope) * s;
      const at = (o: number): Vec => [cx, cy + nrm.y * o, cz + nrm.z * o];
      box('metal', 1.56, 0.05, 1.64, at(0.14), 0, [slope, 0, 0]);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const u = -0.555 + i * 0.37, v = -0.585 + j * 0.39;
        box('pv', 0.355, 0.012, 0.375, [cx + u, cy + nrm.y * 0.172 - Math.sin(slope) * v, cz + nrm.z * 0.172 + Math.cos(slope) * v], 0, [slope, 0, 0]);
      }
    }
    // Tableau électrique : coffret, trois rangées de modules, voyants.
    box('white', 0.92, 1.4, 0.14, [0, 1.55, -2.83], 0.03);
    for (let r = 0; r < 3; r++) {
      box('dark', 0.78, 0.27, 0.02, [0, 1.95 - r * 0.4, -2.755]);
      for (let m = 0; m < 10; m++) {
        box('white', 0.064, 0.21, 0.05, [-0.34 + m * 0.0755, 1.95 - r * 0.4, -2.74], 0.006);
        box(m % 4 === r ? 'accent' : 'dark', 0.026, 0.06, 0.03, [-0.34 + m * 0.0755, 1.97 - r * 0.4, -2.71]);
      }
    }
    // Cuisine
    box('dark', 3.3, 0.86, 0.62, [-3.2, 0.51, -2.56], 0.015);
    box('white', 3.4, 0.05, 0.68, [-3.2, 0.97, -2.54], 0.012);
    box('glass', 0.62, 0.012, 0.5, [-3.05, 1.0, -2.52]);
    for (const [x, z] of [[-3.2, -2.64], [-2.9, -2.64], [-3.2, -2.4], [-2.9, -2.4]]) add('accent', new THREE.TorusGeometry(0.085, 0.006, 8, 36), [x, 1.012, z], [Math.PI / 2, 0, 0]);
    box('glass', 0.58, 0.5, 0.02, [-3.05, 0.5, -2.245], 0.008);
    box('metal', 0.5, 0.022, 0.03, [-3.05, 0.79, -2.22], 0.008);
    box('metal', 0.62, 0.4, 0.42, [-3.05, 2.05, -2.66], 0.02);
    box('white', 0.66, 1.95, 0.64, [-4.6, 1.06, -2.55], 0.03);
    box('metal', 0.02, 0.7, 0.035, [-4.34, 1.3, -2.21], 0.008);
    box('white', 0.9, 0.6, 0.34, [-2.15, 2.0, -2.7], 0.015);
    box('wood', 2.1, 0.07, 0.95, [-3.2, 0.94, -0.35], 0.02);
    box('dark', 1.8, 0.86, 0.62, [-3.2, 0.5, -0.35], 0.02);
    for (const x of [-3.8, -3.2, -2.6]) { cyl('dark', 0.008, 0.75, [x, 2.42, -0.35]); add('lamp', new THREE.SphereGeometry(0.085, 24, 16), [x, 2.02, -0.35]); }
    // Séjour : écran, canapé, suspension pilotée, commande murale.
    box('glass', 1.7, 0.96, 0.05, [2.9, 1.55, -2.86], 0.015);
    box('wood', 2.1, 0.34, 0.42, [2.9, 0.3, -2.65], 0.02);
    box('floor', 2.6, 0.02, 2.1, [2.9, 0.095, -0.7]);
    box('dark', 2.1, 0.36, 0.86, [2.9, 0.3, 0.55], 0.09);
    box('dark', 2.1, 0.5, 0.24, [2.9, 0.6, 0.9], 0.09);
    for (const x of [1.9, 3.9]) box('dark', 0.24, 0.56, 0.9, [x, 0.4, 0.55], 0.08);
    cyl('dark', 0.008, 0.5, [2.9, 2.55, -0.8]);
    cyl('dark', 0.1, 0.2, [2.9, 2.25, -0.8], [0, 0, 0], 0.3);
    cyl('lamp', 0.27, 0.02, [2.9, 2.145, -0.8]);
    box('glass', 0.24, 0.34, 0.03, [4.4, 1.45, -2.88], 0.02);
    box('accent', 0.13, 0.012, 0.012, [4.4, 1.38, -2.862]);
    // Bureau à l'étage : baie réseau, poste, borne Wi-Fi au plafond.
    box('dark', 0.72, 1.2, 0.5, [4.2, 3.7, -2.62], 0.02);
    for (let i = 0; i < 5; i++) {
      box('metal', 0.6, 0.15, 0.03, [4.2, 3.3 + i * 0.2, -2.36], 0.006);
      for (let p = 0; p < 8; p++) box((i + p) % 3 ? 'dark' : 'accent', 0.035, 0.035, 0.012, [4.2 - 0.23 + p * 0.065, 3.3 + i * 0.2, -2.342]);
    }
    cyl('white', 0.2, 0.05, [2.2, 5.5, -0.6], [0, 0, 0], 0.16);
    add('accent', new THREE.TorusGeometry(0.1, 0.008, 8, 48), [2.2, 5.473, -0.6], [Math.PI / 2, 0, 0]);
    box('wood', 1.7, 0.05, 0.75, [2.1, 3.8, -2.4], 0.012);
    for (const x of [1.35, 2.85]) box('dark', 0.05, 0.74, 0.6, [x, 3.43, -2.4]);
    box('glass', 0.85, 0.5, 0.03, [2.1, 4.2, -2.6], 0.012);
    cyl('dark', 0.03, 0.16, [2.1, 3.9, -2.6]);
    // Chambre : lit, climatisation réversible murale.
    box('wood', 1.7, 0.3, 2.1, [-3, 3.22, -1.7], 0.03);
    box('white', 1.62, 0.26, 2.02, [-3, 3.48, -1.68], 0.1);
    box('wood', 1.8, 0.95, 0.08, [-3, 3.55, -2.82], 0.02);
    for (const x of [-3.4, -2.6]) box('white', 0.62, 0.17, 0.4, [x, 3.68, -2.45], 0.08);
    box('white', 1.05, 0.32, 0.25, [-3, 5.05, -2.76], 0.07);
    box('dark', 0.88, 0.03, 0.03, [-3, 4.91, -2.65]);
    box('accent', 0.05, 0.014, 0.01, [-2.62, 5.03, -2.632]);
    // Groupe extérieur contre le pignon gauche.
    box('white', 0.42, 0.78, 1.02, [-5.55, 0.55, -1], 0.04);
    for (const r of [0.12, 0.2, 0.28]) add('dark', new THREE.TorusGeometry(r, 0.012, 8, 48), [-5.77, 0.56, -0.9], [0, Math.PI / 2, 0]);
    for (let i = 0; i < 4; i++) box('dark', 0.02, 0.62, 0.02, [-5.77, 0.56, -0.9], 0, [(i * Math.PI) / 4, 0, 0]);
    // Borne de recharge et son câble.
    box('green', 0.14, 0.66, 0.36, [5.33, 1.35, -0.6], 0.05);
    box('dark', 0.02, 0.34, 0.24, [5.405, 1.42, -0.6], 0.008);
    add('accent', new THREE.TorusGeometry(0.062, 0.01, 8, 40), [5.42, 1.44, -0.6], [0, Math.PI / 2, 0]);
    const lead = new THREE.CatmullRomCurve3([[5.36, 1.1, -0.6], [5.52, 0.5, -0.62], [5.8, 0.2, -0.75], [6.2, 0.35, -0.95], [6.53, 0.83, -1.05]].map((p) => new THREE.Vector3(...(p as Vec))));
    add('green', new THREE.TubeGeometry(lead, 48, 0.024, 10), [0, 0, 0]);
  }

  function buildCar() {
    // Profil latéral extrudé ; la voiture est garée nez vers l'avant (+z).
    const x = 7.45, z = 0.3, half = 0.82;
    const prof = (pts: [number, number][]) => {
      const c = new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p)));
      return c.getPoints(70);
    };
    const bodyTop = prof([[-2.08, 0.42], [-2.1, 0.72], [-1.96, 0.93], [-1.2, 0.99], [0.2, 0.96], [1.2, 0.89], [1.86, 0.74], [2.08, 0.55], [2.06, 0.34]]);
    const body = new THREE.Shape(bodyTop);
    body.lineTo(1.72, 0.27);
    body.absarc(1.31, 0.3, 0.385, 0, Math.PI, false);
    body.lineTo(-0.9, 0.24);
    body.absarc(-1.31, 0.3, 0.385, 0, Math.PI, false);
    body.lineTo(-2.04, 0.3);
    const ext = (s: THREE.Shape, w: number, b: number) => {
      const g = new THREE.ExtrudeGeometry(s, { depth: w * 2 - b * 2, bevelEnabled: true, bevelSize: b * 0.6, bevelThickness: b, bevelSegments: 6, curveSegments: 28 });
      g.translate(0, 0, -(w - b));
      return g;
    };
    const turn: Vec = [0, -Math.PI / 2, 0];
    add('paint', ext(body, half + 0.05, 0.1), [x, 0.02, z], turn);
    const cabin = new THREE.Shape(prof([[-1.92, 0.9], [-1.5, 1.24], [-0.85, 1.43], [-0.1, 1.45], [0.5, 1.28], [1.14, 0.88]]));
    add('glass', ext(cabin, half - 0.08, 0.14), [x, 0.02, z], turn);
    const roof = new THREE.Shape(prof([[-1.42, 1.29], [-0.85, 1.45], [-0.1, 1.47], [0.42, 1.34], [-0.1, 1.4], [-0.85, 1.38]]));
    add('paint', ext(roof, half - 0.1, 0.1), [x, 0.03, z], turn);
    for (const dz of [1.31, -1.31]) for (const s of [-1, 1]) {
      const wx = x + s * (half - 0.06);
      cyl('dark', 0.335, 0.23, [wx, 0.32, z + dz], [0, 0, Math.PI / 2]);
      cyl('metal', 0.225, 0.236, [wx, 0.32, z + dz], [0, 0, Math.PI / 2]);
      for (let i = 0; i < 5; i++) box('dark', 0.242, 0.07, 0.2, [wx, 0.32 + Math.sin(i * 1.2566) * 0.13, z + dz + Math.cos(i * 1.2566) * 0.13], 0, [-i * 1.2566, 0, 0]);
    }
    box('lamp', 1.3, 0.025, 0.03, [x, 0.74, z + 1.95], 0.01);
    box('accent', 1.4, 0.025, 0.03, [x, 0.84, z - 2.13], 0.01);
    box('dark', 0.03, 0.13, 0.17, [x - 0.9, 0.82, z - 1.35], 0.012);
  }

  // Le sol reste celui de la page : seule l'ombre portée est dessinée.
  const shadowMat = new THREE.ShadowMaterial({ color: '#0b1838', opacity: 0.2 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(70, 50), shadowMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.13;
  floor.receiveShadow = true;
  scene.add(floor);

  // Lumières : une clé avec ombres et les lampes de la maison, dosées selon l'heure.
  const day = new THREE.Color('#ffffff'), moon = new THREE.Color('#8fb0ff');
  const key = new THREE.DirectionalLight(day, 2.6);
  key.position.set(9, 15, 14);
  key.target.position.set(1, 2, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 5;
  Object.assign(key.shadow.camera, { left: -13, right: 15, top: 12, bottom: -14, near: 1, far: 50 });
  scene.add(key, key.target);
  const lamps = ([[-3.2, 1.9, 0], [2.9, 1.9, -0.6], [2.4, 5, -0.6], [-3, 4.9, -0.4], [0, 2.3, -0.8]] as Vec[]).map((p) => {
    const l = new THREE.PointLight('#ffcf8a', 2, 6, 1.6);
    l.position.set(...p);
    scene.add(l);
    return l;
  });
  let night = 0, nightTo = 0;
  const applyNight = () => {
    key.intensity = 2.6 - 1.9 * night;
    key.color.copy(day).lerp(moon, night);
    scene.environmentIntensity = 0.55 - 0.38 * night;
    for (const l of lamps) l.intensity = 1.5 + 9 * night;
    shadowMat.opacity = 0.2 + 0.25 * night;
  };
  applyNight();

  // Câbles : un shader fait circuler le courant du tableau vers l'équipement.
  const clock = { value: 0 };
  const cables = CIRCUITS.map(({ id, path }) => {
    const curve = new THREE.CurvePath<THREE.Vector3>();
    const pts = path.map((p) => new THREE.Vector3(...p));
    let from = pts[0];
    for (let i = 1; i < pts.length; i++) {
      const next = pts[i + 1];
      if (!next) { curve.add(new THREE.LineCurve3(from, pts[i])); break; }
      const r = Math.min(0.14, from.distanceTo(pts[i]) / 2, next.distanceTo(pts[i]) / 2);
      const a = pts[i].clone().lerp(from, r / from.distanceTo(pts[i]));
      const b = pts[i].clone().lerp(next, r / next.distanceTo(pts[i]));
      curve.add(new THREE.LineCurve3(from, a));
      curve.add(new THREE.QuadraticBezierCurve3(a, pts[i], b));
      from = b;
    }
    const length = curve.getLength();
    const mat = new THREE.ShaderMaterial({
      uniforms: { uT: clock, uOn: { value: 1 }, uLen: { value: length }, uIdle: { value: idle }, uHot: { value: accent } },
      vertexShader: 'varying float vU; uniform float uLen; void main(){ vU = uv.x * uLen; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying float vU; uniform float uT, uOn; uniform vec3 uIdle, uHot;
        void main(){
          float d = fract(vU / 1.7 - uT * 0.75);
          float pulse = smoothstep(0.55, 0.97, d) * (1.0 - smoothstep(0.97, 1.0, d));
          vec3 c = mix(uIdle * 0.55, uHot * (0.62 + 1.1 * pulse), uOn);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.ceil(length * 14), 0.032, 8), mat);
    scene.add(mesh);
    return { id, mat };
  });

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let station: Station = 'overview';
  const eye = new THREE.Vector3(...VIEWS.overview.eye);
  const at = new THREE.Vector3(...VIEWS.overview.at);
  const region = { x: 0, y: 0, w: 1, h: 1 };
  const centre = { x: 0, y: 0 };
  let scroll = 0;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let w = 0, h = 0, raf = 0, visible = false, last = 0, first = true;

  const lights = (s: Station, id: Station[]) => s === 'overview' || s === 'panel' || s === 'building' || id.includes(s);

  function step(dt: number) {
    const k = reduced ? 1 : 1 - Math.exp(-dt * 3.2);
    const view = VIEWS[station];
    const target = new THREE.Vector3(...view.at);
    const goal = new THREE.Vector3(...view.eye);
    // Distance à laquelle le sujet remplit la zone sans en sortir, quel que soit l'écran.
    const perPixel = Math.max(view.fit[0] / region.w, view.fit[1] / region.h);
    goal.sub(target).setLength((h * perPixel) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))).add(target);
    eye.lerp(goal, k);
    at.lerp(target, k);
    centre.x += (region.x + region.w / 2 - centre.x) * k;
    centre.y += (region.y + region.h / 2 - centre.y) * k;
    pointer.sx += (pointer.x - pointer.sx) * k;
    pointer.sy += (pointer.y - pointer.sy) * k;
    const dist = eye.distanceTo(at);
    camera.position.set(eye.x + pointer.sx * dist * 0.045, eye.y - pointer.sy * dist * 0.025, eye.z);
    camera.lookAt(at);
    camera.setViewOffset(w, h, w / 2 - centre.x, h / 2 - centre.y - scroll, w, h);
    if (Math.abs(nightTo - night) > 0.001) { night += (nightTo - night) * k; applyNight(); }
    clock.value += reduced ? 0 : dt;
    for (const c of cables) c.mat.uniforms.uOn.value += ((lights(station, c.id) ? 1 : 0) - c.mat.uniforms.uOn.value) * k;
  }
  function draw() {
    renderer.render(scene, camera);
    if (first) { first = false; onFirstFrame?.(); }
  }
  function loop(now: number) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    step(dt);
    draw();
  }
  const sync = () => {
    const run = visible && !document.hidden && !host.hasAttribute('data-paused');
    if (run && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  const resize = () => {
    w = host.clientWidth || 1; h = host.clientHeight || 1;
    // Net sur téléphone, plafonné à environ 1,8 million de pixels sur grand écran.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, Math.max(1, Math.sqrt(1.8e6 / (w * h)))));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = (e.clientY / innerHeight) * 2 - 1;
  };
  const ro = new ResizeObserver(() => { resize(); if (!raf) { step(0); draw(); } });
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); });
  const mo = new MutationObserver(sync);
  resize();
  ro.observe(host); io.observe(host); mo.observe(host, { attributes: true, attributeFilter: ['data-paused'] });
  document.addEventListener('visibilitychange', sync);
  addEventListener('pointermove', onPointer, { passive: true });

  return {
    go(s) { station = s; },
    setNight(n) { nightTo = n; },
    setRegion(x, y, rw, rh) { Object.assign(region, { x, y, w: Math.max(rw, 1), h: Math.max(rh, 1) }); },
    setScroll(y) { scroll = y; },
    jump() { step(100); },
    renderOnce() { step(0); draw(); },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect(); mo.disconnect();
      document.removeEventListener('visibilitychange', sync);
      removeEventListener('pointermove', onPointer);
      env.dispose(); pmrem.dispose(); renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
