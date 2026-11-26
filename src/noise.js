(function (global) {
  "use strict";

  const MC = (global.MC = global.MC || {});

  class SeededNoise {
    constructor(seed) {
      this.seed = seed | 0;
      this.perm = new Uint8Array(512);
      const p = new Uint8Array(256);
      for (let i = 0; i < 256; i++) p[i] = i;

      let s = (this.seed ^ 0x9e3779b9) >>> 0;
      for (let i = 255; i > 0; i--) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        const j = s % (i + 1);
        const tmp = p[i];
        p[i] = p[j];
        p[j] = tmp;
      }
      for (let i = 0; i < 512; i++) {
        this.perm[i] = p[i & 255];
      }
    }

    fade(t) {
      return t * t * t * (t * (t * 6 - 15) + 10);
    }

    lerp(a, b, t) {
      return a + t * (b - a);
    }

    grad2(hash, x, y) {
      switch (hash & 7) {
        case 0: return x + y;
        case 1: return -x + y;
        case 2: return x - y;
        case 3: return -x - y;
        case 4: return x;
        case 5: return -x;
        case 6: return y;
        default: return -y;
      }
    }

    noise2D(x, y) {
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      const xf = x - xi;
      const yf = y - yi;

      const X = xi & 255;
      const Y = yi & 255;

      const u = this.fade(xf);
      const v = this.fade(yf);

      const perm = this.perm;
      const aa = perm[perm[X] + Y];
      const ab = perm[perm[X] + Y + 1];
      const ba = perm[perm[X + 1] + Y];
      const bb = perm[perm[X + 1] + Y + 1];

      const x1 = this.lerp(this.grad2(aa, xf, yf), this.grad2(ba, xf - 1, yf), u);
      const x2 = this.lerp(this.grad2(ab, xf, yf - 1), this.grad2(bb, xf - 1, yf - 1), u);
      return this.lerp(x1, x2, v);
    }

    fbm2D(x, y, octaves, lacunarity, gain) {
      let sum = 0;
      let amp = 1;
      let freq = 1;
      let norm = 0;
      const count = octaves || 4;
      const lac = lacunarity || 2.0;
      const g = gain || 0.5;
      for (let i = 0; i < count; i++) {
        sum += this.noise2D(x * freq, y * freq) * amp;
        norm += amp;
        amp *= g;
        freq *= lac;
      }
      return sum / norm;
    }
  }

  MC.SeededNoise = SeededNoise;
})(window);
