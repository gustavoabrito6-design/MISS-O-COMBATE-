// Motor 3D WebGL puro (sem dependências externas) para Operação Sentinela

(function (global) {
  'use strict';

  // --- Matemática 3D ---
  const Mat4 = {
    identity() {
      return new Float32Array([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1,
      ]);
    },

    multiply(a, b) {
      const out = new Float32Array(16);
      for (let col = 0; col < 4; col++) {
        const b0 = b[col * 4];
        const b1 = b[col * 4 + 1];
        const b2 = b[col * 4 + 2];
        const b3 = b[col * 4 + 3];
        out[col * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
        out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
        out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
        out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
      }
      return out;
    },

    perspective(fovRad, aspect, near, far) {
      const f = 1.0 / Math.tan(fovRad * 0.5);
      const nf = 1 / (near - far);
      const out = new Float32Array(16);
      out[0] = f / aspect;
      out[5] = f;
      out[10] = (far + near) * nf;
      out[11] = -1;
      out[14] = 2 * far * near * nf;
      return out;
    },

    lookAt(eye, target, up) {
      let zx = eye[0] - target[0];
      let zy = eye[1] - target[1];
      let zz = eye[2] - target[2];
      let len = Math.hypot(zx, zy, zz) || 1;
      zx /= len; zy /= len; zz /= len;

      let xx = up[1] * zz - up[2] * zy;
      let xy = up[2] * zx - up[0] * zz;
      let xz = up[0] * zy - up[1] * zx;
      len = Math.hypot(xx, xy, xz) || 1;
      xx /= len; xy /= len; xz /= len;

      const yx = zy * xz - zz * xy;
      const yy = zz * xx - zx * xz;
      const yz = zx * xy - zy * xx;

      const out = new Float32Array(16);
      out[0] = xx; out[4] = xy; out[8] = xz; out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
      out[1] = yx; out[5] = yy; out[9] = yz; out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
      out[2] = zx; out[6] = zy; out[10] = zz; out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
      out[3] = 0;  out[7] = 0;  out[11] = 0;  out[15] = 1;
      return out;
    },

    trs(tx, ty, tz, rx, ry, rz, sx, sy, sz) {
      // Ordem: T * Ry * Rx * Rz * S
      const cx = Math.cos(rx), sinX = Math.sin(rx);
      const cy = Math.cos(ry), sinY = Math.sin(ry);
      const cz = Math.cos(rz), sinZ = Math.sin(rz);

      const m00 = cy * cz + sinY * sinX * sinZ;
      const m01 = -cy * sinZ + sinY * sinX * cz;
      const m02 = sinY * cx;

      const m10 = cx * sinZ;
      const m11 = cx * cz;
      const m12 = -sinX;

      const m20 = -sinY * cz + cy * sinX * sinZ;
      const m21 = sinY * sinZ + cy * sinX * cz;
      const m22 = cy * cx;

      const out = new Float32Array(16);
      out[0] = m00 * sx; out[4] = m01 * sy; out[8]  = m02 * sz; out[12] = tx;
      out[1] = m10 * sx; out[5] = m11 * sy; out[9]  = m12 * sz; out[13] = ty;
      out[2] = m20 * sx; out[6] = m21 * sy; out[10] = m22 * sz; out[14] = tz;
      out[3] = 0;        out[7] = 0;        out[11] = 0;        out[15] = 1;
      return out;
    },

    shadowY(sunDir, groundY) {
      const ly = Math.max(0.15, sunDir[1]);
      const kx = sunDir[0] / ly;
      const kz = sunDir[2] / ly;
      return new Float32Array([
        1, 0, 0, 0,
        -kx, 0, -kz, 0,
        0, 0, 1, 0,
        groundY * kx, groundY, groundY * kz, 1,
      ]);
    },
  };

  // --- Interseção Raio x Caixa (AABB) ---
  function rayIntersectsAABB(origin, dir, box, maxDist) {
    let tmin = 0;
    let tmax = maxDist;

    for (let i = 0; i < 3; i++) {
      const o = origin[i];
      const d = dir[i];
      const minB = box.min[i];
      const maxB = box.max[i];

      if (Math.abs(d) < 1e-6) {
        if (o < minB || o > maxB) return null;
      } else {
        const invD = 1 / d;
        let t1 = (minB - o) * invD;
        let t2 = (maxB - o) * invD;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) return null;
      }
    }
    return tmin;
  }

  // --- Shaders WebGL ---
  const VERT_SRC = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec2 aTexCoord;

    uniform mat4 uProjection;
    uniform mat4 uView;
    uniform mat4 uModel;

    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying vec2 vTexCoord;

    void main() {
      vec4 worldPos = uModel * vec4(aPosition, 1.0);
      vWorldPos = worldPos.xyz;
      vNormal = normalize(mat3(uModel) * aNormal);
      vTexCoord = aTexCoord;
      gl_Position = uProjection * uView * worldPos;
    }
  `;

  const FRAG_SRC = `
    precision mediump float;

    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying vec2 vTexCoord;

    uniform sampler2D uTexture;
    uniform vec2 uUvScale;
    uniform vec3 uColor;
    uniform float uAlpha;
    uniform float uUnlit;
    uniform vec3 uSunDir;
    uniform vec3 uCameraPos;
    uniform vec3 uFogColor;
    uniform float uFogDensity;

    void main() {
      vec4 tex = texture2D(uTexture, vTexCoord * uUvScale);
      vec3 baseColor = tex.rgb * uColor;

      vec3 finalColor;
      if (uUnlit > 0.5) {
        finalColor = baseColor;
      } else {
        vec3 N = normalize(vNormal);
        vec3 L = normalize(uSunDir);
        float diff = max(dot(N, L), 0.0);

        // Iluminação hemisférica (céu + chão) + oclusão de base
        float hemi = N.y * 0.5 + 0.5;
        vec3 skyAmb = vec3(0.45, 0.54, 0.64);
        vec3 groundAmb = vec3(0.18, 0.19, 0.15);
        float baseAO = mix(0.76, 1.0, smoothstep(0.0, 0.65, vWorldPos.y));
        vec3 ambient = mix(groundAmb, skyAmb, hemi) * 0.86 * baseAO;

        // Luz solar quente + preenchimento oposto + brilho especular
        vec3 sunLight = vec3(1.04, 0.96, 0.82) * diff * 0.98;
        float bounce = max(dot(N, normalize(vec3(-L.x, 0.25, -L.z))), 0.0);
        vec3 fillLight = vec3(0.24, 0.30, 0.36) * bounce * 0.35;

        vec3 V = normalize(uCameraPos - vWorldPos);
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 28.0) * (0.12 + 0.14 * diff);
        float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.10;

        finalColor = baseColor * (ambient + sunLight + fillLight) + vec3(spec) + vec3(0.55, 0.65, 0.72) * rim;

        // Neblina atmosférica exponencial
        float dist = length(uCameraPos - vWorldPos);
        float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.8));
        fogFactor = clamp(fogFactor, 0.0, 1.0);
        finalColor = mix(finalColor, uFogColor, fogFactor);
      }

      gl_FragColor = vec4(finalColor, tex.a * uAlpha);
    }
  `;

  // Shader exclusivo do céu (gradiente atmosférico + sol)
  const SKY_VERT_SRC = `
    attribute vec3 aPosition;
    uniform mat4 uProjection;
    uniform mat4 uView;
    uniform vec3 uCameraPos;
    varying vec3 vDir;

    void main() {
      vDir = normalize(aPosition);
      vec4 worldPos = vec4(aPosition * 220.0 + uCameraPos, 1.0);
      gl_Position = uProjection * uView * worldPos;
    }
  `;

  const SKY_FRAG_SRC = `
    precision mediump float;
    varying vec3 vDir;
    uniform vec3 uSunDir;
    uniform vec3 uFogColor;

    void main() {
      vec3 d = normalize(vDir);
      float h = clamp(d.y, 0.0, 1.0);

      vec3 zenith = vec3(0.14, 0.27, 0.42);
      vec3 midSky = vec3(0.40, 0.53, 0.64);
      vec3 horizon = uFogColor;

      vec3 sky = mix(horizon, midSky, smoothstep(0.0, 0.28, h));
      sky = mix(sky, zenith, smoothstep(0.22, 0.88, h));

      // Silhueta distante de montanhas no horizonte
      float angle = atan(d.z, d.x);
      float ridge = 0.032 + 0.022 * sin(angle * 5.0) + 0.012 * cos(angle * 11.0 + 1.4);
      if (d.y < ridge && d.y > -0.05) {
        vec3 mountain = mix(horizon * 0.65, horizon * 0.82, smoothstep(-0.02, ridge, d.y));
        sky = mountain;
      }

      // Disco solar e halo
      float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
      sky += vec3(1.0, 0.86, 0.62) * pow(sunAmt, 16.0) * 0.35;
      sky += vec3(1.0, 0.96, 0.85) * smoothstep(0.996, 0.9992, sunAmt) * 1.1;

      gl_FragColor = vec4(sky, 1.0);
    }
  `;

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Erro de shader:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('Erro de link:', gl.getProgramInfoLog(prog));
      return null;
    }
    return prog;
  }

  // --- Texturas Procedurais (via Canvas offscreen, 100% livre de CORS) ---
  function buildTextures(gl) {
    function fromCanvas(size, drawFn, repeat) {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      drawFn(ctx, size);

      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return tex;
    }

    // 1. Branca sólida
    const white = fromCanvas(4, (ctx, s) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, s, s);
    }, true);

    // 2. Chão militar (asfalto/terra tática com grade)
    const ground = fromCanvas(256, (ctx, s) => {
      ctx.fillStyle = '#4f5446';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 2400; i++) {
        const x = (i * 73) % s;
        const y = (i * 137) % s;
        const shade = (i % 3 === 0) ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
        ctx.fillStyle = shade;
        ctx.fillRect(x, y, 3, 3);
      }
      ctx.strokeStyle = 'rgba(28, 32, 26, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, s - 2, s - 2);
      ctx.strokeStyle = 'rgba(210, 185, 110, 0.14)';
      ctx.beginPath();
      ctx.moveTo(0, s / 2);
      ctx.lineTo(s, s / 2);
      ctx.stroke();
    }, true);

    // 3. Concreto reforçado (muros e barreiras)
    const concrete = fromCanvas(128, (ctx, s) => {
      ctx.fillStyle = '#7b7f78';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i++) {
        const x = (i * 59) % s;
        const y = (i * 101) % s;
        ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)';
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.strokeStyle = 'rgba(35,38,34,0.4)';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, s - 4, s - 4);
      ctx.fillStyle = 'rgba(40,42,38,0.35)';
      ctx.fillRect(10, 10, 5, 5);
      ctx.fillRect(s - 15, 10, 5, 5);
    }, true);

    // 4. Caixa de suprimentos militar
    const crate = fromCanvas(128, (ctx, s) => {
      ctx.fillStyle = '#53623e';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#364126';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, s - 10, s - 10);
      ctx.beginPath();
      ctx.moveTo(10, 10);
      ctx.lineTo(s - 10, s - 10);
      ctx.stroke();
      ctx.fillStyle = '#d4a72c';
      ctx.fillRect(18, s / 2 - 8, s - 36, 16);
      ctx.fillStyle = '#2b331f';
      ctx.fillRect(28, s / 2 - 3, s - 56, 6);
    }, true);

    // 5. Contêiner metálico corrugado
    const container = fromCanvas(128, (ctx, s) => {
      ctx.fillStyle = '#3f5145';
      ctx.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 16) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x, 0, 5, s);
        ctx.fillStyle = 'rgba(255,255,255,0.09)';
        ctx.fillRect(x + 5, 0, 3, s);
      }
      ctx.strokeStyle = '#243028';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, s - 6, s - 6);
    }, true);

    // 6. Camuflagem militar (inimigos)
    const camo = fromCanvas(128, (ctx, s) => {
      ctx.fillStyle = '#3d4a35';
      ctx.fillRect(0, 0, s, s);
      const blobs = ['#273022', '#5b6647', '#2b2821', '#4c573c'];
      for (let i = 0; i < 65; i++) {
        ctx.fillStyle = blobs[i % blobs.length];
        const x = (i * 47) % s;
        const y = (i * 83) % s;
        const w = 14 + (i % 18);
        const h = 10 + ((i * 7) % 14);
        ctx.fillRect(x, y, w, h);
      }
    }, true);

    // 7. Sacos de areia
    const sandbag = fromCanvas(128, (ctx, s) => {
      ctx.fillStyle = '#8b7b5b';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = 'rgba(45, 38, 25, 0.45)';
      ctx.lineWidth = 3;
      for (let y = 0; y < s; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
        const offset = (y / 32) % 2 === 0 ? 0 : 32;
        for (let x = offset; x < s; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 32);
          ctx.stroke();
        }
      }
    }, true);

    // 8. Barril metálico militar
    const barrel = fromCanvas(128, (ctx, s) => {
      ctx.fillStyle = '#6f786c';
      ctx.fillRect(0, 0, s, s);
      // Anéis de reforço horizontais
      [34, 88].forEach((y) => {
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.fillRect(0, y, s, 8);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(0, y - 3, s, 3);
      });
      // Faixa tática de advertência
      ctx.fillStyle = 'rgba(235, 195, 55, 0.85)';
      ctx.fillRect(0, 56, s, 14);
      ctx.fillStyle = 'rgba(30, 30, 26, 0.45)';
      for (let x = 0; x < s; x += 24) {
        ctx.fillRect(x, 56, 10, 14);
      }
    }, true);

    // 9. Aço escuro escovado (armas, vigas, torres)
    const metal = fromCanvas(128, (ctx, s) => {
      ctx.fillStyle = '#3c4044';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(0, y, s, 1);
      }
      ctx.strokeStyle = 'rgba(20, 22, 24, 0.45)';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, s - 4, s - 4);
    }, true);

    return { white, ground, concrete, crate, container, camo, sandbag, barrel, metal };
  }

  // --- Geometrias ---
  function createCylinderGeometry(gl, segments = 16) {
    const p = [];
    const n = [];
    const uv = [];
    const idx = [];

    // Lateral
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const a = u * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x = 0.5 * ca;
      const z = 0.5 * sa;

      p.push(x, 0.5, z, x, -0.5, z);
      n.push(ca, 0, sa, ca, 0, sa);
      uv.push(u, 0, u, 1);
    }

    for (let i = 0; i < segments; i++) {
      const k = i * 2;
      idx.push(k, k + 2, k + 3);
      idx.push(k, k + 3, k + 1);
    }

    // Tampa superior (+Y)
    const topCenter = p.length / 3;
    p.push(0, 0.5, 0);
    n.push(0, 1, 0);
    uv.push(0.5, 0.5);
    const topRingStart = p.length / 3;
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      p.push(0.5 * ca, 0.5, 0.5 * sa);
      n.push(0, 1, 0);
      uv.push(0.5 + 0.5 * ca, 0.5 + 0.5 * sa);
    }
    for (let i = 0; i < segments; i++) {
      idx.push(topCenter, topRingStart + i + 1, topRingStart + i);
    }

    // Tampa inferior (-Y)
    const botCenter = p.length / 3;
    p.push(0, -0.5, 0);
    n.push(0, -1, 0);
    uv.push(0.5, 0.5);
    const botRingStart = p.length / 3;
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      p.push(0.5 * ca, -0.5, 0.5 * sa);
      n.push(0, -1, 0);
      uv.push(0.5 + 0.5 * ca, 0.5 + 0.5 * sa);
    }
    for (let i = 0; i < segments; i++) {
      idx.push(botCenter, botRingStart + i, botRingStart + i + 1);
    }

    return uploadMesh(gl, p, n, uv, idx);
  }
  function createBoxGeometry(gl) {
    // 24 vértices (4 por face) com normais e UVs corretas
    const p = [
      // +Z (Frente)
      -0.5, -0.5,  0.5,   0.5, -0.5,  0.5,   0.5,  0.5,  0.5,  -0.5,  0.5,  0.5,
      // -Z (Trás)
       0.5, -0.5, -0.5,  -0.5, -0.5, -0.5,  -0.5,  0.5, -0.5,   0.5,  0.5, -0.5,
      // +Y (Topo)
      -0.5,  0.5,  0.5,   0.5,  0.5,  0.5,   0.5,  0.5, -0.5,  -0.5,  0.5, -0.5,
      // -Y (Base)
      -0.5, -0.5, -0.5,   0.5, -0.5, -0.5,   0.5, -0.5,  0.5,  -0.5, -0.5,  0.5,
      // +X (Direita)
       0.5, -0.5,  0.5,   0.5, -0.5, -0.5,   0.5,  0.5, -0.5,   0.5,  0.5,  0.5,
      // -X (Esquerda)
      -0.5, -0.5, -0.5,  -0.5, -0.5,  0.5,  -0.5,  0.5,  0.5,  -0.5,  0.5, -0.5,
    ];

    const n = [
      0, 0, 1,  0, 0, 1,  0, 0, 1,  0, 0, 1,
      0, 0,-1,  0, 0,-1,  0, 0,-1,  0, 0,-1,
      0, 1, 0,  0, 1, 0,  0, 1, 0,  0, 1, 0,
      0,-1, 0,  0,-1, 0,  0,-1, 0,  0,-1, 0,
      1, 0, 0,  1, 0, 0,  1, 0, 0,  1, 0, 0,
     -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0,
    ];

    const uv = [
      0, 1, 1, 1, 1, 0, 0, 0,
      0, 1, 1, 1, 1, 0, 0, 0,
      0, 1, 1, 1, 1, 0, 0, 0,
      0, 1, 1, 1, 1, 0, 0, 0,
      0, 1, 1, 1, 1, 0, 0, 0,
      0, 1, 1, 1, 1, 0, 0, 0,
    ];

    const idx = [];
    for (let f = 0; f < 6; f++) {
      const o = f * 4;
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }

    return uploadMesh(gl, p, n, uv, idx);
  }

  function createPlaneGeometry(gl) {
    const p = [
      -0.5, 0,  0.5,
       0.5, 0,  0.5,
       0.5, 0, -0.5,
      -0.5, 0, -0.5,
    ];
    const n = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
    const uv = [0, 1, 1, 1, 1, 0, 0, 0];
    const idx = [0, 1, 2, 0, 2, 3];
    return uploadMesh(gl, p, n, uv, idx);
  }

  function createSphereSkyGeometry(gl) {
    const latBands = 16;
    const lonBands = 24;
    const positions = [];
    const indices = [];

    for (let lat = 0; lat <= latBands; lat++) {
      const theta = (lat * Math.PI) / latBands;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      for (let lon = 0; lon <= lonBands; lon++) {
        const phi = (lon * 2 * Math.PI) / lonBands;
        positions.push(Math.cos(phi) * sinT, cosT, Math.sin(phi) * sinT);
      }
    }

    for (let lat = 0; lat < latBands; lat++) {
      for (let lon = 0; lon < lonBands; lon++) {
        const first = lat * (lonBands + 1) + lon;
        const second = first + lonBands + 1;
        indices.push(first, second, first + 1);
        indices.push(second, second + 1, first + 1);
      }
    }

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    return { posBuf, idxBuf, count: indices.length };
  }

  function uploadMesh(gl, positions, normals, uvs, indices) {
    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

    const normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);

    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);

    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    return { posBuf, normBuf, uvBuf, idxBuf, count: indices.length };
  }

  // --- Classe Principal do Renderizador ---
  class WebGLRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl', { antialias: true, alpha: false, stencil: true });
      if (!gl) {
        throw new Error('WebGL não suportado neste navegador.');
      }
      this.gl = gl;
      this.hasStencil = gl.getParameter(gl.STENCIL_BITS) > 0;

      this.program = createProgram(gl, VERT_SRC, FRAG_SRC);
      this.skyProgram = createProgram(gl, SKY_VERT_SRC, SKY_FRAG_SRC);

      this.loc = {
        aPosition: gl.getAttribLocation(this.program, 'aPosition'),
        aNormal: gl.getAttribLocation(this.program, 'aNormal'),
        aTexCoord: gl.getAttribLocation(this.program, 'aTexCoord'),
        uProjection: gl.getUniformLocation(this.program, 'uProjection'),
        uView: gl.getUniformLocation(this.program, 'uView'),
        uModel: gl.getUniformLocation(this.program, 'uModel'),
        uTexture: gl.getUniformLocation(this.program, 'uTexture'),
        uUvScale: gl.getUniformLocation(this.program, 'uUvScale'),
        uColor: gl.getUniformLocation(this.program, 'uColor'),
        uAlpha: gl.getUniformLocation(this.program, 'uAlpha'),
        uUnlit: gl.getUniformLocation(this.program, 'uUnlit'),
        uSunDir: gl.getUniformLocation(this.program, 'uSunDir'),
        uCameraPos: gl.getUniformLocation(this.program, 'uCameraPos'),
        uFogColor: gl.getUniformLocation(this.program, 'uFogColor'),
        uFogDensity: gl.getUniformLocation(this.program, 'uFogDensity'),
      };

      this.skyLoc = {
        aPosition: gl.getAttribLocation(this.skyProgram, 'aPosition'),
        uProjection: gl.getUniformLocation(this.skyProgram, 'uProjection'),
        uView: gl.getUniformLocation(this.skyProgram, 'uView'),
        uCameraPos: gl.getUniformLocation(this.skyProgram, 'uCameraPos'),
        uSunDir: gl.getUniformLocation(this.skyProgram, 'uSunDir'),
        uFogColor: gl.getUniformLocation(this.skyProgram, 'uFogColor'),
      };

      this.textures = buildTextures(gl);
      this.boxMesh = createBoxGeometry(gl);
      this.cylinderMesh = createCylinderGeometry(gl, 16);
      this.planeMesh = createPlaneGeometry(gl);
      this.skyMesh = createSphereSkyGeometry(gl);

      this.sunDir = new Float32Array([0.48, 0.72, 0.50]);
      this.shadowMatrix = Mat4.shadowY(this.sunDir, 0.012);
      this.fogColor = new Float32Array([0.62, 0.68, 0.67]);
      this.fogDensity = 0.0085;

      this.projection = Mat4.identity();
      this.view = Mat4.identity();
      this.cameraPos = [0, 1.7, 0];

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      this.resize();
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.floor(window.innerWidth * dpr);
      const h = Math.floor(window.innerHeight * dpr);
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      const aspect = this.canvas.width / Math.max(1, this.canvas.height);
      this.projection = Mat4.perspective((70 * Math.PI) / 180, aspect, 0.08, 320);
    }

    beginFrame(eye, target, up = [0, 1, 0]) {
      const gl = this.gl;
      this.cameraPos = eye;
      this.view = Mat4.lookAt(eye, target, up);

      gl.clearColor(this.fogColor[0], this.fogColor[1], this.fogColor[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

      // Desenha o céu sem escrever no depth buffer
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(this.skyProgram);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.skyMesh.posBuf);
      gl.enableVertexAttribArray(this.skyLoc.aPosition);
      gl.vertexAttribPointer(this.skyLoc.aPosition, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.skyMesh.idxBuf);

      gl.uniformMatrix4fv(this.skyLoc.uProjection, false, this.projection);
      gl.uniformMatrix4fv(this.skyLoc.uView, false, this.view);
      gl.uniform3fv(this.skyLoc.uCameraPos, eye);
      gl.uniform3fv(this.skyLoc.uSunDir, this.sunDir);
      gl.uniform3fv(this.skyLoc.uFogColor, this.fogColor);

      gl.drawElements(gl.TRIANGLES, this.skyMesh.count, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);

      // Prepara shader principal
      gl.useProgram(this.program);
      gl.uniformMatrix4fv(this.loc.uProjection, false, this.projection);
      gl.uniformMatrix4fv(this.loc.uView, false, this.view);
      gl.uniform3fv(this.loc.uSunDir, this.sunDir);
      gl.uniform3fv(this.loc.uCameraPos, eye);
      gl.uniform3fv(this.loc.uFogColor, this.fogColor);
      gl.uniform1f(this.loc.uFogDensity, this.fogDensity);
      gl.uniform1i(this.loc.uTexture, 0);
      this.boundMesh = null;
    }

    beginViewModelPass() {
      const gl = this.gl;
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(this.loc.uView, false, Mat4.identity());
      gl.uniform3fv(this.loc.uCameraPos, [0, 0, 0]);
    }

    projectToScreen(worldPos) {
      const vp = Mat4.multiply(this.projection, this.view);
      const x = worldPos[0];
      const y = worldPos[1];
      const z = worldPos[2];
      const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
      const cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
      const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      if (cw <= 0.001) return null;
      const ndcX = cx / cw;
      const ndcY = cy / cw;
      return {
        x: (ndcX * 0.5 + 0.5) * window.innerWidth,
        y: (0.5 - ndcY * 0.5) * window.innerHeight,
      };
    }

    bindMesh(mesh) {
      if (this.boundMesh === mesh) return;
      const gl = this.gl;
      this.boundMesh = mesh;

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.posBuf);
      gl.enableVertexAttribArray(this.loc.aPosition);
      gl.vertexAttribPointer(this.loc.aPosition, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normBuf);
      gl.enableVertexAttribArray(this.loc.aNormal);
      gl.vertexAttribPointer(this.loc.aNormal, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uvBuf);
      gl.enableVertexAttribArray(this.loc.aTexCoord);
      gl.vertexAttribPointer(this.loc.aTexCoord, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.idxBuf);
    }

    beginShadowPass() {
      const gl = this.gl;
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      if (this.hasStencil) {
        gl.enable(gl.STENCIL_TEST);
        gl.stencilFunc(gl.EQUAL, 0, 0xff);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
      }
      this._shadowAlpha = this.hasStencil ? 0.38 : 0.24;
    }

    endShadowPass() {
      const gl = this.gl;
      if (this.hasStencil) {
        gl.disable(gl.STENCIL_TEST);
      }
      gl.enable(gl.CULL_FACE);
      gl.depthMask(true);
    }

    drawShadowBox(modelMatrix) {
      const sm = Mat4.multiply(this.shadowMatrix, modelMatrix);
      this._drawMesh(this.boxMesh, sm, 'white', [0.05, 0.06, 0.05], [1, 1], this._shadowAlpha, true);
    }

    drawShadowCylinder(modelMatrix) {
      const sm = Mat4.multiply(this.shadowMatrix, modelMatrix);
      this._drawMesh(this.cylinderMesh, sm, 'white', [0.05, 0.06, 0.05], [1, 1], this._shadowAlpha, true);
    }

    _drawMesh(mesh, modelMatrix, textureKey, color, uvScale = [1, 1], alpha = 1, unlit = false) {
      const gl = this.gl;
      this.bindMesh(mesh);

      const tex = this.textures[textureKey] || this.textures.white;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);

      gl.uniformMatrix4fv(this.loc.uModel, false, modelMatrix);
      gl.uniform2fv(this.loc.uUvScale, uvScale);
      gl.uniform3fv(this.loc.uColor, color);
      gl.uniform1f(this.loc.uAlpha, alpha);
      gl.uniform1f(this.loc.uUnlit, unlit ? 1.0 : 0.0);

      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }

    drawBox(modelMatrix, textureKey, color, uvScale = [1, 1], alpha = 1, unlit = false) {
      this._drawMesh(this.boxMesh, modelMatrix, textureKey, color, uvScale, alpha, unlit);
    }

    drawCylinder(modelMatrix, textureKey, color, uvScale = [1, 1], alpha = 1, unlit = false) {
      this._drawMesh(this.cylinderMesh, modelMatrix, textureKey, color, uvScale, alpha, unlit);
    }

    drawPlane(modelMatrix, textureKey, color, uvScale = [1, 1], alpha = 1, unlit = false) {
      this._drawMesh(this.planeMesh, modelMatrix, textureKey, color, uvScale, alpha, unlit);
    }
  }

  global.Engine3D = {
    Mat4,
    WebGLRenderer,
    rayIntersectsAABB,
  };
})(window);
