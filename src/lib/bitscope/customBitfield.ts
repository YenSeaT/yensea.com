export type BitfieldType = "uint" | "int" | "bool" | "enum" | "hex" | "float32";
export type BitfieldOrder = "msb0" | "lsb0";

export interface BitfieldDef {
  name: string;
  startBit: number;
  length: number;
  type: BitfieldType;
  scale?: number;
  offset?: number;
  unit?: string;
  enumMap?: Record<string, string>;
  color?: string;
}

export interface BitfieldSchema {
  name: string;
  totalBits: number;
  bitOrder: BitfieldOrder;
  fields: BitfieldDef[];
}

export interface DecodedBitfield {
  def: BitfieldDef;
  rawUnsigned: bigint;
  displayValue: string;
  bitIndices: number[]; // indices in 0..totalBits-1 (MSB0 display coordinates)
  overlap: boolean;
  outOfBounds: boolean;
}

export const DEFAULT_BITFIELD_SCHEMA: BitfieldSchema = {
  name: "Telemetry Packet (64-bit)",
  totalBits: 64,
  bitOrder: "msb0",
  fields: [
    { name: "Sync", startBit: 0, length: 8, type: "hex", color: "#a855f7" },
    {
      name: "MsgType",
      startBit: 8,
      length: 4,
      type: "enum",
      enumMap: { "1": "HEARTBEAT", "2": "SENSOR", "3": "FAULT", "4": "CMD" },
      color: "#38bdf8",
    },
    { name: "SeqNum", startBit: 12, length: 12, type: "uint", color: "#22d3ee" },
    {
      name: "Temp_C",
      startBit: 24,
      length: 12,
      type: "int",
      scale: 0.1,
      offset: -40,
      unit: "°C",
      color: "#4ade80",
    },
    {
      name: "BusVolt",
      startBit: 36,
      length: 12,
      type: "uint",
      scale: 0.01,
      unit: "V",
      color: "#f59e0b",
    },
    { name: "Alert", startBit: 48, length: 1, type: "bool", color: "#f87171" },
    { name: "Reserved", startBit: 49, length: 15, type: "hex", color: "#64748b" },
  ],
};

export interface BitfieldPreset {
  id: string;
  label: string;
  hex: string;
  endian: "big" | "little";
  schema: BitfieldSchema;
}

export const BITFIELD_PRESETS: BitfieldPreset[] = [
  {
    id: "telemetry64",
    label: "Telemetry Stream (2 × 8B = 16B)",
    hex: "AA 20 01 25 8A F0 80 00  AA 10 02 28 0A D2 00 00",
    endian: "big",
    schema: DEFAULT_BITFIELD_SCHEMA,
  },
  {
    id: "fpga32",
    label: "FPGA Status Register (32-bit)",
    hex: "12 34 80 0A",
    endian: "big",
    schema: {
      name: "FPGA Status Register",
      totalBits: 32,
      bitOrder: "msb0",
      fields: [
        {
          name: "Mode",
          startBit: 0,
          length: 4,
          type: "enum",
          enumMap: { "0": "INIT", "1": "RUN", "2": "FAULT", "3": "TEST" },
          color: "#38bdf8",
        },
        {
          name: "Temp_C",
          startBit: 4,
          length: 12,
          type: "int",
          scale: 0.1,
          offset: -40,
          unit: "°C",
          color: "#4ade80",
        },
        { name: "OverVolt", startBit: 16, length: 1, type: "bool", color: "#f87171" },
        { name: "FaultCode", startBit: 20, length: 12, type: "hex", color: "#f59e0b" },
      ],
    },
  },
  {
    id: "spi16",
    label: "SPI Sensor Header (16-bit)",
    hex: "A5 3C",
    endian: "big",
    schema: {
      name: "SPI Sensor Header",
      totalBits: 16,
      bitOrder: "msb0",
      fields: [
        { name: "Write", startBit: 0, length: 1, type: "bool", color: "#f87171" },
        { name: "RegAddr", startBit: 1, length: 7, type: "hex", color: "#38bdf8" },
        { name: "DataLen", startBit: 8, length: 4, type: "uint", unit: "B", color: "#4ade80" },
        { name: "Flags", startBit: 12, length: 4, type: "hex", color: "#f59e0b" },
      ],
    },
  },
];

