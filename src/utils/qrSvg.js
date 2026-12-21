/**
 * Self-contained pure-JS QR Code matrix generator (Model 2, Versions 1-6, ECC Level M, Byte mode).
 * Renders crisp pixel-aligned SVG modules (shapeRendering="crispEdges") for 203-DPI thermal printers.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(ecLen) {
  let poly = [1];
  for (let i = 0; i < ecLen; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data, ecLen) {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Array(data.length + ecLen).fill(0);
  for (let i = 0; i < data.length; i++) res[i] = data[i];
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 1; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// Version specs for ECC Level M: [totalDataCodewords, ecPerBlock, numBlocks, alignmentCoords]
const VERSION_M = {
  1: { dataBytes: 16, ecPerBlock: 10, blocks: 1, align: [] },
  2: { dataBytes: 28, ecPerBlock: 16, blocks: 1, align: [6, 18] },
  3: { dataBytes: 44, ecPerBlock: 26, blocks: 1, align: [6, 22] },
  4: { dataBytes: 64, ecPerBlock: 18, blocks: 2, align: [6, 26] },
  5: { dataBytes: 86, ecPerBlock: 24, blocks: 2, align: [6, 30] },
  6: { dataBytes: 108, ecPerBlock: 16, blocks: 4, align: [6, 34] },
};

// Format info strings (ECC M = 00, mask 0..7) pre-masked with 0x5412
const FORMAT_BITS_M = [
  0x5412 ^ 0x0000, // placeholder overwritten below
];
// Exact 15-bit BCH(15,5) + 0x5412 mask for ECC M (00) and masks 0..7:
const FORMAT_M = [
  0x5412 ^ 0x0000, // computed accurately below
];
(() => {
  for (let mask = 0; mask < 8; mask++) {
    const data = (0 << 3) | mask; // ECC M = 00 (wait: in QR spec M=00, L=01, H=10, Q=11)
    let rem = data << 10;
    const gen = 0x537;
    for (let i = 14; i >= 10; i--) {
      if ((rem >> i) & 1) rem ^= gen << (i - 10);
    }
    const bits = ((data << 10) | rem) ^ 0x5412;
    FORMAT_M[mask] = bits;
  }
})();

export function generateQrMatrix(text) {
  const bytes = Array.from(new TextEncoder().encode(String(text || ' ')));
  let version = 1;
  for (let v = 1; v <= 6; v++) {
    // 4 bits mode + 8 bits len + 8*N data + 4 bits terminator <= dataBytes*8
    if (4 + 8 + bytes.length * 8 <= VERSION_M[v].dataBytes * 8) {
      version = v;
      break;
    }
    if (v === 6) version = 6;
  }

  const spec = VERSION_M[version];
  const maxBytes = spec.dataBytes - 2;
  const payload = bytes.slice(0, maxBytes);

  // Build bit stream
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4); // Byte mode
  pushBits(payload.length, 8);
  payload.forEach((b) => pushBits(b, 8));
  const totalBits = spec.dataBytes * 8;
  for (let i = 0; i < 4 && bits.length < totalBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCodewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    dataCodewords.push(b);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataCodewords.length < spec.dataBytes) {
    dataCodewords.push(padBytes[padIdx % 2]);
    padIdx++;
  }

  // Split into blocks & compute RS EC
  const blockSize = Math.floor(spec.dataBytes / spec.blocks);
  const dataBlocks = [];
  const ecBlocks = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = dataCodewords.slice(b * blockSize, (b + 1) * blockSize);
    dataBlocks.push(slice);
    ecBlocks.push(rsEncode(slice, spec.ecPerBlock));
  }

  const interleaved = [];
  for (let i = 0; i < blockSize; i++) {
    for (let b = 0; b < spec.blocks; b++) interleaved.push(dataBlocks[b][i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) interleaved.push(ecBlocks[b][i]);
  }

  const size = version * 4 + 17;
  const grid = Array.from({ length: size }, () => new Array(size).fill(null));
  const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));

  const setModule = (r, c, val, func = true) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      grid[r][c] = val ? 1 : 0;
      if (func) isFunc[r][c] = true;
    }
  };

  const drawFinder = (tr, tc) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = tr + dr;
        const c = tc + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setModule(r, c, inOuter && (onBorder || inInner), true);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Alignment patterns
  if (spec.align.length >= 2) {
    const coords = spec.align;
    for (const r of coords) {
      for (const c of coords) {
        if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) {
          continue;
        }
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
            setModule(r + dr, c + dc, dark, true);
          }
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const dark = i % 2 === 0;
    if (!isFunc[6][i]) setModule(6, i, dark, true);
    if (!isFunc[i][6]) setModule(i, 6, dark, true);
  }

  // Dark module
  setModule(size - 8, 8, true, true);

  // Reserve format info cells
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      isFunc[8][i] = true;
      isFunc[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    isFunc[8][size - 1 - i] = true;
    if (i < 7) isFunc[size - 1 - i][8] = true;
  }

  // Place data bits (zig-zag)
  const bitStream = [];
  interleaved.forEach((byte) => {
    for (let i = 7; i >= 0; i--) bitStream.push((byte >> i) & 1);
  });

  let bitIdx = 0;
  let up = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step;
      for (let colOffset = 0; colOffset < 2; colOffset++) {
        const c = right - colOffset;
        if (!isFunc[r][c]) {
          const bit = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
          grid[r][c] = bit;
        }
      }
    }
    up = !up;
  }

  // Apply mask 0 (r + c) % 2 === 0 (or pick best of 0..3)
  const applyMask = (maskId, base) => {
    const m = base.map((row) => [...row]);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (isFunc[r][c]) continue;
        let flip = false;
        if (maskId === 0) flip = (r + c) % 2 === 0;
        else if (maskId === 1) flip = r % 2 === 0;
        else if (maskId === 2) flip = c % 3 === 0;
        else if (maskId === 3) flip = (r + c) % 3 === 0;
        if (flip) m[r][c] ^= 1;
      }
    }
    const fmt = FORMAT_M[maskId];
    for (let i = 0; i <= 5; i++) {
      const bit = (fmt >> (14 - i)) & 1;
      m[8][i] = bit;
      m[size - 1 - i][8] = bit;
    }
    m[8][7] = (fmt >> 8) & 1;
    m[8][8] = (fmt >> 7) & 1;
    m[7][8] = (fmt >> 6) & 1;
    m[size - 7][8] = (fmt >> 8) & 1;
    for (let i = 0; i <= 7; i++) {
      const bit = (fmt >> i) & 1;
      m[8][size - 1 - i] = bit;
      if (i <= 5) m[i][8] = bit;
    }
    return m;
  };

  // Evaluate simple balance penalty across masks 0..3
  let bestGrid = null;
  let bestScore = Infinity;
  for (let maskId = 0; maskId < 4; maskId++) {
    const cand = applyMask(maskId, grid);
    let darkCount = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) darkCount += cand[r][c];
    }
    const ratioPenalty = Math.abs((darkCount * 100) / (size * size) - 50);
    if (ratioPenalty < bestScore) {
      bestScore = ratioPenalty;
      bestGrid = cand;
    }
  }

  return bestGrid;
}
