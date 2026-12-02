// Lógica principal do FPS Tático 3D - Operação Sentinela

(function () {
  'use strict';

  const { Mat4, WebGLRenderer, rayIntersectsAABB } = window.Engine3D;

  // --- Áudio Procedural (Web Audio API) ---
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.noiseBuffer = null;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        const len = this.ctx.sampleRate * 0.4;
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }

    toggle() {
      this.enabled = !this.enabled;
      return this.enabled;
    }

    playRifleShot() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;

      // 1. Estalo supersônico agudo inicial
      const crackSrc = this.ctx.createBufferSource();
      crackSrc.buffer = this.noiseBuffer;
      const hpFilter = this.ctx.createBiquadFilter();
      hpFilter.type = 'highpass';
      hpFilter.frequency.setValueAtTime(1900, now);
      const crackGain = this.ctx.createGain();
      crackGain.gain.setValueAtTime(0.28, now);
      crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      crackSrc.connect(hpFilter);
      hpFilter.connect(crackGain);
      crackGain.connect(this.ctx.destination);
      crackSrc.start(now);
      crackSrc.stop(now + 0.05);

      // 2. Corpo do disparo (ruído filtrado)
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1500, now);
      filter.frequency.exponentialRampToValueAtTime(240, now + 0.18);
      filter.Q.value = 0.7;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.38, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.2);

      // 3. Grave de impacto do cano
      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
      og.gain.setValueAtTime(0.42, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(og);
      og.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);

      // 4. Clique mecânico do ferrolho
      const boltOsc = this.ctx.createOscillator();
      const boltGain = this.ctx.createGain();
      boltOsc.type = 'square';
      boltOsc.frequency.setValueAtTime(2400, now + 0.03);
      boltOsc.frequency.exponentialRampToValueAtTime(900, now + 0.06);
      boltGain.gain.setValueAtTime(0.05, now + 0.03);
      boltGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      boltOsc.connect(boltGain);
      boltGain.connect(this.ctx.destination);
      boltOsc.start(now + 0.03);
      boltOsc.stop(now + 0.07);
    }

    playEnemyShot(dist = 12) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const vol = Math.max(0.04, Math.min(0.24, 0.28 - dist * 0.006));

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1050, now);
      filter.frequency.exponentialRampToValueAtTime(280, now + 0.12);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.14);

      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.07);
      og.gain.setValueAtTime(vol * 0.65, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(og);
      og.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    }

    playHitmarker(isCrit) {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isCrit ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(isCrit ? 2100 : 1320, now);
      osc.frequency.exponentialRampToValueAtTime(isCrit ? 1250 : 780, now + 0.07);
      gain.gain.setValueAtTime(isCrit ? 0.25 : 0.19, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    playEnemyEliminated() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(990, now + 0.055);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    playMeleeHit() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    }

    playDefeat() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.85);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.92);
    }

    playReload() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      [0, 0.28].forEach((delay, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(idx === 0 ? 420 : 640, now + delay);
        gain.gain.setValueAtTime(0.09, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.05);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + delay);
        osc.stop(now + delay + 0.06);
      });
    }

    playDamage() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    }

    playPickup() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.setValueAtTime(780, now + 0.07);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    }
  }

  // --- Construção do Cenário Militar ---
  const ARENA_HALF = 42;

  function createObstacle(x, y, z, w, h, d, tex, color, uvScale, shape = 'box', shadow = true) {
    return {
      x, y, z, w, h, d,
      tex,
      color,
      uvScale: uvScale || [1, 1],
      shape,
      shadow,
      min: [x - w * 0.5, y - h * 0.5, z - d * 0.5],
      max: [x + w * 0.5, y + h * 0.5, z + d * 0.5],
    };
  }

  function buildArenaObstacles() {
    const obs = [];

    // 1. Muros perimetrais da base com acabamento superior
    const wallH = 5.5;
    const wallT = 2.0;
    const span = ARENA_HALF * 2 + wallT;
    obs.push(createObstacle(0, wallH / 2, -ARENA_HALF - wallT / 2, span, wallH, wallT, 'concrete', [0.76, 0.77, 0.74], [18, 1.5], 'box', false));
    obs.push(createObstacle(0, wallH / 2,  ARENA_HALF + wallT / 2, span, wallH, wallT, 'concrete', [0.76, 0.77, 0.74], [18, 1.5], 'box', false));
    obs.push(createObstacle(-ARENA_HALF - wallT / 2, wallH / 2, 0, wallT, wallH, span, 'concrete', [0.72, 0.74, 0.71], [18, 1.5], 'box', false));
    obs.push(createObstacle( ARENA_HALF + wallT / 2, wallH / 2, 0, wallT, wallH, span, 'concrete', [0.72, 0.74, 0.71], [18, 1.5], 'box', false));

    // Frisos superiores nos muros
    obs.push(createObstacle(0, wallH + 0.2, -ARENA_HALF - wallT / 2, span, 0.4, wallT + 0.3, 'metal', [0.38, 0.40, 0.38], [18, 1], 'box', false));
    obs.push(createObstacle(0, wallH + 0.2,  ARENA_HALF + wallT / 2, span, 0.4, wallT + 0.3, 'metal', [0.38, 0.40, 0.38], [18, 1], 'box', false));
    obs.push(createObstacle(-ARENA_HALF - wallT / 2, wallH + 0.2, 0, wallT + 0.3, 0.4, span, 'metal', [0.38, 0.40, 0.38], [18, 1], 'box', false));
    obs.push(createObstacle( ARENA_HALF + wallT / 2, wallH + 0.2, 0, wallT + 0.3, 0.4, span, 'metal', [0.38, 0.40, 0.38], [18, 1], 'box', false));

    // 2. Torres de vigia militares nos 4 cantos
    const corners = [[-36, -36], [36, -36], [-36, 36], [36, 36]];
    for (const [cx, cz] of corners) {
      // Base de concreto
      obs.push(createObstacle(cx, 0.65, cz, 4.6, 1.3, 4.6, 'concrete', [0.64, 0.66, 0.62], [2, 1]));
      // 4 pilares de aço
      [[-1.75, -1.75], [1.75, -1.75], [-1.75, 1.75], [1.75, 1.75]].forEach(([ox, oz]) => {
        obs.push(createObstacle(cx + ox, 3.9, cz + oz, 0.42, 5.2, 0.42, 'metal', [0.42, 0.44, 0.42], [1, 4]));
        obs.push(createObstacle(cx + ox, 7.8, cz + oz, 0.32, 2.2, 0.32, 'metal', [0.42, 0.44, 0.42], [1, 2]));
      });
      // Plataforma elevada + parapeito + teto
      obs.push(createObstacle(cx, 6.5, cz, 4.8, 0.45, 4.8, 'metal', [0.48, 0.50, 0.46], [2, 1]));
      obs.push(createObstacle(cx, 7.25, cz + 2.15, 4.6, 1.1, 0.35, 'container', [0.45, 0.52, 0.42], [2, 1]));
      obs.push(createObstacle(cx, 7.25, cz - 2.15, 4.6, 1.1, 0.35, 'container', [0.45, 0.52, 0.42], [2, 1]));
      obs.push(createObstacle(cx + 2.15, 7.25, cz, 0.35, 1.1, 4.2, 'container', [0.45, 0.52, 0.42], [2, 1]));
      obs.push(createObstacle(cx - 2.15, 7.25, cz, 0.35, 1.1, 4.2, 'container', [0.45, 0.52, 0.42], [2, 1]));
      obs.push(createObstacle(cx, 9.0, cz, 5.4, 0.45, 5.4, 'container', [0.38, 0.44, 0.36], [2, 1]));
    }

    // 3. Hangar Militar de Operações (Norte)
    const hx = 0, hz = -25;
    obs.push(createObstacle(hx, 2.1, hz - 4.8, 15.6, 4.2, 0.55, 'container', [0.56, 0.64, 0.54], [6, 2])); // Parede fundo
    [-7.4, 7.4].forEach((px) => {
      [-4.6, 0, 4.6].forEach((pz) => {
        obs.push(createObstacle(hx + px, 2.6, hz + pz, 0.55, 5.2, 0.55, 'metal', [0.46, 0.48, 0.46], [1, 3]));
      });
    });
    obs.push(createObstacle(hx, 5.35, hz, 16.2, 0.5, 10.6, 'container', [0.44, 0.50, 0.44], [6, 3])); // Teto do hangar

    // 4. Duas Casamatas / Bunkers de Combate (Leste e Oeste)
    [-25, 25].forEach((bx) => {
      const sign = bx < 0 ? 1 : -1;
      // Paredes laterais do bunker
      obs.push(createObstacle(bx - 3.0, 1.6, 0, 0.75, 3.2, 8.8, 'concrete', [0.70, 0.72, 0.68], [3, 1.5]));
      obs.push(createObstacle(bx + 3.0, 1.6, 0, 0.75, 3.2, 8.8, 'concrete', [0.70, 0.72, 0.68], [3, 1.5]));
      // Parede frontal voltada ao centro com fresta de tiro
      obs.push(createObstacle(bx + sign * 3.0, 0.65, 0, 0.75, 1.3, 8.8, 'concrete', [0.74, 0.76, 0.72], [3, 1]));
      obs.push(createObstacle(bx + sign * 3.0, 2.75, 0, 0.75, 0.9, 8.8, 'concrete', [0.70, 0.72, 0.68], [3, 1]));
      // Laje de concreto superior
      obs.push(createObstacle(bx, 3.4, 0, 7.2, 0.48, 9.4, 'concrete', [0.60, 0.62, 0.58], [3, 3]));
    });

    // 5. Pórtico Militar de Entrada (Sul, atrás do ponto inicial)
    obs.push(createObstacle(-6.5, 2.2, 36.5, 1.4, 4.4, 1.4, 'concrete', [0.68, 0.70, 0.66], [1, 2]));
    obs.push(createObstacle( 6.5, 2.2, 36.5, 1.4, 4.4, 1.4, 'concrete', [0.68, 0.70, 0.66], [1, 2]));
    obs.push(createObstacle(0, 4.7, 36.5, 14.8, 0.85, 1.6, 'metal', [0.42, 0.46, 0.40], [5, 1]));

    // 6. Contêineres militares de cobertura
    obs.push(createObstacle(-13.5, 1.4, -12, 6.2, 2.8, 2.6, 'container', [0.72, 0.85, 0.72], [3, 1.2]));
    obs.push(createObstacle( 14.5, 1.4, -14, 2.6, 2.8, 6.4, 'container', [0.88, 0.78, 0.58], [3, 1.2]));
    obs.push(createObstacle(-15.5, 1.4,  15, 2.6, 2.8, 6.4, 'container', [0.84, 0.75, 0.55], [3, 1.2]));
    obs.push(createObstacle( 13.5, 1.4,  14, 6.2, 2.8, 2.6, 'container', [0.68, 0.80, 0.68], [3, 1.2]));

    // 7. Muros internos e barreiras de concreto táticas
    obs.push(createObstacle(-7, 0.75, -5.5, 3.6, 1.5, 0.85, 'concrete', [0.84, 0.85, 0.82], [2, 1]));
    obs.push(createObstacle( 7, 0.75, -5.5, 3.6, 1.5, 0.85, 'concrete', [0.84, 0.85, 0.82], [2, 1]));
    obs.push(createObstacle(-7, 0.75,  7.0, 3.6, 1.5, 0.85, 'concrete', [0.84, 0.85, 0.82], [2, 1]));
    obs.push(createObstacle( 7, 0.75,  7.0, 3.6, 1.5, 0.85, 'concrete', [0.84, 0.85, 0.82], [2, 1]));
    obs.push(createObstacle(-19, 1.15, -24, 5.2, 2.3, 0.8, 'concrete', [0.78, 0.79, 0.76], [3, 1.2]));
    obs.push(createObstacle( 19, 1.15, -24, 5.2, 2.3, 0.8, 'concrete', [0.78, 0.79, 0.76], [3, 1.2]));

    // 8. Sacos de areia
    obs.push(createObstacle(0, 0.6, -13, 4.4, 1.2, 1.0, 'sandbag', [0.95, 0.90, 0.80], [2.5, 1]));
    obs.push(createObstacle(0, 0.6,  14, 4.4, 1.2, 1.0, 'sandbag', [0.95, 0.90, 0.80], [2.5, 1]));
    obs.push(createObstacle(-12, 0.6, 2, 1.0, 1.2, 4.4, 'sandbag', [0.95, 0.90, 0.80], [2.5, 1]));
    obs.push(createObstacle( 12, 0.6, 2, 1.0, 1.2, 4.4, 'sandbag', [0.95, 0.90, 0.80], [2.5, 1]));

    // 9. Pilhas de caixas militares de suprimento
    const crateSpots = [
      [-4.2, 0.8, 0, 1.6], [4.2, 0.8, 0, 1.6],
      [-4.2, 0.8, -24, 1.6], [4.2, 0.8, -24, 1.6],
      [-20, 0.8, 22, 1.8], [20, 0.8, 22, 1.8],
      [-24, 0.8, 10, 1.6], [24, 0.8, -10, 1.6],
    ];
    for (const [x, y, z, s] of crateSpots) {
      obs.push(createObstacle(x, y, z, s, s, s, 'crate', [0.95, 0.95, 0.90], [1, 1]));
      obs.push(createObstacle(x + 0.15, y + s * 0.85, z - 0.1, s * 0.68, s * 0.68, s * 0.68, 'crate', [0.90, 0.88, 0.82], [1, 1]));
    }

    // 10. Barris militares cilíndricos (combustível vermelho e suprimento verde-oliva)
    const barrelSpots = [
      [-5.6, -22.5, true], [-5.6, -23.7, false], [5.8, -22.5, false],
      [-9.8, -11.5, true], [-9.8, -12.7, false],
      [12.5, -10.2, true], [13.6, -10.2, false],
      [-13.5, 11.2, false], [-13.5, 12.4, true],
      [10.0, 13.8, true], [10.0, 15.0, false],
      [-21.2, -3.2, true], [21.2, 3.2, false],
      [-4.5, 25.5, false], [4.5, 25.5, true],
    ];
    for (const [bx, bz, isHazard] of barrelSpots) {
      const col = isHazard ? [0.92, 0.28, 0.24] : [0.58, 0.72, 0.48];
      obs.push(createObstacle(bx, 0.66, bz, 0.92, 1.32, 0.92, 'barrel', col, [1, 1], 'cylinder', true));
    }

    return obs;
  }

  // --- Colisão Deslizante Cilindro x AABB ---
  function resolveHorizontalCollisions(pos, radius, height, obstacles) {
    const minY = pos[1];
    const maxY = pos[1] + height;

    for (let i = 0; i < obstacles.length; i++) {
      const b = obstacles[i];
      if (maxY <= b.min[1] || minY >= b.max[1]) continue;

      const closestX = Math.max(b.min[0], Math.min(pos[0], b.max[0]));
      const closestZ = Math.max(b.min[2], Math.min(pos[2], b.max[2]));

      const dx = pos[0] - closestX;
      const dz = pos[2] - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 1e-5) {
          const push = radius - dist;
          pos[0] += (dx / dist) * push;
          pos[2] += (dz / dist) * push;
        } else {
          // Caso raro dentro da caixa: empurra pela menor penetração
          const penLeft = Math.abs(pos[0] - b.min[0]);
          const penRight = Math.abs(b.max[0] - pos[0]);
          const penFront = Math.abs(pos[2] - b.min[2]);
          const penBack = Math.abs(b.max[2] - pos[2]);
          const minPen = Math.min(penLeft, penRight, penFront, penBack);
          if (minPen === penLeft) pos[0] = b.min[0] - radius;
          else if (minPen === penRight) pos[0] = b.max[0] + radius;
          else if (minPen === penFront) pos[2] = b.min[2] - radius;
          else pos[2] = b.max[2] + radius;
        }
      }
    }

    // Limite absoluto da arena
    const limit = ARENA_HALF - radius;
    pos[0] = Math.max(-limit, Math.min(limit, pos[0]));
    pos[2] = Math.max(-limit, Math.min(limit, pos[2]));
  }

  function hasLineOfSight(origin, target, obstacles) {
    const dx = target[0] - origin[0];
    const dy = target[1] - origin[1];
    const dz = target[2] - origin[2];
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.05) return true;
    const dir = [dx / dist, dy / dist, dz / dist];

    for (let i = 0; i < obstacles.length; i++) {
      const hit = rayIntersectsAABB(origin, dir, obstacles[i], dist);
      if (hit !== null && hit < dist - 0.1) {
        return false;
      }
    }
    return true;
  }

  // --- Aplicação do Jogo ---
  class MilitaryFPSGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.radarCanvas = document.getElementById('radar-canvas');
      this.radarCtx = this.radarCanvas.getContext('2d');

      this.renderer = new WebGLRenderer(this.canvas);
      this.sound = new SoundFX();
      this.obstacles = buildArenaObstacles();

      // Elementos de UI
      this.ui = {
        hud: document.getElementById('hud'),
        startScreen: document.getElementById('start-screen'),
        pauseScreen: document.getElementById('pause-screen'),
        gameoverScreen: document.getElementById('gameover-screen'),
        wave: document.getElementById('hud-wave'),
        enemies: document.getElementById('hud-enemies'),
        kills: document.getElementById('hud-kills'),
        score: document.getElementById('hud-score'),
        hpText: document.getElementById('hud-hp-text'),
        hpBar: document.getElementById('hud-hp-bar'),
        statusText: document.getElementById('hud-status-text'),
        ammo: document.getElementById('hud-ammo'),
        reserve: document.getElementById('hud-reserve'),
        reloadInd: document.getElementById('reload-indicator'),
        crosshair: document.getElementById('crosshair'),
        hitmarker: document.getElementById('hitmarker'),
        damageVignette: document.getElementById('damage-vignette'),
        healVignette: document.getElementById('heal-vignette'),
        muzzleFx: document.getElementById('muzzle-flash-fx'),
        killFeed: document.getElementById('kill-feed'),
        damagePopups: document.getElementById('damage-popups'),
        bannerAlert: document.getElementById('banner-alert'),
        audioStatus: document.getElementById('audio-status'),
        finalScore: document.getElementById('final-score'),
        finalWave: document.getElementById('final-wave'),
        finalKills: document.getElementById('final-kills'),
        finalAccuracy: document.getElementById('final-accuracy'),
      };

      this.state = 'MENU'; // MENU | PLAYING | PAUSED | DYING | GAMEOVER
      this.keys = {};
      this.mouseDown = false;
      this.isPointerLocked = false;
      this.lastDragMouse = null;

      this.resetMatchState();
      this.bindEvents();

      this.lastTime = performance.now();
      requestAnimationFrame((t) => this.loop(t));
    }

    resetMatchState() {
      this.player = {
        pos: [0, 0, 30], // Pés em y = 0
        velY: 0,
        grounded: true,
        yaw: 0, // Olhando para -Z (centro do complexo)
        pitch: 0,
        roll: 0,
        hp: 100,
        maxHp: 100,
        radius: 0.55,
        height: 1.75,
        eyeHeight: 1.62,
        bobTime: 0,
        bobAmount: 0,
        camShake: 0,
      };

      this.weapon = {
        magSize: 30,
        ammo: 30,
        reserve: 120,
        fireCooldown: 0,
        fireRate: 0.105,
        reloading: false,
        reloadTimer: 0,
        reloadDuration: 1.35,
        recoil: 0,
        recoilRoll: 0,
        boltSlide: 0,
        muzzleTimer: 0,
      };

      this.score = 0;
      this.kills = 0;
      this.shotsFired = 0;
      this.shotsHit = 0;
      this.wave = 1;
      this.waveDelay = 0;
      this.dyingTimer = 0;

      this.enemies = [];
      this.dyingEnemies = [];
      this.projectiles = []; // Tiros inimigos visíveis + traçantes
      this.tracers = [];     // Traçantes do jogador
      this.shells = [];      // Cápsulas ejetadas pela arma
      this.particles = [];
      this.pickups = [];

      this.hitmarkerTimer = 0;
      this.damageFlash = 0;
      this.healFlash = 0;
      this.bannerTimer = 0;

      this.ui.damageVignette.style.opacity = '0';
      this.ui.healVignette.style.opacity = '0';
      this.ui.killFeed.innerHTML = '';
      this.ui.damagePopups.innerHTML = '';
      this.spawnWave(1);
      this.updateHUD();
    }

    bindEvents() {
      window.addEventListener('resize', () => this.renderer.resize());

      window.addEventListener('keydown', (e) => {
        const code = e.code;
        this.keys[code] = true;

        if (this.state === 'PLAYING') {
          if (code === 'KeyR') this.startReload();
          if (code === 'KeyP') this.pauseGame();
          if (code === 'Space' && this.player.grounded) {
            this.player.velY = 6.2;
            this.player.grounded = false;
          }
        } else if (this.state === 'PAUSED' && code === 'KeyP') {
          this.resumeGame();
        }

        if (code === 'KeyM') {
          const on = this.sound.toggle();
          this.ui.audioStatus.textContent = on ? 'ON' : 'OFF';
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });

      document.addEventListener('pointerlockchange', () => {
        this.isPointerLocked = document.pointerLockElement === this.canvas;
        if (!this.isPointerLocked && this.state === 'PLAYING') {
          this.pauseGame();
        }
      });

      document.addEventListener('mousemove', (e) => {
        if (this.state !== 'PLAYING') return;

        if (this.isPointerLocked) {
          const sens = 0.0022;
          this.player.yaw += e.movementX * sens;
          this.player.pitch -= e.movementY * sens;
          this.player.pitch = Math.max(-1.38, Math.min(1.38, this.player.pitch));
        } else if (this.lastDragMouse) {
          // Alternativa se Pointer Lock estiver bloqueado pelo navegador
          const dx = e.clientX - this.lastDragMouse.x;
          const dy = e.clientY - this.lastDragMouse.y;
          this.lastDragMouse = { x: e.clientX, y: e.clientY };
          const sens = 0.004;
          this.player.yaw += dx * sens;
          this.player.pitch -= dy * sens;
          this.player.pitch = Math.max(-1.38, Math.min(1.38, this.player.pitch));
        }
      });

      this.canvas.addEventListener('mousedown', (e) => {
        if (this.state !== 'PLAYING') return;
        this.sound.init();
        if (!this.isPointerLocked) {
          this.requestLock();
          this.lastDragMouse = { x: e.clientX, y: e.clientY };
        }
        if (e.button === 0) {
          this.mouseDown = true;
          this.tryFirePlayer();
        }
      });

      window.addEventListener('mouseup', (e) => {
        if (e.button === 0) {
          this.mouseDown = false;
        }
        this.lastDragMouse = null;
      });

      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      // Botões das telas
      document.getElementById('btn-play').addEventListener('click', () => this.startGame());
      document.getElementById('btn-resume').addEventListener('click', () => this.resumeGame());
      document.getElementById('btn-restart-pause').addEventListener('click', () => {
        this.resetMatchState();
        this.resumeGame();
      });
      document.getElementById('btn-retry').addEventListener('click', () => {
        this.resetMatchState();
        this.startGame();
      });
    }

    requestLock() {
      if (this.canvas.requestPointerLock) {
        try {
          const p = this.canvas.requestPointerLock();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (_) {}
      }
    }

    startGame() {
      this.sound.init();
      this.ui.startScreen.classList.add('hidden');
      this.ui.gameoverScreen.classList.add('hidden');
      this.ui.pauseScreen.classList.add('hidden');
      this.ui.hud.classList.remove('hidden');
      this.state = 'PLAYING';
      this.requestLock();
      this.showBanner(`ONDA ${String(this.wave).padStart(2, '0')} INICIADA`);
    }

    pauseGame() {
      if (this.state !== 'PLAYING') return;
      this.state = 'PAUSED';
      this.mouseDown = false;
      this.keys = {};
      this.ui.pauseScreen.classList.remove('hidden');
    }

    resumeGame() {
      this.sound.init();
      this.ui.pauseScreen.classList.add('hidden');
      this.state = 'PLAYING';
      this.requestLock();
    }

    triggerDefeatSequence() {
      if (this.state === 'DYING' || this.state === 'GAMEOVER') return;
      this.state = 'DYING';
      this.dyingTimer = 1.05;
      this.mouseDown = false;
      this.keys = {};
      this.sound.playDefeat();
      this.ui.damageVignette.style.opacity = '1';
      this.showBanner('OPERADOR ABATIDO!');
    }

    gameOver() {
      this.state = 'GAMEOVER';
      this.mouseDown = false;
      if (document.pointerLockElement === this.canvas && document.exitPointerLock) {
        document.exitPointerLock();
      }
      this.ui.hud.classList.add('hidden');
      this.ui.gameoverScreen.classList.remove('hidden');

      const acc = this.shotsFired > 0 ? Math.round((this.shotsHit / this.shotsFired) * 100) : 0;
      this.ui.finalScore.textContent = this.score;
      this.ui.finalWave.textContent = this.wave;
      this.ui.finalKills.textContent = this.kills;
      this.ui.finalAccuracy.textContent = `${acc}%`;
    }

    showBanner(text) {
      this.ui.bannerAlert.textContent = text;
      this.ui.bannerAlert.classList.remove('hidden');
      this.bannerTimer = 2.6;
    }

    pushKillFeed(text, isCrit) {
      const div = document.createElement('div');
      div.className = `kill-item${isCrit ? ' crit' : ''}`;
      div.textContent = text;
      this.ui.killFeed.prepend(div);
      while (this.ui.killFeed.children.length > 4) {
        this.ui.killFeed.lastElementChild.remove();
      }
      setTimeout(() => {
        if (div.parentNode) div.remove();
      }, 3200);
    }

    // --- Ondas e Inimigos ---
    spawnWave(waveNum) {
      const count = 4 + waveNum * 2;
      const spawnPoints = [
        [-32, -32], [32, -32], [0, -34],
        [-34, -8], [34, -8], [-32, 16],
        [32, 16], [-20, -34], [20, -34],
        [0, 35], [-28, 30], [28, 30],
      ];

      for (let i = 0; i < count; i++) {
        // Escolhe ponto distante do jogador
        let chosen = spawnPoints[i % spawnPoints.length];
        for (let attempt = 0; attempt < 6; attempt++) {
          const cand = spawnPoints[(i * 3 + attempt + Math.floor(Math.random() * 5)) % spawnPoints.length];
          const d = Math.hypot(cand[0] - this.player.pos[0], cand[1] - this.player.pos[2]);
          if (d > 18) {
            chosen = cand;
            break;
          }
        }

        const roll = Math.random();
        let type = 'SOLDIER';
        if (waveNum >= 3 && roll > 0.78) type = 'HEAVY';
        else if (waveNum >= 2 && roll > 0.52) type = 'SCOUT';

        const stats = {
          SOLDIER: { hp: 60 + waveNum * 6, speed: 3.8, points: 100, fireRate: 1.5, damage: 9, scale: 1.0, visor: [1.0, 0.25, 0.2], outfit: [0.68, 0.75, 0.62] },
          SCOUT:   { hp: 45 + waveNum * 4, speed: 5.2, points: 130, fireRate: 1.15, damage: 7, scale: 0.94, visor: [1.0, 0.72, 0.12], outfit: [0.85, 0.76, 0.56] },
          HEAVY:   { hp: 120 + waveNum * 12, speed: 2.8, points: 200, fireRate: 1.8, damage: 14, scale: 1.15, visor: [1.0, 0.12, 0.12], outfit: [0.35, 0.38, 0.40] },
        }[type];

        const jitterX = (Math.random() - 0.5) * 3.5;
        const jitterZ = (Math.random() - 0.5) * 3.5;
        const pos = [chosen[0] + jitterX, 0, chosen[1] + jitterZ];
        resolveHorizontalCollisions(pos, 0.6, 1.9, this.obstacles);

        this.enemies.push({
          type,
          pos,
          yaw: Math.random() * Math.PI * 2,
          hp: stats.hp,
          maxHp: stats.hp,
          speed: stats.speed,
          points: stats.points,
          fireRate: stats.fireRate,
          damage: stats.damage,
          scale: stats.scale,
          visorColor: stats.visor,
          outfitColor: stats.outfit,
          fireCooldown: 0.8 + Math.random() * 1.4,
          meleeCooldown: 0,
          strafeDir: Math.random() < 0.5 ? -1 : 1,
          strafeTimer: 1.5 + Math.random() * 2,
          walkPhase: Math.random() * 6,
          hitFlash: 0,
          hitStagger: 0,
          muzzleFlash: 0,
          stuckTimer: 0,
          lastPos: [pos[0], pos[2]],
        });
      }
    }

    startReload() {
      const w = this.weapon;
      if (w.reloading || w.ammo >= w.magSize || w.reserve <= 0) return;
      w.reloading = true;
      w.reloadTimer = w.reloadDuration;
      this.sound.playReload();
      this.updateHUD();
    }

    tryFirePlayer() {
      const w = this.weapon;
      if (this.state !== 'PLAYING' || w.reloading || w.fireCooldown > 0) return;

      if (w.ammo <= 0) {
        this.startReload();
        return;
      }

      w.ammo--;
      w.fireCooldown = w.fireRate;
      w.recoil = Math.min(1.0, w.recoil + 0.55);
      w.recoilRoll = (Math.random() - 0.5) * 0.14;
      w.boltSlide = 1.0;
      w.muzzleTimer = 0.065;
      this.shotsFired++;

      this.sound.playRifleShot();
      this.ui.muzzleFx.style.opacity = '1';
      setTimeout(() => { this.ui.muzzleFx.style.opacity = '0'; }, 50);

      // Recuo sutil na mira
      this.player.pitch = Math.min(1.38, this.player.pitch + 0.014);
      this.player.yaw += (Math.random() - 0.5) * 0.008;

      const eye = this.getEyePos();
      const dir = this.getForwardDir();
      const right = [Math.cos(this.player.yaw), 0, Math.sin(this.player.yaw)];

      // Ejeção de cápsula 3D para a direita da arma
      this.shells.push({
        pos: [
          eye[0] + dir[0] * 0.42 + right[0] * 0.28,
          eye[1] + dir[1] * 0.42 - 0.18,
          eye[2] + dir[2] * 0.42 + right[2] * 0.28,
        ],
        vel: [
          right[0] * (2.6 + Math.random() * 1.1) + (Math.random() - 0.5) * 0.6,
          1.9 + Math.random() * 0.8,
          right[2] * (2.6 + Math.random() * 1.1) + (Math.random() - 0.5) * 0.6,
        ],
        rot: Math.random() * 6,
        life: 0.75,
      });

      // 1. Checa distância até o obstáculo mais próximo
      let maxDist = 140;
      let hitWallPos = null;
      for (let i = 0; i < this.obstacles.length; i++) {
        const t = rayIntersectsAABB(eye, dir, this.obstacles[i], maxDist);
        if (t !== null && t < maxDist) {
          maxDist = t;
          hitWallPos = [eye[0] + dir[0] * t, eye[1] + dir[1] * t, eye[2] + dir[2] * t];
        }
      }

      // Também verifica chão se estiver mirando para baixo
      if (dir[1] < -0.001) {
        const tGround = -eye[1] / dir[1];
        if (tGround > 0 && tGround < maxDist) {
          maxDist = tGround;
          hitWallPos = [eye[0] + dir[0] * tGround, 0.02, eye[2] + dir[2] * tGround];
        }
      }

      // 2. Checa inimigos antes da parede
      let bestEnemy = null;
      let bestDist = maxDist;
      let isHeadshot = false;
      let hitPos = hitWallPos;

      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        const s = e.scale;

        const headBox = {
          min: [e.pos[0] - 0.28 * s, 1.44 * s, e.pos[2] - 0.28 * s],
          max: [e.pos[0] + 0.28 * s, 1.98 * s, e.pos[2] + 0.28 * s],
        };
        const bodyBox = {
          min: [e.pos[0] - 0.44 * s, 0.05, e.pos[2] - 0.44 * s],
          max: [e.pos[0] + 0.44 * s, 1.44 * s, e.pos[2] + 0.44 * s],
        };

        const tHead = rayIntersectsAABB(eye, dir, headBox, bestDist);
        if (tHead !== null && tHead < bestDist) {
          bestDist = tHead;
          bestEnemy = e;
          isHeadshot = true;
          hitPos = [eye[0] + dir[0] * tHead, eye[1] + dir[1] * tHead, eye[2] + dir[2] * tHead];
          continue;
        }

        const tBody = rayIntersectsAABB(eye, dir, bodyBox, bestDist);
        if (tBody !== null && tBody < bestDist) {
          bestDist = tBody;
          bestEnemy = e;
          isHeadshot = false;
          hitPos = [eye[0] + dir[0] * tBody, eye[1] + dir[1] * tBody, eye[2] + dir[2] * tBody];
        }
      }

      // Traçante visual saindo da arma
      const muzzleStart = [
        eye[0] + dir[0] * 0.7 + right[0] * 0.24,
        eye[1] + dir[1] * 0.7 - 0.16,
        eye[2] + dir[2] * 0.7 + right[2] * 0.24,
      ];
      const tracerEnd = hitPos || [eye[0] + dir[0] * 90, eye[1] + dir[1] * 90, eye[2] + dir[2] * 90];
      this.tracers.push({ start: muzzleStart, end: tracerEnd, life: 0.065, maxLife: 0.065, color: [1.0, 0.88, 0.45] });

      if (bestEnemy) {
        this.shotsHit++;
        const dmg = isHeadshot ? 60 : 28;
        bestEnemy.hp -= dmg;
        bestEnemy.hitFlash = 0.14;
        bestEnemy.hitStagger = 0.28;

        this.triggerHitmarker(isHeadshot);
        this.sound.playHitmarker(isHeadshot);
        this.spawnDamagePopup(hitPos, isHeadshot ? `CRÍTICO -${dmg}!` : `-${dmg}`, isHeadshot);
        this.spawnParticles(hitPos, isHeadshot ? [1.0, 0.2, 0.15] : [1.0, 0.55, 0.2], isHeadshot ? 14 : 9);
        this.spawnParticles(hitPos, [1.0, 0.92, 0.5], 4);

        if (bestEnemy.hp <= 0) {
          const pts = bestEnemy.points + (isHeadshot ? 50 : 0);
          this.score += pts;
          this.kills++;
          this.sound.playEnemyEliminated();
          this.bumpKillsCounter();
          this.pushKillFeed(
            isHeadshot ? `HEADSHOT // +${pts} PTS` : `INIMIGO DERROTADO // +${pts} PTS`,
            isHeadshot
          );
          this.spawnParticles([bestEnemy.pos[0], 1.15, bestEnemy.pos[2]], [0.95, 0.3, 0.15], 16, 'spark');
          this.spawnParticles([bestEnemy.pos[0], 1.15, bestEnemy.pos[2]], [0.45, 0.44, 0.42], 6, 'smoke');
          this.maybeDropPickup(bestEnemy.pos);
          const idx = this.enemies.indexOf(bestEnemy);
          if (idx !== -1) {
            this.enemies.splice(idx, 1);
            this.dyingEnemies.push({
              pos: [...bestEnemy.pos],
              yaw: bestEnemy.yaw,
              scale: bestEnemy.scale,
              outfitColor: bestEnemy.outfitColor,
              visorColor: bestEnemy.visorColor,
              timer: 0,
              duration: 0.45,
            });
          }
        }
      } else if (hitWallPos) {
        this.spawnParticles(hitWallPos, [0.98, 0.85, 0.45], 6, 'spark');
        this.spawnParticles(hitWallPos, [0.68, 0.68, 0.65], 3, 'smoke');
      }

      if (w.ammo === 0 && w.reserve > 0) {
        this.startReload();
      }
      this.updateHUD();
    }

    bumpKillsCounter() {
      const el = this.ui.kills;
      el.classList.remove('stat-bump');
      void el.offsetWidth;
      el.classList.add('stat-bump');
    }

    spawnDamagePopup(worldPos, text, isCrit) {
      if (!worldPos) return;
      const screen = this.renderer.projectToScreen(worldPos);
      if (!screen) return;
      const el = document.createElement('div');
      el.className = `dmg-popup${isCrit ? ' crit' : ''}`;
      el.textContent = text;
      el.style.left = `${screen.x + (Math.random() - 0.5) * 18}px`;
      el.style.top = `${screen.y - 10}px`;
      this.ui.damagePopups.appendChild(el);
      setTimeout(() => {
        if (el.parentNode) el.remove();
      }, 650);
    }

    maybeDropPickup(pos) {
      const r = Math.random();
      if (r < 0.28) {
        this.pickups.push({
          type: 'MEDKIT',
          pos: [pos[0], 0.45, pos[2]],
          rot: 0,
        });
      } else if (r < 0.55) {
        this.pickups.push({
          type: 'AMMO',
          pos: [pos[0], 0.45, pos[2]],
          rot: 0,
        });
      }
    }

    triggerHitmarker(isCrit) {
      this.hitmarkerTimer = 0.14;
      this.ui.hitmarker.classList.add('active');
      this.ui.hitmarker.classList.toggle('crit', isCrit);
    }

    spawnParticles(pos, color, count, kind = 'spark') {
      for (let i = 0; i < count; i++) {
        if (kind === 'smoke') {
          this.particles.push({
            pos: [pos[0] + (Math.random() - 0.5) * 0.25, pos[1] + (Math.random() - 0.5) * 0.2, pos[2] + (Math.random() - 0.5) * 0.25],
            vel: [(Math.random() - 0.5) * 1.4, 0.9 + Math.random() * 1.4, (Math.random() - 0.5) * 1.4],
            color,
            life: 0.45 + Math.random() * 0.35,
            maxLife: 0.8,
            size: 0.16 + Math.random() * 0.14,
            kind: 'smoke',
          });
        } else {
          this.particles.push({
            pos: [pos[0], pos[1], pos[2]],
            vel: [
              (Math.random() - 0.5) * 7.2,
              1.6 + Math.random() * 4.8,
              (Math.random() - 0.5) * 7.2,
            ],
            color,
            life: 0.28 + Math.random() * 0.24,
            maxLife: 0.52,
            size: 0.065 + Math.random() * 0.08,
            kind: 'spark',
          });
        }
      }
    }

    getEyePos() {
      const bobY = Math.sin(this.player.bobTime) * 0.045 * this.player.bobAmount;
      const shakeX = this.player.camShake > 0 ? (Math.random() - 0.5) * this.player.camShake * 0.08 : 0;
      const shakeY = this.player.camShake > 0 ? (Math.random() - 0.5) * this.player.camShake * 0.08 : 0;
      return [
        this.player.pos[0] + shakeX,
        this.player.pos[1] + this.player.eyeHeight + bobY + shakeY,
        this.player.pos[2],
      ];
    }

    getForwardDir() {
      const cp = Math.cos(this.player.pitch);
      return [
        Math.sin(this.player.yaw) * cp,
        Math.sin(this.player.pitch),
        -Math.cos(this.player.yaw) * cp,
      ];
    }

    // --- Atualização por Frame ---
    update(dt) {
      // Animação de derrota quando vida chega a zero
      if (this.state === 'DYING') {
        this.dyingTimer -= dt;
        this.player.eyeHeight = Math.max(0.32, this.player.eyeHeight - dt * 1.45);
        this.player.roll = Math.min(0.48, this.player.roll + dt * 0.65);
        this.player.pitch = Math.max(-0.5, this.player.pitch - dt * 0.45);
        this.updateDyingEnemies(dt);
        if (this.dyingTimer <= 0) {
          this.gameOver();
        }
        return;
      }

      if (this.state !== 'PLAYING') return;

      // 1. Movimento do jogador (WASD + Corrida + Pulo)
      const hFwdX = Math.sin(this.player.yaw);
      const hFwdZ = -Math.cos(this.player.yaw);
      const hRightX = Math.cos(this.player.yaw);
      const hRightZ = Math.sin(this.player.yaw);

      let moveX = 0;
      let moveZ = 0;
      if (this.keys['KeyW'] || this.keys['ArrowUp'])    { moveX += hFwdX; moveZ += hFwdZ; }
      if (this.keys['KeyS'] || this.keys['ArrowDown'])  { moveX -= hFwdX; moveZ -= hFwdZ; }
      if (this.keys['KeyD'] || this.keys['ArrowRight']) { moveX += hRightX; moveZ += hRightZ; }
      if (this.keys['KeyA'] || this.keys['ArrowLeft'])  { moveX -= hRightX; moveZ -= hRightZ; }

      const moveLen = Math.hypot(moveX, moveZ);
      const isMoving = moveLen > 0.01;
      const isSprinting = isMoving && (this.keys['ShiftLeft'] || this.keys['ShiftRight']);
      const speed = isSprinting ? 10.6 : 7.0;

      if (isMoving) {
        this.player.pos[0] += (moveX / moveLen) * speed * dt;
        this.player.pos[2] += (moveZ / moveLen) * speed * dt;
        this.player.bobTime += dt * (isSprinting ? 13 : 9.5);
        this.player.bobAmount = Math.min(1, this.player.bobAmount + dt * 8);
      } else {
        this.player.bobAmount = Math.max(0, this.player.bobAmount - dt * 8);
      }

      // Gravidade e salto
      if (!this.player.grounded) {
        this.player.velY -= 17.5 * dt;
        this.player.pos[1] += this.player.velY * dt;
        if (this.player.pos[1] <= 0) {
          this.player.pos[1] = 0;
          this.player.velY = 0;
          this.player.grounded = true;
        }
      }

      resolveHorizontalCollisions(this.player.pos, this.player.radius, this.player.height, this.obstacles);

      if (this.player.camShake > 0) {
        this.player.camShake = Math.max(0, this.player.camShake - dt * 5);
      }

      // Espalhamento visual da mira
      const spread = 8 + (isMoving ? (isSprinting ? 9 : 5) : 0) + this.weapon.recoil * 10;
      this.ui.crosshair.style.setProperty('--spread', `${spread.toFixed(1)}px`);

      // 2. Arma e disparo contínuo
      const w = this.weapon;
      if (w.fireCooldown > 0) w.fireCooldown -= dt;
      if (w.muzzleTimer > 0) w.muzzleTimer -= dt;
      w.recoil = Math.max(0, w.recoil - dt * 5.2);
      w.recoilRoll *= Math.max(0, 1 - dt * 14);
      w.boltSlide = Math.max(0, w.boltSlide - dt * 11);

      if (w.reloading) {
        w.reloadTimer -= dt;
        if (w.reloadTimer <= 0) {
          const needed = w.magSize - w.ammo;
          const transfer = Math.min(needed, w.reserve);
          w.ammo += transfer;
          w.reserve -= transfer;
          w.reloading = false;
          this.updateHUD();
        }
      } else if (this.mouseDown && w.fireCooldown <= 0) {
        this.tryFirePlayer();
      }

      // 3. Timers de feedback de tela
      if (this.hitmarkerTimer > 0) {
        this.hitmarkerTimer -= dt;
        if (this.hitmarkerTimer <= 0) {
          this.ui.hitmarker.classList.remove('active');
        }
      }
      if (this.damageFlash > 0) {
        this.damageFlash = Math.max(0, this.damageFlash - dt * 2.5);
        this.ui.damageVignette.style.opacity = this.damageFlash.toFixed(2);
      }
      if (this.healFlash > 0) {
        this.healFlash = Math.max(0, this.healFlash - dt * 2.5);
        this.ui.healVignette.style.opacity = this.healFlash.toFixed(2);
      }
      if (this.bannerTimer > 0) {
        this.bannerTimer -= dt;
        if (this.bannerTimer <= 0) {
          this.ui.bannerAlert.classList.add('hidden');
        }
      }

      // 4. Atualização dos inimigos e animações de queda
      this.updateEnemies(dt);
      this.updateDyingEnemies(dt);

      // 5. Projéteis inimigos
      this.updateProjectiles(dt);

      // 6. Traçantes, cápsulas e partículas
      for (let i = this.tracers.length - 1; i >= 0; i--) {
        this.tracers[i].life -= dt;
        if (this.tracers[i].life <= 0) this.tracers.splice(i, 1);
      }
      for (let i = this.shells.length - 1; i >= 0; i--) {
        const sh = this.shells[i];
        sh.life -= dt;
        sh.vel[1] -= 14 * dt;
        sh.pos[0] += sh.vel[0] * dt;
        sh.pos[1] += sh.vel[1] * dt;
        sh.pos[2] += sh.vel[2] * dt;
        sh.rot += dt * 16;
        if (sh.pos[1] < 0.03) {
          sh.pos[1] = 0.03;
          sh.vel[1] *= -0.35;
          sh.vel[0] *= 0.6;
          sh.vel[2] *= 0.6;
        }
        if (sh.life <= 0) this.shells.splice(i, 1);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.kind === 'smoke') {
          p.vel[1] += 0.4 * dt;
          p.size += dt * 0.38;
        } else {
          p.vel[1] -= 13 * dt;
        }
        p.pos[0] += p.vel[0] * dt;
        p.pos[1] = Math.max(0.03, p.pos[1] + p.vel[1] * dt);
        p.pos[2] += p.vel[2] * dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      // 7. Coleta de suprimentos
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const pk = this.pickups[i];
        pk.rot += dt * 2.4;
        const d = Math.hypot(pk.pos[0] - this.player.pos[0], pk.pos[2] - this.player.pos[2]);
        if (d < 1.35) {
          if (pk.type === 'MEDKIT' && this.player.hp < this.player.maxHp) {
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
            this.healFlash = 0.85;
            this.sound.playPickup();
            this.pushKillFeed('KIT MÉDICO +25 VIDA', false);
            this.pickups.splice(i, 1);
            this.updateHUD();
          } else if (pk.type === 'AMMO') {
            this.weapon.reserve += 30;
            this.sound.playPickup();
            this.pushKillFeed('MUNIÇÃO +30', false);
            this.pickups.splice(i, 1);
            this.updateHUD();
          }
        }
      }

      // 8. Progressão de Ondas
      if (this.enemies.length === 0) {
        if (this.waveDelay <= 0) {
          this.waveDelay = 2.6;
          this.showBanner(`ONDA ${String(this.wave).padStart(2, '0')} CONCLUÍDA!`);
          this.score += 250 * this.wave;
          this.updateHUD();
        } else {
          this.waveDelay -= dt;
          if (this.waveDelay <= 0) {
            this.wave++;
            this.spawnWave(this.wave);
            this.showBanner(`ONDA ${String(this.wave).padStart(2, '0')} INICIADA`);
            this.updateHUD();
          }
        }
      }
    }

    updateDyingEnemies(dt) {
      for (let i = this.dyingEnemies.length - 1; i >= 0; i--) {
        const de = this.dyingEnemies[i];
        de.timer += dt;
        if (de.timer >= de.duration) {
          this.dyingEnemies.splice(i, 1);
        }
      }
    }

    updateEnemies(dt) {
      const playerEye = this.getEyePos();

      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.hitFlash > 0) e.hitFlash -= dt;
        if (e.hitStagger > 0) e.hitStagger = Math.max(0, e.hitStagger - dt);
        if (e.muzzleFlash > 0) e.muzzleFlash -= dt;
        if (e.meleeCooldown > 0) e.meleeCooldown -= dt;

        const dx = this.player.pos[0] - e.pos[0];
        const dz = this.player.pos[2] - e.pos[2];
        const dist = Math.hypot(dx, dz) || 0.001;
        const targetYaw = Math.atan2(dx, dz);

        // Rotação suave em direção ao jogador
        let diff = targetYaw - e.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        e.yaw += diff * Math.min(1, dt * 9);

        const enemyEye = [e.pos[0], 1.5 * e.scale, e.pos[2]];
        const canSee = dist < 38 && hasLineOfSight(enemyEye, playerEye, this.obstacles);

        e.strafeTimer -= dt;
        if (e.strafeTimer <= 0) {
          e.strafeDir = -e.strafeDir;
          e.strafeTimer = 1.2 + Math.random() * 1.8;
        }

        const dirX = dx / dist;
        const dirZ = dz / dist;
        const perpX = -dirZ * e.strafeDir;
        const perpZ = dirX * e.strafeDir;

        // Perseguição ativa: avança até o jogador e contorna obstáculos se travar
        let moveX = 0;
        let moveZ = 0;
        let speedMult = 1.0;

        if (!canSee) {
          // Perseguição agressiva + desvio lateral se estiver preso em cobertura
          speedMult = 1.15;
          const movedDist = Math.hypot(e.pos[0] - e.lastPos[0], e.pos[2] - e.lastPos[1]);
          if (movedDist < e.speed * dt * 0.25) {
            e.stuckTimer += dt;
            if (e.stuckTimer > 0.45) {
              e.strafeDir = -e.strafeDir;
              e.stuckTimer = 0;
            }
          } else {
            e.stuckTimer = Math.max(0, e.stuckTimer - dt);
          }
          moveX = dirX * 0.65 + perpX * (e.stuckTimer > 0.15 ? 1.15 : 0.45);
          moveZ = dirZ * 0.65 + perpZ * (e.stuckTimer > 0.15 ? 1.15 : 0.45);
        } else if (dist > 11) {
          // Avança perseguindo com zigue-zague tático
          moveX = dirX + perpX * 0.35;
          moveZ = dirZ + perpZ * 0.35;
        } else if (dist > 2.4) {
          // Continua pressionando de perto enquanto atira
          moveX = dirX * 0.48 + perpX * 0.78;
          moveZ = dirZ * 0.48 + perpZ * 0.78;
        } else {
          // Distância corpo a corpo
          moveX = perpX * 0.4;
          moveZ = perpZ * 0.4;
        }

        e.lastPos[0] = e.pos[0];
        e.lastPos[1] = e.pos[2];

        const staggerMult = e.hitStagger > 0 ? 0.35 : 1.0;
        const mLen = Math.hypot(moveX, moveZ);
        if (mLen > 0.01) {
          e.pos[0] += (moveX / mLen) * e.speed * speedMult * staggerMult * dt;
          e.pos[2] += (moveZ / mLen) * e.speed * speedMult * staggerMult * dt;
          e.walkPhase += dt * e.speed * speedMult * 2.3;
        }

        // Separação simples entre inimigos
        for (let j = i + 1; j < this.enemies.length; j++) {
          const other = this.enemies[j];
          const sdx = e.pos[0] - other.pos[0];
          const sdz = e.pos[2] - other.pos[2];
          const sd = Math.hypot(sdx, sdz);
          if (sd > 0.001 && sd < 1.35) {
            const push = (1.35 - sd) * 0.5;
            e.pos[0] += (sdx / sd) * push;
            e.pos[2] += (sdz / sd) * push;
            other.pos[0] -= (sdx / sd) * push;
            other.pos[2] -= (sdz / sd) * push;
          }
        }

        resolveHorizontalCollisions(e.pos, 0.55 * e.scale, 1.9 * e.scale, this.obstacles);

        // Ataque corpo a corpo se alcançar o jogador
        if (dist <= 2.15 && e.meleeCooldown <= 0) {
          e.meleeCooldown = 1.05;
          this.sound.playMeleeHit();
          this.applyPlayerDamage(e.damage + 4);
        }

        // Disparo do inimigo
        e.fireCooldown -= dt;
        if (canSee && e.fireCooldown <= 0 && dist > 2.15) {
          e.fireCooldown = e.fireRate * (0.8 + Math.random() * 0.45);
          e.muzzleFlash = 0.095;
          this.sound.playEnemyShot(dist);

          const muzzle = [
            e.pos[0] + Math.sin(e.yaw) * 0.75 * e.scale,
            1.22 * e.scale,
            e.pos[2] + Math.cos(e.yaw) * 0.75 * e.scale,
          ];
          const tx = playerEye[0] + (Math.random() - 0.5) * 1.05;
          const ty = (this.player.pos[1] + 1.25) + (Math.random() - 0.5) * 0.5;
          const tz = playerEye[2] + (Math.random() - 0.5) * 1.05;
          const pdx = tx - muzzle[0];
          const pdy = ty - muzzle[1];
          const pdz = tz - muzzle[2];
          const pLen = Math.hypot(pdx, pdy, pdz) || 1;
          const pSpeed = 42;

          this.projectiles.push({
            pos: muzzle,
            vel: [(pdx / pLen) * pSpeed, (pdy / pLen) * pSpeed, (pdz / pLen) * pSpeed],
            damage: e.damage,
            life: 1.8,
          });
        }
      }
    }

    updateProjectiles(dt) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.life -= dt;
        if (pr.life <= 0) {
          this.projectiles.splice(i, 1);
          continue;
        }

        const stepDist = Math.hypot(pr.vel[0] * dt, pr.vel[1] * dt, pr.vel[2] * dt);
        const dir = [
          (pr.vel[0] * dt) / (stepDist || 1),
          (pr.vel[1] * dt) / (stepDist || 1),
          (pr.vel[2] * dt) / (stepDist || 1),
        ];

        // Colisão com obstáculos
        let hitWall = false;
        for (let o = 0; o < this.obstacles.length; o++) {
          if (rayIntersectsAABB(pr.pos, dir, this.obstacles[o], stepDist) !== null) {
            hitWall = true;
            break;
          }
        }
        if (hitWall || pr.pos[1] <= 0.02) {
          this.spawnParticles(pr.pos, [1.0, 0.7, 0.3], 3);
          this.projectiles.splice(i, 1);
          continue;
        }

        pr.pos[0] += pr.vel[0] * dt;
        pr.pos[1] += pr.vel[1] * dt;
        pr.pos[2] += pr.vel[2] * dt;

        // Colisão com jogador
        const distPlayerXZ = Math.hypot(pr.pos[0] - this.player.pos[0], pr.pos[2] - this.player.pos[2]);
        if (
          distPlayerXZ < this.player.radius + 0.15 &&
          pr.pos[1] >= this.player.pos[1] &&
          pr.pos[1] <= this.player.pos[1] + this.player.height
        ) {
          this.projectiles.splice(i, 1);
          this.applyPlayerDamage(pr.damage);
        }
      }
    }

    applyPlayerDamage(amount) {
      if (this.state !== 'PLAYING') return;
      this.player.hp = Math.max(0, this.player.hp - amount);
      this.damageFlash = 0.95;
      this.player.camShake = 0.65;
      this.sound.playDamage();
      this.updateHUD();

      if (this.player.hp <= 0) {
        this.triggerDefeatSequence();
      }
    }

    updateHUD() {
      this.ui.wave.textContent = String(this.wave).padStart(2, '0');
      this.ui.enemies.textContent = String(this.enemies.length).padStart(2, '0');
      this.ui.kills.textContent = String(this.kills).padStart(2, '0');
      this.ui.score.textContent = String(this.score).padStart(5, '0');

      const hp = Math.ceil(this.player.hp);
      this.ui.hpText.textContent = hp;
      this.ui.hpBar.style.width = `${hp}%`;
      this.ui.hpBar.classList.toggle('low', hp <= 30);
      this.ui.hpBar.classList.toggle('mid', hp > 30 && hp <= 60);

      if (hp <= 30) {
        this.ui.statusText.textContent = 'CRÍTICO';
        this.ui.statusText.className = 'accent-red';
      } else if (hp <= 60) {
        this.ui.statusText.textContent = 'DANIFICADO';
        this.ui.statusText.className = 'accent-amber';
      } else {
        this.ui.statusText.textContent = 'OPERACIONAL';
        this.ui.statusText.className = 'accent-green';
      }

      this.ui.ammo.textContent = String(this.weapon.ammo).padStart(2, '0');
      this.ui.ammo.classList.toggle('low', this.weapon.ammo <= 7);
      this.ui.reserve.textContent = this.weapon.reserve;
      this.ui.reloadInd.classList.toggle('hidden', !this.weapon.reloading);
    }

    // --- Renderização 3D ---
    render() {
      const r = this.renderer;
      const eye = this.getEyePos();
      const fwd = this.getForwardDir();
      const target = [eye[0] + fwd[0], eye[1] + fwd[1], eye[2] + fwd[2]];
      const roll = this.player.roll;
      const up = roll !== 0
        ? [Math.sin(roll) * Math.cos(this.player.yaw), Math.cos(roll), Math.sin(roll) * Math.sin(this.player.yaw)]
        : [0, 1, 0];

      r.beginFrame(eye, target, up);

      // 1. Chão da base militar + Heliponto central + faixas táticas
      const groundModel = Mat4.trs(0, 0, 0, 0, 0, 0, 96, 1, 96);
      r.drawPlane(groundModel, 'ground', [0.95, 0.95, 0.90], [28, 28], 1.0, false);

      // Plataforma do heliponto central + marcação "H"
      r.drawBox(Mat4.trs(0, 0.02, 0, 0, 0, 0, 11.4, 0.04, 11.4), 'concrete', [0.64, 0.68, 0.62], [3, 3], 1.0, false);
      r.drawPlane(Mat4.trs(-1.8, 0.045, 0, 0, 0, 0, 0.65, 1, 4.8), 'white', [0.88, 0.72, 0.22], [1, 1], 0.88, false);
      r.drawPlane(Mat4.trs( 1.8, 0.045, 0, 0, 0, 0, 0.65, 1, 4.8), 'white', [0.88, 0.72, 0.22], [1, 1], 0.88, false);
      r.drawPlane(Mat4.trs(0, 0.045, 0, 0, 0, 0, 3.6, 1, 0.65), 'white', [0.88, 0.72, 0.22], [1, 1], 0.88, false);

      // 2. Sombras direcionais projetadas no chão (construções, caixas, barris e soldados)
      r.beginShadowPass();
      for (let i = 0; i < this.obstacles.length; i++) {
        const b = this.obstacles[i];
        if (!b.shadow) continue;
        const m = Mat4.trs(b.x, b.y, b.z, 0, 0, 0, b.w, b.h, b.d);
        if (b.shape === 'cylinder') r.drawShadowCylinder(m);
        else r.drawShadowBox(m);
      }
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        const s = e.scale;
        r.drawShadowBox(Mat4.trs(e.pos[0], 0.92 * s, e.pos[2], 0, e.yaw, 0, 0.68 * s, 1.82 * s, 0.42 * s));
      }
      r.endShadowPass();

      // 3. Construções, muros, caixas e barris
      for (let i = 0; i < this.obstacles.length; i++) {
        const b = this.obstacles[i];
        const m = Mat4.trs(b.x, b.y, b.z, 0, 0, 0, b.w, b.h, b.d);
        if (b.shape === 'cylinder') {
          r.drawCylinder(m, b.tex, b.color, b.uvScale, 1.0, false);
        } else {
          r.drawBox(m, b.tex, b.color, b.uvScale, 1.0, false);
        }
      }

      // 4. Pickups (Kit Médico e Munição)
      for (let i = 0; i < this.pickups.length; i++) {
        const pk = this.pickups[i];
        const hover = Math.sin(pk.rot * 2) * 0.08;
        if (pk.type === 'MEDKIT') {
          r.drawBox(Mat4.trs(pk.pos[0], pk.pos[1] + hover, pk.pos[2], 0, pk.rot, 0, 0.55, 0.42, 0.55), 'white', [0.95, 0.95, 0.95], [1, 1], 1, false);
          r.drawBox(Mat4.trs(pk.pos[0], pk.pos[1] + hover + 0.22, pk.pos[2], 0, pk.rot, 0, 0.34, 0.05, 0.12), 'white', [0.16, 0.88, 0.36], [1, 1], 1, true);
          r.drawBox(Mat4.trs(pk.pos[0], pk.pos[1] + hover + 0.22, pk.pos[2], 0, pk.rot, 0, 0.12, 0.05, 0.34), 'white', [0.16, 0.88, 0.36], [1, 1], 1, true);
        } else {
          r.drawBox(Mat4.trs(pk.pos[0], pk.pos[1] + hover, pk.pos[2], 0, pk.rot, 0, 0.55, 0.36, 0.36), 'crate', [0.95, 0.82, 0.28], [1, 1], 1, false);
        }
      }

      // 5. Soldados Inimigos Articulados (ativos e abatidos caindo)
      for (let i = 0; i < this.enemies.length; i++) {
        this.drawEnemy(this.enemies[i]);
      }
      for (let i = 0; i < this.dyingEnemies.length; i++) {
        this.drawDyingEnemy(this.dyingEnemies[i]);
      }

      // 6. Projéteis inimigos
      for (let i = 0; i < this.projectiles.length; i++) {
        const pr = this.projectiles[i];
        const yaw = Math.atan2(pr.vel[0], pr.vel[2]);
        const m = Mat4.trs(pr.pos[0], pr.pos[1], pr.pos[2], 0, yaw, 0, 0.08, 0.08, 0.58);
        r.drawBox(m, 'white', [1.0, 0.35, 0.15], [1, 1], 1.0, true);
      }

      // 7. Traçantes e cápsulas ejetadas
      for (let i = 0; i < this.tracers.length; i++) {
        const tr = this.tracers[i];
        const dx = tr.end[0] - tr.start[0];
        const dy = tr.end[1] - tr.start[1];
        const dz = tr.end[2] - tr.start[2];
        const dist = Math.hypot(dx, dy, dz) || 0.1;
        const mid = [
          (tr.start[0] + tr.end[0]) * 0.5,
          (tr.start[1] + tr.end[1]) * 0.5,
          (tr.start[2] + tr.end[2]) * 0.5,
        ];
        const yaw = Math.atan2(dx, dz);
        const pitch = -Math.asin(Math.max(-1, Math.min(1, dy / dist)));
        const alpha = tr.life / tr.maxLife;
        const m = Mat4.trs(mid[0], mid[1], mid[2], pitch, yaw, 0, 0.035, 0.035, dist);
        r.drawBox(m, 'white', tr.color, [1, 1], alpha * 0.85, true);
      }
      for (let i = 0; i < this.shells.length; i++) {
        const sh = this.shells[i];
        const m = Mat4.trs(sh.pos[0], sh.pos[1], sh.pos[2], sh.rot, sh.rot * 0.7, 0, 0.022, 0.065, 0.022);
        r.drawCylinder(m, 'white', [0.96, 0.78, 0.25], [1, 1], Math.min(1, sh.life * 2.5), false);
      }

      // 8. Partículas de impacto e fumaça
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const m = Mat4.trs(p.pos[0], p.pos[1], p.pos[2], 0, 0, 0, p.size, p.size, p.size);
        const isSmoke = p.kind === 'smoke';
        const alpha = isSmoke ? Math.min(0.45, (p.life / p.maxLife) * 0.55) : Math.min(1, p.life * 3);
        r.drawBox(m, 'white', p.color, [1, 1], alpha, !isSmoke);
      }

      // 9. Arma em primeira pessoa (ViewModel)
      if (this.state === 'PLAYING' || this.state === 'PAUSED') {
        this.drawWeaponViewModel();
      }

      // 10. Radar Tático 2D
      if (this.state === 'PLAYING') {
        this.drawRadar();
      }
    }

    drawEnemy(e) {
      const r = this.renderer;
      const s = e.scale;
      const flash = e.hitFlash > 0;
      const bodyTex = flash ? 'white' : 'camo';
      const bodyCol = flash ? [1.0, 0.82, 0.48] : e.outfitColor;
      const armorCol = flash ? [1.0, 0.9, 0.65] : [0.22, 0.25, 0.21];
      const gearCol = flash ? [1.0, 0.85, 0.55] : [0.16, 0.17, 0.15];
      const staggerPitch = e.hitStagger > 0 ? -(e.hitStagger / 0.28) * 0.28 : 0;

      const base = Mat4.trs(e.pos[0], e.pos[1], e.pos[2], staggerPitch, e.yaw, 0, s, s, s);
      const drawBoxPart = (tx, ty, tz, rx, ry, rz, sx, sy, sz, tex, col, unlit = false) => {
        const model = Mat4.multiply(base, Mat4.trs(tx, ty, tz, rx, ry, rz, sx, sy, sz));
        r.drawBox(model, tex, col, [1, 1], 1.0, unlit);
      };
      const drawCylPart = (tx, ty, tz, rx, ry, rz, sx, sy, sz, tex, col, unlit = false) => {
        const model = Mat4.multiply(base, Mat4.trs(tx, ty, tz, rx, ry, rz, sx, sy, sz));
        r.drawCylinder(model, tex, col, [1, 1], 1.0, unlit);
      };

      // Sombra de contato suave nos pés
      r.drawPlane(Mat4.trs(e.pos[0], 0.022, e.pos[2], 0, 0, 0, 1.05 * s, 1, 1.05 * s), 'white', [0.04, 0.05, 0.04], [1, 1], 0.35, true);

      // Pernas articuladas + botas militares
      const swing = Math.sin(e.walkPhase) * 0.38;
      drawCylPart(-0.16, 0.42, Math.sin(swing) * 0.14, swing, 0, 0, 0.23, 0.66, 0.23, bodyTex, bodyCol);
      drawCylPart( 0.16, 0.42, Math.sin(-swing) * 0.14, -swing, 0, 0, 0.23, 0.66, 0.23, bodyTex, bodyCol);
      drawBoxPart(-0.16, 0.10, Math.sin(swing) * 0.24 + 0.04, 0, 0, 0, 0.22, 0.18, 0.30, 'metal', gearCol);
      drawBoxPart( 0.16, 0.10, Math.sin(-swing) * 0.24 + 0.04, 0, 0, 0, 0.22, 0.18, 0.30, 'metal', gearCol);

      // Cinto tático + Tronco + Colete balístico com bolsos + Mochila
      drawBoxPart(0, 0.76, 0, 0, 0, 0, 0.56, 0.11, 0.32, 'metal', gearCol);
      drawBoxPart(0, 1.09, 0, 0, 0, 0, 0.54, 0.62, 0.28, bodyTex, bodyCol);
      drawBoxPart(0, 1.11, 0.02, 0, 0, 0, 0.58, 0.48, 0.34, 'concrete', armorCol);
      drawBoxPart(-0.15, 0.99, 0.20, 0, 0, 0, 0.14, 0.16, 0.06, 'metal', gearCol); // Bolso peitoral esquerdo
      drawBoxPart( 0.15, 0.99, 0.20, 0, 0, 0, 0.14, 0.16, 0.06, 'metal', gearCol); // Bolso peitoral direito
      drawBoxPart(0, 1.12, -0.22, 0, 0, 0, 0.42, 0.48, 0.18, 'sandbag', flash ? [1.0, 0.82, 0.48] : [0.36, 0.40, 0.30]); // Mochila tática

      // Ombreiras táticas
      drawBoxPart(-0.34, 1.32, 0, 0, 0, 0.18, 0.18, 0.14, 0.24, 'concrete', armorCol);
      drawBoxPart( 0.34, 1.32, 0, 0, 0, -0.18, 0.18, 0.14, 0.24, 'concrete', armorCol);

      // Pescoço, Cabeça, Capacete militar arredondado + aba + óculos táticos
      drawCylPart(0, 1.44, 0, 0, 0, 0, 0.16, 0.14, 0.16, 'white', [0.72, 0.58, 0.48]);
      drawCylPart(0, 1.60, 0, 0, 0, 0, 0.31, 0.30, 0.31, 'white', flash ? [1.0, 0.78, 0.55] : [0.76, 0.62, 0.52]);
      drawCylPart(0, 1.71, -0.01, 0, 0, 0, 0.39, 0.20, 0.39, 'metal', flash ? [1.0, 0.85, 0.6] : [0.25, 0.30, 0.22]); // Capacete
      drawBoxPart(0, 1.67, 0.14, 0.12, 0, 0, 0.33, 0.05, 0.15, 'metal', flash ? [1.0, 0.85, 0.6] : [0.22, 0.26, 0.20]); // Aba frontal
      drawBoxPart(0, 1.60, 0.155, 0, 0, 0, 0.24, 0.075, 0.05, 'white', e.visorColor, true); // Visor tático

      // Braços + Luvas + Fuzil militar detalhado
      drawCylPart(-0.33, 1.15, 0.12, -0.52, 0, 0, 0.16, 0.46, 0.16, bodyTex, bodyCol);
      drawCylPart( 0.29, 1.13, 0.20, -0.70, 0, 0, 0.16, 0.46, 0.16, bodyTex, bodyCol);
      drawBoxPart( 0.14, 1.18, 0.40, 0, 0, 0, 0.08, 0.10, 0.46, 'metal', [0.16, 0.17, 0.18]); // Corpo do fuzil
      drawCylPart( 0.14, 1.20, 0.72, Math.PI / 2, 0, 0, 0.036, 0.30, 0.036, 'metal', [0.12, 0.13, 0.14]); // Cano cilíndrico
      drawBoxPart( 0.14, 1.07, 0.42, 0.2, 0, 0, 0.045, 0.14, 0.06, 'metal', [0.14, 0.15, 0.15]); // Carregador
      drawBoxPart( 0.14, 1.17, 0.12, 0, 0, 0, 0.06, 0.09, 0.18, 'metal', [0.15, 0.15, 0.16]); // Coronha

      if (e.muzzleFlash > 0) {
        drawBoxPart(0.14, 1.20, 0.92, 0, 0, Math.random() * 3, 0.24, 0.24, 0.24, 'white', [1.0, 0.85, 0.35], true);
      }

      // Barra de vida flutuante quando ferido
      if (e.hp < e.maxHp) {
        const pct = Math.max(0, e.hp / e.maxHp);
        const barW = 0.72 * s;
        const barY = 2.08 * s;
        r.drawBox(Mat4.trs(e.pos[0], barY, e.pos[2], 0, this.player.yaw, 0, barW, 0.07, 0.02), 'white', [0.1, 0.1, 0.1], [1, 1], 0.85, true);
        r.drawBox(Mat4.trs(e.pos[0], barY, e.pos[2], 0, this.player.yaw, 0, barW * pct, 0.055, 0.03), 'white', [0.95, 0.25, 0.22], [1, 1], 1.0, true);
      }
    }

    drawDyingEnemy(de) {
      const r = this.renderer;
      const p = Math.min(1, de.timer / de.duration);
      const alpha = 1 - p * 0.85;
      const fallAngle = -p * (Math.PI * 0.48);
      const s = de.scale;

      const base = Mat4.trs(de.pos[0], de.pos[1] + 0.15 * (1 - p), de.pos[2], fallAngle, de.yaw, 0, s, s, s);
      const drawPart = (tx, ty, tz, sx, sy, sz, tex, col) => {
        const model = Mat4.multiply(base, Mat4.trs(tx, ty, tz, 0, 0, 0, sx, sy, sz));
        r.drawBox(model, tex, col, [1, 1], alpha, false);
      };
      drawPart(-0.16, 0.38, 0, 0.22, 0.74, 0.24, 'camo', de.outfitColor);
      drawPart( 0.16, 0.38, 0, 0.22, 0.74, 0.24, 'camo', de.outfitColor);
      drawPart(0, 1.08, 0, 0.56, 0.68, 0.30, 'concrete', [0.22, 0.25, 0.21]);
      drawPart(0, 1.62, 0, 0.36, 0.30, 0.36, 'metal', [0.24, 0.28, 0.22]);
    }

    drawWeaponViewModel() {
      const r = this.renderer;
      r.beginViewModelPass();

      const w = this.weapon;
      const bobX = Math.cos(this.player.bobTime * 0.5) * 0.012 * this.player.bobAmount;
      const bobY = Math.abs(Math.sin(this.player.bobTime)) * 0.014 * this.player.bobAmount;

      let reloadPitch = 0;
      let reloadY = 0;
      if (w.reloading) {
        const progress = 1 - w.reloadTimer / w.reloadDuration;
        const curve = Math.sin(progress * Math.PI);
        reloadPitch = -0.55 * curve;
        reloadY = -0.14 * curve;
      }

      const root = Mat4.trs(
        0.25 + bobX,
        -0.23 - bobY + reloadY + w.recoil * 0.022,
        -0.46 + w.recoil * 0.085,
        0.04 + w.recoil * 0.15 + reloadPitch,
        -0.04,
        w.recoilRoll,
        1, 1, 1
      );

      const boxPart = (tx, ty, tz, rx, ry, rz, sx, sy, sz, tex, color, unlit = false) => {
        const m = Mat4.multiply(root, Mat4.trs(tx, ty, tz, rx, ry, rz, sx, sy, sz));
        r.drawBox(m, tex, color, [1, 1], 1.0, unlit);
      };
      const cylPart = (tx, ty, tz, rx, ry, rz, sx, sy, sz, tex, color, unlit = false) => {
        const m = Mat4.multiply(root, Mat4.trs(tx, ty, tz, rx, ry, rz, sx, sy, sz));
        r.drawCylinder(m, tex, color, [1, 1], 1.0, unlit);
      };

      // Carabina Tática M4-TAC detalhada
      boxPart(0, 0.00, 0.00, 0, 0, 0, 0.068, 0.086, 0.34, 'metal', [0.32, 0.34, 0.36]); // Receiver superior/inferior
      boxPart(0, 0.046, -0.10, 0, 0, 0, 0.042, 0.012, 0.44, 'metal', [0.22, 0.24, 0.26]); // Trilho Picatinny superior
      boxPart(0.032, 0.015, -0.02 + w.boltSlide * 0.085, 0, 0, 0, 0.014, 0.024, 0.085, 'white', [0.58, 0.60, 0.62]); // Ferrolho animado
      boxPart(0, 0.012, -0.28, 0, 0, 0, 0.056, 0.064, 0.27, 'concrete', [0.24, 0.26, 0.22]); // Handguard tático
      boxPart(0, -0.042, -0.27, 0.16, 0, 0, 0.030, 0.075, 0.032, 'metal', [0.20, 0.22, 0.20]); // Grip frontal angular
      cylPart(0, 0.018, -0.49, Math.PI / 2, 0, 0, 0.024, 0.21, 0.024, 'metal', [0.24, 0.26, 0.28]); // Cano cilíndrico
      cylPart(0, 0.018, -0.60, Math.PI / 2, 0, 0, 0.038, 0.08, 0.038, 'metal', [0.18, 0.19, 0.20]); // Quebra-chamas/supressor curto
      boxPart(0, -0.095, -0.04, 0.18, 0, 0, 0.042, 0.15, 0.056, 'metal', [0.26, 0.27, 0.24]); // Carregador
      boxPart(0, -0.172, -0.055, 0.18, 0, 0, 0.048, 0.014, 0.062, 'white', [0.35, 0.36, 0.30]); // Base do carregador
      boxPart(0, -0.08, 0.12, -0.32, 0, 0, 0.040, 0.12, 0.048, 'metal', [0.18, 0.19, 0.18]); // Empunhadura
      boxPart(0, -0.005, 0.24, 0, 0, 0, 0.048, 0.085, 0.16, 'metal', [0.22, 0.24, 0.22]); // Coronha retrátil

      // Mira holográfica cilíndrica com retículo luminoso
      cylPart(0, 0.072, -0.04, Math.PI / 2, 0, 0, 0.046, 0.105, 0.046, 'metal', [0.22, 0.24, 0.26]);
      boxPart(0, 0.056, -0.04, 0, 0, 0, 0.034, 0.020, 0.085, 'metal', [0.18, 0.19, 0.20]);
      boxPart(0, 0.072, -0.04, 0, 0, 0, 0.011, 0.011, 0.11, 'white', [0.95, 0.25, 0.15], true);

      // Clarão de disparo 3D em múltiplas camadas
      if (w.muzzleTimer > 0) {
        const s = 0.10 + Math.random() * 0.06;
        boxPart(0, 0.020, -0.68, 0, 0, Math.random() * Math.PI, s, s, 0.03, 'white', [1.0, 0.85, 0.35], true);
        boxPart(0, 0.020, -0.71, 0, 0, Math.random() * Math.PI, s * 1.55, s * 0.42, 0.03, 'white', [1.0, 0.95, 0.72], true);
        boxPart(0, 0.020, -0.73, 0, 0, Math.random() * Math.PI, s * 0.42, s * 1.55, 0.03, 'white', [1.0, 0.68, 0.22], true);
      }
    }

    drawRadar() {
      const ctx = this.radarCtx;
      const w = this.radarCanvas.width;
      const h = this.radarCanvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const range = 36; // metros visíveis no radar
      const scale = (w * 0.46) / range;

      ctx.clearRect(0, 0, w, h);

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, w * 0.48, 0, Math.PI * 2);
      ctx.clip();

      // Anéis de distância
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.16)';
      ctx.lineWidth = 1;
      [0.33, 0.66, 0.98].forEach((f) => {
        ctx.beginPath();
        ctx.arc(cx, cy, w * 0.47 * f, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Obstáculos relativos à orientação do jogador
      const cosY = Math.cos(this.player.yaw);
      const sinY = Math.sin(this.player.yaw);

      const toRadar = (wx, wz) => {
        const dx = wx - this.player.pos[0];
        const dz = wz - this.player.pos[2];
        // Rotaciona para que a direção do jogador aponte sempre para cima (-Y do canvas)
        const rx = dx * cosY + dz * sinY;
        const ry = -dx * sinY + dz * cosY;
        return [cx + rx * scale, cy + ry * scale];
      };

      ctx.fillStyle = 'rgba(130, 165, 140, 0.35)';
      for (let i = 4; i < this.obstacles.length; i++) {
        const b = this.obstacles[i];
        const [px, py] = toRadar(b.x, b.z);
        const bw = Math.max(2, b.w * scale);
        const bd = Math.max(2, b.d * scale);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-this.player.yaw);
        ctx.fillRect(-bw / 2, -bd / 2, bw, bd);
        ctx.restore();
      }

      // Cone de visão do jogador
      ctx.fillStyle = 'rgba(74, 222, 128, 0.13)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, w * 0.48, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
      ctx.closePath();
      ctx.fill();

      // Inimigos (pontos vermelhos)
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        const [ex, ey] = toRadar(e.pos[0], e.pos[2]);
        ctx.fillStyle = e.type === 'HEAVY' ? '#f59e0b' : '#ef4444';
        ctx.beginPath();
        ctx.arc(ex, ey, e.type === 'HEAVY' ? 4 : 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Jogador no centro
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 5);
      ctx.lineTo(cx - 4, cy + 4);
      ctx.lineTo(cx + 4, cy + 4);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    loop(now) {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;

      this.update(dt);
      this.render();

      requestAnimationFrame((t) => this.loop(t));
    }
  }

  // Inicialização ao carregar DOM
  window.addEventListener('DOMContentLoaded', () => {
    try {
      new MilitaryFPSGame();
    } catch (err) {
      document.body.innerHTML = `<div style="color:#fff;padding:40px;font-family:sans-serif"><h2>Erro ao iniciar WebGL</h2><p>${err.message}</p></div>`;
    }
  });
})();