export function validateAndDecodeBitfields(
  bytes: number[],
  schema: BitfieldSchema,
  endian: "big" | "little"
): { decoded: DecodedBitfield[]; warnings: string[]; bitOwner: (string | null)[] } {
  const totalBits = Math.max(1, schema.totalBits);
  const warnings: string[] = [];
  const bitOwner: (string | null)[] = Array.from({ length: totalBits }, () => null);
  const bitColorOverlap = new Set<number>();

  // Pack bytes into BigInt (MSB = bit 0 in msb0 mode)
  const ordered = endian === "little" ? [...bytes].reverse() : bytes;
  let value = BigInt(0);
  for (const b of ordered) {
    value = (value << BigInt(8)) | BigInt(b & 0xff);
  }
  const bitCountAvailable = ordered.length * 8;
  // Normalize to totalBits width
  const widthMask = (BigInt(1) << BigInt(totalBits)) - BigInt(1);
  if (bitCountAvailable > totalBits) {
    value &= widthMask;
  } else if (bitCountAvailable < totalBits) {
    value = value << BigInt(totalBits - bitCountAvailable);
  }

  const decoded: DecodedBitfield[] = [];
  for (const def of schema.fields) {
    const bitIndices: number[] = [];
    let outOfBounds = false;
    let overlap = false;

    for (let i = 0; i < def.length; i++) {
      const msb0Pos =
        schema.bitOrder === "msb0"
          ? def.startBit + i
          : totalBits - 1 - (def.startBit + i);
      if (msb0Pos < 0 || msb0Pos >= totalBits) {
        outOfBounds = true;
      } else {
        bitIndices.push(msb0Pos);
        if (bitOwner[msb0Pos] !== null) {
          overlap = true;
          bitColorOverlap.add(msb0Pos);
        } else {
          bitOwner[msb0Pos] = def.color ?? "#38bdf8";
        }
      }
    }

    if (outOfBounds) warnings.push(`Field "${def.name}" extends outside ${totalBits}-bit register.`);
    if (overlap) warnings.push(`Field "${def.name}" overlaps another field.`);

    let raw = BigInt(0);
    if (schema.bitOrder === "msb0") {
      for (const pos of bitIndices) {
        const shift = BigInt(totalBits - 1 - pos);
        raw = (raw << BigInt(1)) | ((value >> shift) & BigInt(1));
      }
    } else {
      for (let i = bitIndices.length - 1; i >= 0; i--) {
        const pos = bitIndices[i];
        const shift = BigInt(totalBits - 1 - pos);
        raw = (raw << BigInt(1)) | ((value >> shift) & BigInt(1));
      }
    }

    const len = BigInt(Math.max(1, bitIndices.length));
    const scale = def.scale ?? 1;
    const offset = def.offset ?? 0;
    let displayValue = raw.toString(10);

    if (def.type === "bool") {
      displayValue = raw !== BigInt(0) ? "true (1)" : "false (0)";
    } else if (def.type === "hex") {
      const hexDigits = Math.ceil(bitIndices.length / 4);
      displayValue = `0x${raw.toString(16).toUpperCase().padStart(hexDigits, "0")}`;
    } else if (def.type === "enum") {
      const key = raw.toString(10);
      displayValue = def.enumMap?.[key] ? `${def.enumMap[key]} (${key})` : `Unknown (${key})`;
    } else if (def.type === "int") {
      const signBit = BigInt(1) << (len - BigInt(1));
      const signed = (raw & signBit) !== BigInt(0) ? raw - (BigInt(1) << len) : raw;
      const scaled = Number(signed) * scale + offset;
      displayValue = `${Number(scaled.toPrecision(7))}${def.unit ? ` ${def.unit}` : ""}`;
    } else if (def.type === "float32" && bitIndices.length === 32) {
      const ab = new ArrayBuffer(4);
      const dv = new DataView(ab);
      dv.setUint32(0, Number(raw & BigInt(0xffffffff)), false);
      const fv = dv.getFloat32(0, false);
      displayValue = `${Number.isFinite(fv) ? fv.toPrecision(6) : String(fv)}${def.unit ? ` ${def.unit}` : ""}`;
    } else {
      const scaled = Number(raw) * scale + offset;
      displayValue = `${Number(scaled.toPrecision(7))}${def.unit ? ` ${def.unit}` : ""}`;
    }

    decoded.push({
      def,
      rawUnsigned: raw,
      displayValue,
      bitIndices,
      overlap,
      outOfBounds,
    });
  }

  return { decoded, warnings, bitOwner };
}

// =========================================================================
// Checksum / CRC Utility (standard test vector "123456789")
// =========================================================================
export function computeXor8(bytes: number[]): number {
  let x = 0;
  for (const b of bytes) x ^= b & 0xff;
  return x & 0xff;
}

export function computeSum8(bytes: number[]): number {
  let s = 0;
  for (const b of bytes) s = (s + (b & 0xff)) & 0xff;
  return s;
}

/** CRC-8 (poly 0x07, init 0x00, no reflect) — "123456789" => 0xF4 */
export function computeCrc8(bytes: number[]): number {
  let crc = 0x00;
  for (const b of bytes) {
    crc ^= b & 0xff;
    for (let i = 0; i < 8; i++) {
      crc = (crc & 0x80) !== 0 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff;
    }
  }
  return crc;
}

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF, no reflect) — "123456789" => 0x29B1 */
export function computeCrc16CcittFalse(bytes: number[]): number {
  let crc = 0xffff;
  for (const b of bytes) {
    crc ^= (b & 0xff) << 8;
    for (let i = 0; i < 8; i++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

/** CRC-32 (IEEE 802.3, reflected poly 0xEDB88320) — "123456789" => 0xCBF43926 */
export function computeCrc32(bytes: number[]): number {
  let crc = 0xffffffff;
  for (const b of bytes) {
    crc ^= b & 0xff;
    for (let i = 0; i < 8; i++) {
      crc = (crc & 1) !== 0 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}
