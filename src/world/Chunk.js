/**
 * Chunk-Hilfsfunktionen. Ein Chunk umfasst 16×16×16 Blöcke und speichert
 * Material-IDs in einem Uint16Array (Index = x + z*16 + y*256).
 */
import { GameConfig } from '../core/GameConfig.js';

export const CS = GameConfig.chunkSize;
export const CS2 = CS * CS;
export const CS3 = CS * CS * CS;

/** Numerischer Chunk-Schlüssel (schneller als Strings in heißen Schleifen) */
// cx/cz: ±32768 Chunks (±524 km), cy: ±4096 – bleibt unter 2^53
export const chunkKey = (cx, cy, cz) => ((cy + 4096) * 65536 + (cx + 32768)) * 65536 + (cz + 32768);
export const keyToChunk = (k) => {
  const cz = (k % 65536) - 32768;
  const r = Math.floor(k / 65536);
  const cx = (r % 65536) - 32768;
  const cy = Math.floor(r / 65536) - 4096;
  return [cx, cy, cz];
};

export const localIndex = (lx, ly, lz) => lx + lz * CS + ly * CS2;
export const toChunk = (v) => Math.floor(v / CS);
export const toLocal = (v) => ((v % CS) + CS) % CS;
