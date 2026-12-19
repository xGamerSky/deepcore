/**
 * Sichtbare Landesgrenze (wie die Grenzsteine in Die Siedler): rot-weiße Pfähle mit Seil
 * entlang der Kante zwischen eigenem und noch fremdem Land, an den Sektor-Ecken ein Fähnchen.
 * Wird neu aufgebaut, sobald sich der Grundbesitz ändert.
 */
import { MeshBuilder, StandardMaterial, DynamicTexture, Texture, Color3, Vector3 } from '../core/babylon.js';
import { inSectorGrid, SECTOR, sectorRect, sectorKey, ownsLand, claimPole, POLES, POLE_STEP } from './Land.js';

const STEP = POLE_STEP; // Abstand der Pfähle (m)

export class LandBorder {
  constructor(game) {
    this.game = game;
    this.scene = game.sceneManager.scene;
    this.sig = null;
    this.t = 0;
    this.items = [];
    this.makeSources();
  }

  makeSources() {
    const s = this.scene;
    // Pfahl mit roten und weißen Ringen
    const tex = new DynamicTexture('landPostTex', { width: 4, height: 16 }, s, false, Texture.NEAREST_SAMPLINGMODE);
    const ctx = tex.getContext();
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#f2efe6' : '#d23a2c';
      ctx.fillRect(0, i * 4, 4, 4);
    }
    tex.update(false);
    const post = new StandardMaterial('landPostMat', s);
    post.diffuseTexture = tex;
    post.emissiveColor = new Color3(0.18, 0.12, 0.1);
    post.specularColor = Color3.Black();
    const rope = new StandardMaterial('landRopeMat', s);
    rope.diffuseColor = Color3.FromHexString('#e8d9a8');
    rope.emissiveColor = new Color3(0.15, 0.13, 0.08);
    rope.specularColor = Color3.Black();
    const flag = new StandardMaterial('landFlagMat', s);
    flag.diffuseColor = Color3.FromHexString('#e84d3d');
    flag.emissiveColor = new Color3(0.35, 0.08, 0.05);
    flag.specularColor = Color3.Black();
    flag.backFaceCulling = false;
    this.mats = [post, rope, flag];
    this.textures = [tex];
    const hide = (m) => {
      m.position.y = -5000;
      m.isPickable = false;
      return m;
    };
    this.src = {
      post: hide(MeshBuilder.CreateBox('landPost', { width: 0.16, height: 1.6, depth: 0.16 }, s)),
      rope: hide(MeshBuilder.CreateBox('landRope', { width: 0.05, height: 0.05, depth: 1 }, s)),
      flag: hide(MeshBuilder.CreateBox('landFlag', { width: 0.04, height: 0.42, depth: 0.62 }, s)),
    };
    this.src.post.material = post;
    this.src.rope.material = rope;
    this.src.flag.material = flag;
  }

  signature() {
    const st = this.game.state;
    if (!st?.land) return 'all';
    const claims = st.claims ? [...st.claims].map(([k, c]) => k + c.side + c.reach.join('.')).join('|') : '';
    return st.meta.planet + ':' + st.land.size + ':' + [...st.land].sort().join(';') + '#' + claims;
  }

  update(dt) {
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 1;
    const sig = this.signature();
    if (sig === this.sig) return;
    this.sig = sig;
    this.rebuild();
  }

  /** Bodenhöhe einer (fremden, also unveränderten) Spalte */
  ground(x, z) {
    const gen = this.game.state.world.gen;
    if (!gen.inBounds(x, z)) return 0;
    return gen.surfaceTop(x, z) + 1;
  }

  clear() {
    for (const m of this.items) m.dispose();
    this.items = [];
  }

  rebuild() {
    this.clear();
    const st = this.game.state;
    const land = st.land;
    if (!land) return;
    const foreign = (sx, sz) => inSectorGrid(sx, sz) && !land.has(sectorKey(sx, sz));
    const posts = new Map();
    const ropes = [];
    const post = (px, pz, gx, gz, corner) => {
      const k = px + ',' + pz;
      let p = posts.get(k);
      if (!p) {
        p = { x: px, z: pz, y: this.ground(gx, gz), corner };
        posts.set(k, p);
      } else if (corner) p.corner = true;
      return p;
    };
    // Kante als Pfahlreihe: (x,z) Start, (dx,dz) Richtung, (ox,oz) Versatz zur fremden Spalte.
    // Teile, die eine laufende Vermessung schon erschlossen hat, sind keine Grenze mehr.
    const edge = (x, z, dx, dz, ox, oz) => {
      let prev = null;
      for (let i = 0; i <= SECTOR; i += STEP) {
        const px = x + dx * i,
          pz = z + dz * i;
        // fremde Spalte an dieser Stelle (an der Sektor-Ecke die innere)
        const cx = px + ox - (dx && i === SECTOR ? 1 : 0),
          cz = pz + oz - (dz && i === SECTOR ? 1 : 0);
        if (ownsLand(st, cx, cz)) {
          prev = null;
          continue;
        }
        const p = post(px, pz, cx, cz, i === 0 || i === SECTOR);
        if (prev) ropes.push([prev, p]);
        prev = p;
      }
    };
    // Laufende Vermessung: Pfahl-Linie im Sektor + Seitenlinien zum fremden Nachbarn
    const claimLine = (sx, sz, c) => {
      let prev = null;
      for (let i = 0; i < POLES; i++) {
        const [px, pz] = claimPole(c.side, sx, sz, i, c.reach[i]);
        const p = post(px, pz, px - (c.side === 'e' ? 1 : 0), pz - (c.side === 's' ? 1 : 0), false);
        if (prev) ropes.push([prev, p]);
        prev = p;
      }
      const along = c.side === 'w' || c.side === 'e';
      for (const end of [0, POLES - 1]) {
        const nsx = sx + (along ? 0 : end ? 1 : -1),
          nsz = sz + (along ? (end ? 1 : -1) : 0);
        if (!foreign(nsx, nsz) || !c.reach[end]) continue;
        let p0 = null;
        for (let d = 0; ; d = Math.min(c.reach[end], d + STEP)) {
          const [px, pz] = claimPole(c.side, sx, sz, end, d);
          const p = post(px, pz, px, pz, d === 0);
          if (p0) ropes.push([p0, p]);
          p0 = p;
          if (d >= c.reach[end]) break;
        }
      }
    };
    for (const k of land) {
      const [sx, sz] = k.split(',').map(Number);
      const r = sectorRect(sx, sz);
      const x1 = r.x1 + 1,
        z1 = r.z1 + 1;
      if (foreign(sx - 1, sz)) edge(r.x0, r.z0, 0, 1, -1, 0);
      if (foreign(sx + 1, sz)) edge(x1, r.z0, 0, 1, 0, 0);
      if (foreign(sx, sz - 1)) edge(r.x0, r.z0, 1, 0, 0, -1);
      if (foreign(sx, sz + 1)) edge(r.x0, z1, 1, 0, 0, 0);
    }
    for (const [k, c] of st.claims || []) {
      const [sx, sz] = k.split(',').map(Number);
      claimLine(sx, sz, c);
    }
    const add = (src, name) => {
      const m = src.createInstance(name);
      m.isPickable = false;
      this.items.push(m);
      return m;
    };
    let n = 0;
    for (const p of posts.values()) {
      const m = add(this.src.post, 'landPost' + n++);
      m.position.set(p.x, p.y + 0.8, p.z);
      m.freezeWorldMatrix();
      if (p.corner) {
        const f = add(this.src.flag, 'landFlag' + n);
        f.position.set(p.x, p.y + 1.38, p.z + 0.33);
        f.freezeWorldMatrix();
      }
    }
    for (const [a, b] of ropes) {
      const m = add(this.src.rope, 'landRope' + n++);
      const ya = a.y + 1.15,
        yb = b.y + 1.15;
      m.position.set((a.x + b.x) / 2, (ya + yb) / 2, (a.z + b.z) / 2);
      m.scaling.z = Math.hypot(b.x - a.x, yb - ya, b.z - a.z);
      m.lookAt(new Vector3(b.x, yb, b.z));
      m.freezeWorldMatrix();
    }
  }

  dispose() {
    this.clear();
    for (const m of Object.values(this.src)) m.dispose();
    for (const m of this.mats) m.dispose();
    for (const t of this.textures) t.dispose();
  }
}
