const VERSION = 5;
const SIZE = 17 + VERSION * 4;
const DATA_CODEWORDS = 108;
const EC_CODEWORDS = 26;
const ALIGNMENT_POSITIONS = [6, 30];

type Cell = boolean | null;

function gfTables() {
  const exp = new Array<number>(512);
  const log = new Array<number>(256).fill(0);
  let value = 1;
  for (let i = 0; i < 255; i += 1) {
    exp[i] = value;
    log[value] = i;
    value <<= 1;
    if (value & 0x100) {
      value ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i += 1) {
    exp[i] = exp[i - 255];
  }
  return { exp, log };
}

const GF = gfTables();

function gfMul(a: number, b: number) {
  if (a === 0 || b === 0) {
    return 0;
  }
  return GF.exp[GF.log[a] + GF.log[b]];
}

function rsGenerator(degree: number) {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], GF.exp[i]);
    }
    poly = next;
  }
  return poly.slice(1);
}

function reedSolomon(data: number[]) {
  const generator = rsGenerator(EC_CODEWORDS);
  const remainder = new Array<number>(EC_CODEWORDS).fill(0);
  for (const codeword of data) {
    const factor = codeword ^ remainder.shift()!;
    remainder.push(0);
    for (let i = 0; i < EC_CODEWORDS; i += 1) {
      remainder[i] ^= gfMul(generator[i], factor);
    }
  }
  return remainder;
}

function pushBits(bits: number[], value: number, length: number) {
  for (let i = length - 1; i >= 0; i -= 1) {
    bits.push((value >>> i) & 1);
  }
}

function encodeText(text: string) {
  const bytes = Array.from(new TextEncoder().encode(text));
  if (bytes.length > 102) {
    throw new Error("QR payload is too long for the built-in MVP generator.");
  }

  const bits: number[] = [];
  pushBits(bits, 0b0100, 4);
  pushBits(bits, bytes.length, 8);
  for (const byte of bytes) {
    pushBits(bits, byte, 8);
  }
  const capacityBits = DATA_CODEWORDS * 8;
  const terminator = Math.min(4, capacityBits - bits.length);
  pushBits(bits, 0, terminator);
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    data.push(Number.parseInt(bits.slice(i, i + 8).join(""), 2));
  }
  for (let pad = 0; data.length < DATA_CODEWORDS; pad += 1) {
    data.push(pad % 2 === 0 ? 0xec : 0x11);
  }
  return [...data, ...reedSolomon(data)];
}

function createMatrix() {
  const modules: Cell[][] = Array.from({ length: SIZE }, () => Array<Cell>(SIZE).fill(null));
  const reserved = Array.from({ length: SIZE }, () => Array<boolean>(SIZE).fill(false));

  function set(x: number, y: number, dark: boolean, isReserved = true) {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) {
      return;
    }
    modules[y][x] = dark;
    if (isReserved) {
      reserved[y][x] = true;
    }
  }

  function finder(x: number, y: number) {
    for (let dy = -1; dy <= 7; dy += 1) {
      for (let dx = -1; dx <= 7; dx += 1) {
        const xx = x + dx;
        const yy = y + dy;
        const inCore = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6;
        const dark = inCore && (dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4));
        set(xx, yy, dark);
      }
    }
  }

  function alignment(cx: number, cy: number) {
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        const distance = Math.max(Math.abs(dx), Math.abs(dy));
        set(cx + dx, cy + dy, distance !== 1);
      }
    }
  }

  finder(0, 0);
  finder(SIZE - 7, 0);
  finder(0, SIZE - 7);
  alignment(ALIGNMENT_POSITIONS[1], ALIGNMENT_POSITIONS[1]);

  for (let i = 8; i < SIZE - 8; i += 1) {
    const dark = i % 2 === 0;
    set(i, 6, dark);
    set(6, i, dark);
  }

  set(8, 4 * VERSION + 9, true);

  for (let i = 0; i < 9; i += 1) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i += 1) {
    reserved[8][SIZE - 1 - i] = true;
    reserved[SIZE - 1 - i][8] = true;
  }

  return { modules, reserved, set };
}

function mask(row: number, col: number) {
  return (row + col) % 2 === 0;
}

function formatBits() {
  const errorCorrectionLevelL = 0b01;
  const data = (errorCorrectionLevelL << 3) | 0;
  let bits = data << 10;
  const generator = 0x537;
  for (let i = 14; i >= 10; i -= 1) {
    if ((bits >>> i) & 1) {
      bits ^= generator << (i - 10);
    }
  }
  return ((data << 10) | bits) ^ 0x5412;
}

function bit(value: number, index: number) {
  return ((value >>> index) & 1) === 1;
}

function placeFormat(modules: Cell[][]) {
  const bits = formatBits();
  const set = (x: number, y: number, dark: boolean) => {
    modules[y][x] = dark;
  };

  for (let i = 0; i <= 5; i += 1) set(8, i, bit(bits, i));
  set(8, 7, bit(bits, 6));
  set(8, 8, bit(bits, 7));
  set(7, 8, bit(bits, 8));
  for (let i = 9; i < 15; i += 1) set(14 - i, 8, bit(bits, i));

  for (let i = 0; i < 8; i += 1) set(SIZE - 1 - i, 8, bit(bits, i));
  for (let i = 8; i < 15; i += 1) set(8, SIZE - 15 + i, bit(bits, i));
}

function generate(text: string) {
  const codewords = encodeText(text);
  const bits = codewords.flatMap((codeword) =>
    Array.from({ length: 8 }, (_, index) => (codeword >>> (7 - index)) & 1),
  );
  const { modules, reserved } = createMatrix();
  let index = 0;
  let upward = true;

  for (let right = SIZE - 1; right >= 1; right -= 2) {
    if (right === 6) {
      right -= 1;
    }
    for (let step = 0; step < SIZE; step += 1) {
      const row = upward ? SIZE - 1 - step : step;
      for (let columnOffset = 0; columnOffset < 2; columnOffset += 1) {
        const col = right - columnOffset;
        if (!reserved[row][col]) {
          const dataBit = bits[index] === 1;
          modules[row][col] = dataBit !== mask(row, col);
          index += 1;
        }
      }
    }
    upward = !upward;
  }

  placeFormat(modules);
  return modules.map((row) => row.map(Boolean));
}

export function QrSvg({ value, label }: { value: string; label: string }) {
  let modules: boolean[][];
  try {
    modules = generate(value);
  } catch {
    return (
      <div className="qr-fallback">
        <span>二维码内容过长</span>
        <code>{value}</code>
      </div>
    );
  }

  const quiet = 4;
  const total = SIZE + quiet * 2;
  const rects = modules.flatMap((row, y) =>
    row.flatMap((dark, x) =>
      dark ? [`M${x + quiet},${y + quiet}h1v1h-1z`] : [],
    ),
  );

  return (
    <svg
      className="qr-svg"
      role="img"
      aria-label={label}
      viewBox={`0 0 ${total} ${total}`}
      shapeRendering="crispEdges"
    >
      <rect width={total} height={total} fill="#ffffff" />
      <path d={rects.join("")} fill="#111827" />
    </svg>
  );
}
