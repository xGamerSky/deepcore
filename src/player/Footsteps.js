/**
 * Schritt- und Landegeräusche – passend zum Untergrund:
 *  - auf dem Grundstück der Block unter den Füßen (Erde, Sand, Stein, Erze …)
 *  - außerhalb das Biom (Gras, Sand, Schnee, Sumpf) bzw. Holzboden der Gebäude
 */
import { BLOCKS } from '../world/BlockRegistry.js';

const STEP_WALK = 2.1; // Meter pro Schritt
const BIOME_GROUND = { desert: 'sand', palm_coast: 'sand', snowy_plains: 'snow', snowy_taiga: 'snow', swamp: 'mud', mangrove_swamp: 'mud' };

export class Footsteps {
  constructor(game) {
    this.game = game;
    this.dist = 0;
    this.lastVy = 0;
    this.wasGround = true;
  }

  /** Untergrund unter den Füßen als Sound-Schlüssel / Block */
  ground() {
    const g = this.game;
    const p = g.player.pos;
    const x = Math.floor(p.x),
      y = Math.floor(p.y - 0.05),
      z = Math.floor(p.z);
    if (g.player.seatPos) return { key: 'iron' }; // Raketenkabine
    const w = g.state.world;
    if (w.gen.inBounds(x, z)) {
      const b = BLOCKS[w.getBlock(x, y, z)];
      if (b && b.solid) return b;
    }
    if (g.env.isSolid(x, y, z)) return { key: 'plank' }; // Gebäude, Plätze, Stege
    if (g.machines.colliders().some((c) => p.x >= c.min[0] && p.x <= c.max[0] && p.z >= c.min[2] && p.z <= c.max[2])) return { key: 'iron' };
    const biome = g.env.biomeAt(p.x, p.z);
    return { key: BIOME_GROUND[biome?.id] || 'grass' };
  }

  update(dt) {
    const g = this.game;
    const pl = g.player;
    const ground = pl.onGround;
    // Landen nach einem Sprung / Fall
    if (ground && !this.wasGround && this.lastVy < -6) {
      g.sound.playBlock(this.ground(), this.lastVy < -14 ? 'break' : 'hit', Math.min(0.6, 0.15 + -this.lastVy / 40));
      this.dist = 0;
    }
    this.wasGround = ground;
    this.lastVy = pl.vel.y;
    if (pl.onLadder) {
      // Sprossen knarzen beim Klettern
      this.dist += Math.abs(pl.vel.y) * dt;
      if (this.dist > 0.9) {
        this.dist = 0;
        g.sound.playBlock({ key: 'plank' }, 'hit', 0.18);
      }
      return;
    }
    if (!ground) return;
    const speed = Math.hypot(pl.vel.x, pl.vel.z);
    if (speed < 0.6) {
      this.dist = Math.min(this.dist, STEP_WALK * 0.6);
      return;
    }
    this.dist += speed * dt;
    if (this.dist >= STEP_WALK) {
      this.dist = 0;
      g.sound.playBlock(this.ground(), 'hit', 0.16);
    }
  }
}
