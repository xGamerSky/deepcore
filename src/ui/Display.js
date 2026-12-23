/**
 * Anzeige (seit 0.11): Größe der Oberfläche, Farben für Farbenblinde und hoher Kontrast.
 * Die Größe ist der Seitenzoom der Desktop-App: Alles bleibt scharf, und Maus und Fenstermaße stimmen weiter.
 */
export const UI_SIZES = [80, 90, 100, 110, 125, 150];
export const UI_COLORS = {
  normal: { name: 'Normal' },
  cb: { name: 'Farbenblind' },
};
/** So viel Platz braucht die Oberfläche: auf kleinen Fenstern wird die Vergrößerung begrenzt */
const MIN_W = 1120,
  MIN_H = 640;

let zoom = 1,
  wish = 1,
  colors = 'normal';

const fit = () => {
  const most = Math.min((innerWidth * zoom) / MIN_W, (innerHeight * zoom) / MIN_H);
  const z = Math.max(0.5, Math.min(wish, Math.max(1, most)));
  if (Math.abs(z - zoom) < 0.01) return;
  zoom = z;
  window.deepcoreDesktop.zoom(z);
};

export const canZoom = () => !!window.deepcoreDesktop?.zoom;
/** Aktueller Zoom – die 3D-Auflösung rechnet ihn wieder heraus (Game.applySettings) */
export const uiZoom = () => zoom;

export function applyDisplay(settings = {}) {
  colors = UI_COLORS[settings.uiColors] ? settings.uiColors : 'normal';
  const root = document.documentElement;
  root.dataset.colors = colors;
  root.dataset.contrast = settings.uiContrast ? 'high' : '';
  wish = (UI_SIZES.includes(settings.uiSize) ? settings.uiSize : 100) / 100;
  if (canZoom()) fit();
}
if (typeof window !== 'undefined') window.addEventListener('resize', () => canZoom() && fit());

/** Farbe für „geht“ und „geht nicht“ in der Spielwelt (Bauvorschau) als [r, g, b] */
export const okColor = () => (colors === 'cb' ? [0.15, 0.55, 1] : [0.2, 1, 0.4]);
export const badColor = () => (colors === 'cb' ? [1, 0.6, 0.05] : [1, 0.25, 0.2]);
