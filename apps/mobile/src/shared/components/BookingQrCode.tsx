import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from './Text';
import Svg, { Rect } from 'react-native-svg';
import { radii } from '../theme/tokens';

/**
 * Pure-JS QR Code Version 2 (25x25, Error Correction Level L, Byte Mode) encoder.
 * Supports ASCII payloads up to 32 bytes (e.g. "BK-261130-A1B2") and renders a
 * standard ISO/IEC 18004 scannable QR code via react-native-svg with zero native deps.
 */
const QR_SIZE = 25;
const DATA_CODEWORDS = 34;
const ECC_CODEWORDS = 10;

// GF(256) exp/log tables with primitive polynomial 0x11d
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function computeReedSolomon(data: number[], eccCount: number): number[] {
  let poly = [1];
  for (let i = 0; i < eccCount; i += 1) {
    const next = new Array<number>(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }

  const remainder = new Array<number>(eccCount).fill(0);
  for (const byte of data) {
    const lead = byte ^ remainder[0];
    remainder.shift();
    remainder.push(0);
    if (lead !== 0) {
      for (let i = 0; i < eccCount; i += 1) {
        remainder[i] ^= gfMul(poly[i + 1], lead);
      }
    }
  }
  return remainder;
}

function encodeQrVersion2L(text: string): boolean[][] {
  const bytes: number[] = [];
  for (let i = 0; i < Math.min(text.length, 32); i += 1) {
    bytes.push(text.charCodeAt(i) & 0xff);
  }

  // Build bit stream: Mode 0100 (Byte), 8-bit length, payload, terminator 0000
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >> i) & 1);
    }
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  pushBits(0, Math.min(4, DATA_CODEWORDS * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let cw = 0;
    for (let j = 0; j < 8; j += 1) cw = (cw << 1) | bits[i + j];
    codewords.push(cw);
  }

  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (codewords.length < DATA_CODEWORDS) {
    codewords.push(padBytes[padIdx % 2]);
    padIdx += 1;
  }

  const ecc = computeReedSolomon(codewords, ECC_CODEWORDS);
  const allBytes = [...codewords, ...ecc];
  const allBits: number[] = [];
  for (const b of allBytes) {
    for (let i = 7; i >= 0; i -= 1) allBits.push((b >> i) & 1);
  }
  // Version 2 has 7 remainder bits
  for (let i = 0; i < 7; i += 1) allBits.push(0);

  const grid: Array<Array<boolean | null>> = Array.from({ length: QR_SIZE }, () =>
    Array.from({ length: QR_SIZE }, () => null),
  );
  const isFunc: boolean[][] = Array.from({ length: QR_SIZE }, () =>
    Array.from({ length: QR_SIZE }, () => false),
  );

  const setFunc = (r: number, c: number, val: boolean) => {
    if (r >= 0 && r < QR_SIZE && c >= 0 && c < QR_SIZE) {
      grid[r][c] = val;
      isFunc[r][c] = true;
    }
  };

  // Finder patterns (3 corners) + separators
  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(top + dr, left + dc, inOuter && (onBorder || inCore));
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, QR_SIZE - 7);
  drawFinder(QR_SIZE - 7, 0);

  // Version 2 Alignment pattern centered at (18, 18)
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      setFunc(18 + dr, 18 + dc, dist === 2 || dist === 0);
    }
  }

  // Timing patterns
  for (let i = 8; i < QR_SIZE - 8; i += 1) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Dark module
  setFunc(QR_SIZE - 8, 8, true);

  // Reserve format info cells (Mask 0, ECC L -> 15-bit format string: 111011111000100)
  const formatBits = [1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0];
  const f1: Array<[number, number]> = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  const f2: Array<[number, number]> = [
    [24, 8], [23, 8], [22, 8], [21, 8], [20, 8], [19, 8], [18, 8],
    [8, 17], [8, 18], [8, 19], [8, 20], [8, 21], [8, 22], [8, 23], [8, 24],
  ];
  for (let i = 0; i < 15; i += 1) {
    setFunc(f1[i][0], f1[i][1], formatBits[i] === 1);
    setFunc(f2[i][0], f2[i][1], formatBits[i] === 1);
  }

  // Place data bits in upward/downward zigzag with Mask 0: (r + c) % 2 === 0
  let bitIdx = 0;
  let upward = true;
  for (let col = QR_SIZE - 1; col >= 1; col -= 2) {
    if (col === 6) col -= 1;
    for (let step = 0; step < QR_SIZE; step += 1) {
      const row = upward ? QR_SIZE - 1 - step : step;
      for (let dc = 0; dc < 2; dc += 1) {
        const c = col - dc;
        if (!isFunc[row][c]) {
          const bit = bitIdx < allBits.length ? allBits[bitIdx] : 0;
          bitIdx += 1;
          const masked = (row + c) % 2 === 0 ? bit ^ 1 : bit;
          grid[row][c] = masked === 1;
        }
      }
    }
    upward = !upward;
  }

  return grid.map((row) => row.map((cell) => Boolean(cell)));
}

export function BookingQrCode({
  value,
  size = 148,
  caption = 'Đưa mã này tại quầy lễ tân để check-in nhanh',
}: {
  value: string;
  size?: number;
  caption?: string;
}): React.JSX.Element {
  const matrix = useMemo(() => encodeQrVersion2L(value), [value]);
  const quiet = 2;
  const totalUnits = QR_SIZE + quiet * 2;

  return (
    <View style={styles.wrap}>
      <View style={styles.qrFrame}>
        <Svg
          width={size}
          height={size}
          viewBox={`0 0 ${totalUnits} ${totalUnits}`}
        >
          <Rect x={0} y={0} width={totalUnits} height={totalUnits} fill="#FFFFFF" />
          {matrix.map((row, r) =>
            row.map((dark, c) =>
              dark ? (
                <Rect
                  key={`${r}-${c}`}
                  x={c + quiet}
                  y={r + quiet}
                  width={1}
                  height={1}
                  fill="#141312"
                />
              ) : null,
            ),
          )}
        </Svg>
      </View>
      <Text style={styles.codeLabel}>{value}</Text>
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  qrFrame: {
    backgroundColor: '#FFFFFF',
    padding: 10,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: 'rgba(20, 19, 18, 0.08)',
  },
  codeLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#C4532A',
    fontVariant: ['tabular-nums'],
  },
  caption: {
    fontSize: 12,
    color: '#78716C',
    textAlign: 'center',
  },
});
