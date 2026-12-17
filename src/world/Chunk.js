/**
 * Chunk-Hilfsfunktionen. Ein Chunk umfasst 16×16×16 Blöcke und speichert
 * Material-IDs in einem Uint8Array (Index = x + z*16 + y*256).
 */
import { GameConfig } from '../core/GameConfig.js';

export const CS = GameConfig.chunkSize;
export const CS2 = CS * CS;
export const CS3 = CS * CS * CS;

/** Numerischer Chunk-Schlüssel (schneller als Strings in heißen Schleifen) */
export const chunkKey = (cx, cy, cz) => ((cy + 4096) * 256 + (cx + 128)) * 256 + (cz + 128);
export const keyToChunk = (k) => {
  const cz = (k % 256) - 128;
  const r = Math.floor(k / 256);
  const cx = (r % 256) - 128;
  const cy = Math.floor(r / 256) - 4096;
  return [cx, cy, cz];
};

export const localIndex = (lx, ly, lz) => lx + lz * CS + ly * CS2;
export const toChunk = (v) => Math.floor(v / CS);
export const toLocal = (v) => ((v % CS) + CS) % CS;
