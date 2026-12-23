/**
 * Große Tiefen (bis 25.000 m): Grafikkarten rechnen nur mit einfacher Genauigkeit. Ab etwa 7.000 m sprang dadurch das
 * Werkzeug in der Hand um mehrere Bildpunkte und der Rahmen um den Block flackerte. Deshalb zeichnet Babylon alles
 * relativ zum Auge (useLargeWorldRendering in main.js); „world“ und „viewProjection“ kommen schon verschoben im Shader an.
 *
 * Eigene Shader, die echte Weltkoordinaten brauchen (Wellen, Wolken, Spiegel), addieren dafür „origin“.
 */
import { OverrideMatrixFunctions } from './babylon.js';

export function bindOrigin(material, scene) {
  // Getter statt Werten: gilt bei jedem Zeichnen neu, auch im Spiegelbild (dort ist das Auge gespiegelt)
  material.setVector3('origin', {
    get x() {
      return scene.floatingOriginOffset.x;
    },
    get y() {
      return scene.floatingOriginOffset.y;
    },
    get z() {
      return scene.floatingOriginOffset.z;
    },
  });
}

/**
 * Szene und Engine eines Vorschaubilds schließen. Babylon schaltet beim Schließen der letzten Szene einer Engine die
 * Verschiebung zum Auge für ALLE Engines ab; im laufenden Spiel wären danach Tiere und andere Instanzen unsichtbar.
 */
export function closePreview(scene, engine) {
  scene.dispose();
  engine.dispose();
  OverrideMatrixFunctions(); // wirkt nur auf Szenen mit useLargeWorldRendering
}
