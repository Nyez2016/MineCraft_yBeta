(function (global) {
  "use strict";

  const MC = (global.MC = global.MC || {});

  // --- Minimal Column-Major Mat4 Math ---
  function createPerspective(fovRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovRad * 0.5);
    const nf = 1.0 / (near - far);
    const out = new Float32Array(16);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[14] = 2 * far * near * nf;
    return out;
  }

  function createLookAt(eye, target, up) {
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
    out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
    out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
    out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
    out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    out[15] = 1;
    return out;
  }

  function multiplyMat4(a, b) {
    const out = new Float32Array(16);
    for (let col = 0; col < 4; col++) {
      const b0 = b[col * 4];
      const b1 = b[col * 4 + 1];
      const b2 = b[col * 4 + 2];
      const b3 = b[col * 4 + 3];
      out[col * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
      out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
      out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  }

  // --- Shaders ---
  const TERRAIN_VS = `
    attribute vec3 aPosition;
    attribute vec2 aTexCoord;
    attribute float aLight;

    uniform mat4 uViewProj;
    uniform vec3 uCameraPos;

    varying vec2 vTexCoord;
    varying float vLight;
    varying float vDist;

    void main() {
      gl_Position = uViewProj * vec4(aPosition, 1.0);
      vTexCoord = aTexCoord;
      vLight = aLight;
      vDist = distance(aPosition, uCameraPos);
    }
  `;

  const TERRAIN_FS = `
    precision mediump float;

    varying vec2 vTexCoord;
    varying float vLight;
    varying float vDist;

    uniform sampler2D uSampler;
    uniform vec3 uFogColor;
    uniform float uFogNear;
    uniform float uFogFar;
    uniform float uAlphaDiscard;

    void main() {
      vec4 tex = texture2D(uSampler, vTexCoord);
      if (tex.a < uAlphaDiscard) discard;

      vec3 lit = tex.rgb * vLight;
      float fogFactor = clamp((vDist - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
      vec3 finalColor = mix(lit, uFogColor, fogFactor * fogFactor);
      gl_FragColor = vec4(finalColor, tex.a);
    }
  `;

  const COLOR_VS = `
    attribute vec3 aPosition;
    uniform mat4 uViewProj;
    uniform vec3 uOffset;

    void main() {
      gl_Position = uViewProj * vec4(aPosition + uOffset, 1.0);
    }
  `;

  const COLOR_FS = `
    precision mediump float;
    uniform vec4 uColor;

    void main() {
      gl_FragColor = uColor;
    }
  `;

  // CCW faces viewed from outside; UV (0,0) = top-left, (1,1) = bottom-right
  const FACES = [
    {
      // +Y Top
      dir: [0, 1, 0],
      slot: 0,
      shade: 1.0,
      corners: [
        [0, 1, 0, 0, 0],
        [0, 1, 1, 0, 1],
        [1, 1, 1, 1, 1],
        [1, 1, 0, 1, 0],
      ],
    },
    {
      // -Y Bottom
      dir: [0, -1, 0],
      slot: 1,
      shade: 0.56,
      corners: [
        [0, 0, 1, 0, 0],
        [0, 0, 0, 0, 1],
        [1, 0, 0, 1, 1],
        [1, 0, 1, 1, 0],
      ],
    },
    {
      // +Z South
      dir: [0, 0, 1],
      slot: 2,
      shade: 0.86,
      corners: [
        [0, 1, 1, 0, 0],
        [0, 0, 1, 0, 1],
        [1, 0, 1, 1, 1],
        [1, 1, 1, 1, 0],
      ],
    },
    {
      // -Z North
      dir: [0, 0, -1],
      slot: 2,
      shade: 0.86,
      corners: [
        [1, 1, 0, 0, 0],
        [1, 0, 0, 0, 1],
        [0, 0, 0, 1, 1],
        [0, 1, 0, 1, 0],
      ],
    },
    {
      // +X East
      dir: [1, 0, 0],
      slot: 2,
      shade: 0.74,
      corners: [
        [1, 1, 1, 0, 0],
        [1, 0, 1, 0, 1],
        [1, 0, 0, 1, 1],
        [1, 1, 0, 1, 0],
      ],
    },
    {
      // -X West
      dir: [-1, 0, 0],
      slot: 2,
      shade: 0.74,
      corners: [
        [0, 1, 0, 0, 0],
        [0, 0, 0, 0, 1],
        [0, 0, 1, 1, 1],
        [0, 1, 1, 1, 0],
      ],
    },
  ];

  const AO_CURVE = [0.54, 0.72, 0.86, 1.0];

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error("Shader compile error: " + log);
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
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error("Program link error: " + log);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return prog;
  }

  class Renderer {
    constructor(canvas, world, atlasCanvas) {
      this.canvas = canvas;
      this.world = world;
      this.atlasCanvas = atlasCanvas;

      const gl = canvas.getContext("webgl", { antialias: true, alpha: false });
      if (!gl) {
        throw new Error("WebGL is not supported in this browser.");
      }
      this.gl = gl;

      this.terrainProgram = createProgram(gl, TERRAIN_VS, TERRAIN_FS);
      this.terrainLoc = {
        aPosition: gl.getAttribLocation(this.terrainProgram, "aPosition"),
        aTexCoord: gl.getAttribLocation(this.terrainProgram, "aTexCoord"),
        aLight: gl.getAttribLocation(this.terrainProgram, "aLight"),
        uViewProj: gl.getUniformLocation(this.terrainProgram, "uViewProj"),
        uCameraPos: gl.getUniformLocation(this.terrainProgram, "uCameraPos"),
        uFogColor: gl.getUniformLocation(this.terrainProgram, "uFogColor"),
        uFogNear: gl.getUniformLocation(this.terrainProgram, "uFogNear"),
        uFogFar: gl.getUniformLocation(this.terrainProgram, "uFogFar"),
        uSampler: gl.getUniformLocation(this.terrainProgram, "uSampler"),
        uAlphaDiscard: gl.getUniformLocation(this.terrainProgram, "uAlphaDiscard"),
      };

      this.colorProgram = createProgram(gl, COLOR_VS, COLOR_FS);
      this.colorLoc = {
        aPosition: gl.getAttribLocation(this.colorProgram, "aPosition"),
        uViewProj: gl.getUniformLocation(this.colorProgram, "uViewProj"),
        uOffset: gl.getUniformLocation(this.colorProgram, "uOffset"),
        uColor: gl.getUniformLocation(this.colorProgram, "uColor"),
      };

      this.texture = this.uploadAtlas(atlasCanvas);
      this.chunkMeshes = new Map();

      this.wireframeBuffer = this.createUnitWireframeBox();
      this.cloudMesh = this.createCloudMesh();
      this.sunMesh = this.createSunMesh();

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      this.resize();
    }

    resetWorld(newWorld) {
      const gl = this.gl;
      for (const mesh of this.chunkMeshes.values()) {
        gl.deleteBuffer(mesh.opaqueBuf);
        gl.deleteBuffer(mesh.waterBuf);
      }
      this.chunkMeshes.clear();
      if (this.cloudMesh && this.cloudMesh.buffer) {
        gl.deleteBuffer(this.cloudMesh.buffer);
      }
      this.world = newWorld;
      this.cloudMesh = this.createCloudMesh();
    }

    uploadAtlas(atlasCanvas) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasCanvas);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    }

    createUnitWireframeBox() {
      const gl = this.gl;
      const e = 0.004;
      const a = -e;
      const b = 1 + e;
      const verts = new Float32Array([
        // Bottom square
        a, a, a,  b, a, a,
        b, a, a,  b, a, b,
        b, a, b,  a, a, b,
        a, a, b,  a, a, a,
        // Top square
        a, b, a,  b, b, a,
        b, b, a,  b, b, b,
        b, b, b,  a, b, b,
        a, b, b,  a, b, a,
        // Vertical edges
        a, a, a,  a, b, a,
        b, a, a,  b, b, a,
        b, a, b,  b, b, b,
        a, a, b,  a, b, b,
      ]);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
      return { buffer: buf, count: verts.length / 3 };
    }

    createCloudMesh() {
      const gl = this.gl;
      const verts = [];
      const noise = new MC.SeededNoise(this.world.seed + 777);
      const y0 = 55;
      const y1 = 56.8;
      const cellSize = 8;

      function pushBox(x0, yBot, z0, x1, yTop, z1) {
        // Bottom, Top, +Z, -Z, +X, -X
        const faces = [
          [x0, yBot, z1, x0, yBot, z0, x1, yBot, z0, x0, yBot, z1, x1, yBot, z0, x1, yBot, z1],
          [x0, yTop, z0, x0, yTop, z1, x1, yTop, z1, x0, yTop, z0, x1, yTop, z1, x1, yTop, z0],
          [x0, yTop, z1, x0, yBot, z1, x1, yBot, z1, x0, yTop, z1, x1, yBot, z1, x1, yTop, z1],
          [x1, yTop, z0, x1, yBot, z0, x0, yBot, z0, x1, yTop, z0, x0, yBot, z0, x0, yTop, z0],
          [x1, yTop, z1, x1, yBot, z1, x1, yBot, z0, x1, yTop, z1, x1, yBot, z0, x1, yTop, z0],
          [x0, yTop, z0, x0, yBot, z0, x0, yBot, z1, x0, yTop, z0, x0, yBot, z1, x0, yTop, z1],
        ];
        for (let i = 0; i < faces.length; i++) {
          for (let j = 0; j < faces[i].length; j++) {
            verts.push(faces[i][j]);
          }
        }
      }

      for (let gz = -4; gz < 20; gz++) {
        for (let gx = -4; gx < 20; gx++) {
          const v = noise.fbm2D(gx * 0.24, gz * 0.24, 2, 2.0, 0.5);
          if (v > 0.22) {
            pushBox(gx * cellSize, y0, gz * cellSize, (gx + 1) * cellSize, y1, (gz + 1) * cellSize);
          }
        }
      }

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
      return { buffer: buf, count: verts.length / 3 };
    }

    createSunMesh() {
      const gl = this.gl;
      // Flat glowing square high in the sky relative to camera
      const s = 14;
      const dist = 120;
      const verts = new Float32Array([
        -s, dist * 0.72 - s, -dist,
         s, dist * 0.72 - s, -dist,
         s, dist * 0.72 + s, -dist,
        -s, dist * 0.72 - s, -dist,
         s, dist * 0.72 + s, -dist,
        -s, dist * 0.72 + s, -dist,
      ]);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
      return { buffer: buf, count: 6 };
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.floor(window.innerWidth * dpr));
      const height = Math.max(1, Math.floor(window.innerHeight * dpr));
      if (this.canvas.width !== width || this.canvas.height !== height) {
        this.canvas.width = width;
        this.canvas.height = height;
      }
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }

    computeVertexAO(x, y, z, dir, dx, dy, dz) {
      const nx = x + dir[0];
      const ny = y + dir[1];
      const nz = z + dir[2];

      const sx = dx === 1 ? 1 : -1;
      const sy = dy === 1 ? 1 : -1;
      const sz = dz === 1 ? 1 : -1;

      let t1x = 0, t1y = 0, t1z = 0;
      let t2x = 0, t2y = 0, t2z = 0;

      if (dir[1] !== 0) {
        t1x = sx;
        t2z = sz;
      } else if (dir[0] !== 0) {
        t1y = sy;
        t2z = sz;
      } else {
        t1x = sx;
        t2y = sy;
      }

      const side1 = this.world.isOccludingAt(nx + t1x, ny + t1y, nz + t1z) ? 1 : 0;
      const side2 = this.world.isOccludingAt(nx + t2x, ny + t2y, nz + t2z) ? 1 : 0;
      if (side1 && side2) return AO_CURVE[0];
      const corner = this.world.isOccludingAt(nx + t1x + t2x, ny + t1y + t2y, nz + t1z + t2z) ? 1 : 0;
      return AO_CURVE[3 - (side1 + side2 + corner)];
    }

    rebuildChunk(key) {
      const chunk = this.world.chunks.get(key);
      if (!chunk) return;

      const world = this.world;
      const BLOCK = MC.BLOCK;
      const BLOCK_DEF = MC.BLOCK_DEF;
      const CHUNK_SIZE = MC.CHUNK_SIZE;
      const WORLD_HEIGHT = MC.WORLD_HEIGHT;
      const tilesPerRow = MC.ATLAS_TILES_PER_ROW;
      const tileUV = 1 / tilesPerRow;
      const eps = 0.0005;

      const startX = chunk.cx * CHUNK_SIZE;
      const startZ = chunk.cz * CHUNK_SIZE;

      const opaqueVerts = [];
      const waterVerts = [];

      for (let y = 0; y < WORLD_HEIGHT; y++) {
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
          const wz = startZ + lz;
          for (let lx = 0; lx < CHUNK_SIZE; lx++) {
            const blockId = chunk.blocks[(y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx];
            if (blockId === BLOCK.AIR) continue;

            const def = BLOCK_DEF[blockId];
            if (!def || !def.faces) continue;

            const wx = startX + lx;
            const isWater = !!def.liquid;
            const isGlass = !!def.cutout;
            const target = isWater ? waterVerts : opaqueVerts;
            const waterTopLowered = isWater && world.getBlock(wx, y + 1, wz) !== BLOCK.WATER;

            for (let f = 0; f < 6; f++) {
              const face = FACES[f];
              const dir = face.dir;
              const nx = wx + dir[0];
              const ny = y + dir[1];
              const nz = wz + dir[2];

              const neighborId = world.getBlock(nx, ny, nz);
              const neighborDef = BLOCK_DEF[neighborId];

              if (isWater) {
                if (neighborId === BLOCK.WATER) continue;
                if (neighborDef && neighborDef.occludes) continue;
              } else if (isGlass) {
                if (neighborId === BLOCK.GLASS) continue;
                if (neighborDef && neighborDef.occludes) continue;
              } else {
                if (neighborDef && neighborDef.occludes) continue;
              }

              const tileIndex = def.faces[face.slot];
              const col = tileIndex % tilesPerRow;
              const row = Math.floor(tileIndex / tilesPerRow);
              const u0 = col * tileUV + eps;
              const v0 = row * tileUV + eps;
              const u1 = (col + 1) * tileUV - eps;
              const v1 = (row + 1) * tileUV - eps;

              const corners = face.corners;
              const aos = [1, 1, 1, 1];
              if (!isWater && !isGlass) {
                for (let c = 0; c < 4; c++) {
                  aos[c] = this.computeVertexAO(wx, y, wz, dir, corners[c][0], corners[c][1], corners[c][2]);
                }
              }

              const flipDiag = aos[0] + aos[2] < aos[1] + aos[3];
              const indices = flipDiag ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3];

              for (let i = 0; i < 6; i++) {
                const ci = indices[i];
                const corner = corners[ci];
                const dy = waterTopLowered && corner[1] === 1 ? 0.86 : corner[1];
                const px = wx + corner[0];
                const py = y + dy;
                const pz = wz + corner[2];
                const u = corner[3] === 0 ? u0 : u1;
                const v = corner[4] === 0 ? v0 : v1;
                const light = face.shade * aos[ci];

                target.push(px, py, pz, u, v, light);
              }
            }
          }
        }
      }

      const gl = this.gl;
      let mesh = this.chunkMeshes.get(key);
      if (!mesh) {
        mesh = {
          opaqueBuf: gl.createBuffer(),
          opaqueCount: 0,
          waterBuf: gl.createBuffer(),
          waterCount: 0,
        };
        this.chunkMeshes.set(key, mesh);
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.opaqueBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(opaqueVerts), gl.STATIC_DRAW);
      mesh.opaqueCount = opaqueVerts.length / 6;

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.waterBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(waterVerts), gl.STATIC_DRAW);
      mesh.waterCount = waterVerts.length / 6;
    }

    flushDirtyChunks(maxPerFrame) {
      const limit = maxPerFrame || 64;
      let built = 0;
      for (const key of this.world.dirtyChunks) {
        this.rebuildChunk(key);
        this.world.dirtyChunks.delete(key);
        built++;
        if (built >= limit) break;
      }
      return built;
    }

    render(player, targetHit, timeSec) {
      this.flushDirtyChunks(16);

      const gl = this.gl;
      const eye = player.getEyePosition();
      const look = player.getLookDirection();
      const underwater = this.world.getBlock(eye[0], eye[1], eye[2]) === MC.BLOCK.WATER;

      const skyColor = underwater ? [0.12, 0.34, 0.56] : [0.55, 0.78, 0.98];
      gl.clearColor(skyColor[0], skyColor[1], skyColor[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const aspect = this.canvas.width / this.canvas.height;
      const proj = createPerspective((72 * Math.PI) / 180, aspect, 0.08, 220);
      const view = createLookAt(
        eye,
        [eye[0] + look[0], eye[1] + look[1], eye[2] + look[2]],
        [0, 1, 0]
      );
      const viewProj = multiplyMat4(proj, view);

      // 1. Sky Sun (behind world)
      if (!underwater) {
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.CULL_FACE);
        gl.useProgram(this.colorProgram);
        gl.uniformMatrix4fv(this.colorLoc.uViewProj, false, viewProj);
        gl.uniform3f(this.colorLoc.uOffset, eye[0] + 45, eye[1], eye[2] - 20);
        gl.uniform4f(this.colorLoc.uColor, 1.0, 0.97, 0.8, 1.0);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.sunMesh.buffer);
        gl.enableVertexAttribArray(this.colorLoc.aPosition);
        gl.vertexAttribPointer(this.colorLoc.aPosition, 3, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, this.sunMesh.count);
        gl.disableVertexAttribArray(this.colorLoc.aPosition);
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.CULL_FACE);
      }

      // 2. Opaque & Cutout Voxel Terrain Pass
      gl.useProgram(this.terrainProgram);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.uniform1i(this.terrainLoc.uSampler, 0);
      gl.uniformMatrix4fv(this.terrainLoc.uViewProj, false, viewProj);
      gl.uniform3f(this.terrainLoc.uCameraPos, eye[0], eye[1], eye[2]);
      gl.uniform3f(this.terrainLoc.uFogColor, skyColor[0], skyColor[1], skyColor[2]);
      gl.uniform1f(this.terrainLoc.uFogNear, underwater ? 4.0 : 54.0);
      gl.uniform1f(this.terrainLoc.uFogFar, underwater ? 24.0 : 124.0);
      gl.uniform1f(this.terrainLoc.uAlphaDiscard, 0.5);

      gl.enableVertexAttribArray(this.terrainLoc.aPosition);
      gl.enableVertexAttribArray(this.terrainLoc.aTexCoord);
      gl.enableVertexAttribArray(this.terrainLoc.aLight);

      const stride = 6 * 4;
      for (const mesh of this.chunkMeshes.values()) {
        if (mesh.opaqueCount === 0) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.opaqueBuf);
        gl.vertexAttribPointer(this.terrainLoc.aPosition, 3, gl.FLOAT, false, stride, 0);
        gl.vertexAttribPointer(this.terrainLoc.aTexCoord, 2, gl.FLOAT, false, stride, 3 * 4);
        gl.vertexAttribPointer(this.terrainLoc.aLight, 1, gl.FLOAT, false, stride, 5 * 4);
        gl.drawArrays(gl.TRIANGLES, 0, mesh.opaqueCount);
      }

      // 3. Translucent Water Pass
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.uniform1f(this.terrainLoc.uAlphaDiscard, 0.01);

      for (const mesh of this.chunkMeshes.values()) {
        if (mesh.waterCount === 0) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.waterBuf);
        gl.vertexAttribPointer(this.terrainLoc.aPosition, 3, gl.FLOAT, false, stride, 0);
        gl.vertexAttribPointer(this.terrainLoc.aTexCoord, 2, gl.FLOAT, false, stride, 3 * 4);
        gl.vertexAttribPointer(this.terrainLoc.aLight, 1, gl.FLOAT, false, stride, 5 * 4);
        gl.drawArrays(gl.TRIANGLES, 0, mesh.waterCount);
      }

      gl.disableVertexAttribArray(this.terrainLoc.aPosition);
      gl.disableVertexAttribArray(this.terrainLoc.aTexCoord);
      gl.disableVertexAttribArray(this.terrainLoc.aLight);

      // 4. Drifting Blocky Clouds
      if (!underwater && this.cloudMesh.count > 0) {
        gl.enable(gl.CULL_FACE);
        gl.useProgram(this.colorProgram);
        gl.uniformMatrix4fv(this.colorLoc.uViewProj, false, viewProj);
        const drift = ((timeSec * 0.65) % 128) - 48;
        gl.uniform3f(this.colorLoc.uOffset, drift, 0, 0);
        gl.uniform4f(this.colorLoc.uColor, 1.0, 1.0, 1.0, 0.72);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.cloudMesh.buffer);
        gl.enableVertexAttribArray(this.colorLoc.aPosition);
        gl.vertexAttribPointer(this.colorLoc.aPosition, 3, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, this.cloudMesh.count);
        gl.disableVertexAttribArray(this.colorLoc.aPosition);
      }

      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);

      // 5. Targeted Block Selection Wireframe
      if (targetHit) {
        gl.useProgram(this.colorProgram);
        gl.uniformMatrix4fv(this.colorLoc.uViewProj, false, viewProj);
        gl.uniform3f(
          this.colorLoc.uOffset,
          targetHit.block[0],
          targetHit.block[1],
          targetHit.block[2]
        );
        gl.uniform4f(this.colorLoc.uColor, 0.08, 0.08, 0.08, 0.85);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.wireframeBuffer.buffer);
        gl.enableVertexAttribArray(this.colorLoc.aPosition);
        gl.vertexAttribPointer(this.colorLoc.aPosition, 3, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.LINES, 0, this.wireframeBuffer.count);
        gl.disableVertexAttribArray(this.colorLoc.aPosition);
      }

      return underwater;
    }
  }

  MC.Renderer = Renderer;
})(window);
