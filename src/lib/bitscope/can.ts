export type CanByteOrder = "intel" | "motorola";
export type CanValueType = "uint" | "int" | "float32" | "float64";

export interface CanSignalDef {
  name: string;
  startBit: number;
  length: number;
  byteOrder: CanByteOrder;
  valueType: CanValueType;
  factor: number;
  offset: number;
  unit?: string;
  color?: string;
  valueMap?: Record<string, string>;
}

export interface DbcMessage {
  id: number;
  isExtended: boolean;
  name: string;
  dlc: number;
  sender: string;
  signals: CanSignalDef[];
}

export const CAN_FD_VALID_LENGTHS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 16, 20, 24, 32, 48, 64] as const;

export function getCanFdDlc(byteCount: number): number {
  if (byteCount <= 8) return byteCount;
  if (byteCount <= 12) return 9;
  if (byteCount <= 16) return 10;
  if (byteCount <= 20) return 11;
  if (byteCount <= 24) return 12;
  if (byteCount <= 32) return 13;
  if (byteCount <= 48) return 14;
  return 15;
}

export function getSignalBitPositions(
  startBit: number,
  length: number,
  byteOrder: CanByteOrder,
  totalBytes: number
): number[] {
  const totalBits = totalBytes * 8;
  if (length < 1 || startBit < 0 || startBit >= totalBits) return [];
  const positions: number[] = [];

  if (byteOrder === "intel") {
    for (let i = 0; i < length; i++) {
      const bitIdx = startBit + i;
      if (bitIdx >= totalBits) break;
      positions.push(bitIdx);
    }
    return positions;
  }

  // Motorola (Big Endian — DBC sawtooth bit numbering, startBit is MSB)
  let current = startBit;
  for (let i = 0; i < length; i++) {
    if (current < 0 || current >= totalBits) break;
    positions.push(current);
    const bitInByte = current % 8;
    if (bitInByte === 0) {
      current += 15; // jump to MSB (bit 7) of next byte
    } else {
      current -= 1;
    }
  }
  return positions;
}

export interface ExtractedCanSignal {
  rawUnsigned: bigint;
  rawSigned: bigint;
  numericValue: number;
  physicalValue: number;
  enumLabel?: string;
  bitPositions: number[];
  msbBit: number | null;
  lsbBit: number | null;
}

export function extractCanSignal(bytes: number[], sig: CanSignalDef): ExtractedCanSignal {
  const positions = getSignalBitPositions(sig.startBit, sig.length, sig.byteOrder, bytes.length);
  if (positions.length === 0) {
    return {
      rawUnsigned: BigInt(0),
      rawSigned: BigInt(0),
      numericValue: 0,
      physicalValue: sig.offset,
      bitPositions: [],
      msbBit: null,
      lsbBit: null,
    };
  }

  let raw = BigInt(0);
  if (sig.byteOrder === "intel") {
    // positions[0] is LSB, positions[last] is MSB
    for (let i = 0; i < positions.length; i++) {
      const bIdx = Math.floor(positions[i] / 8);
      const bitInByte = positions[i] % 8;
      const bitVal = ((bytes[bIdx] ?? 0) >>> bitInByte) & 1;
      if (bitVal) raw |= BigInt(1) << BigInt(i);
    }
  } else {
    // positions[0] is MSB, positions[last] is LSB
    for (let i = 0; i < positions.length; i++) {
      const bIdx = Math.floor(positions[i] / 8);
      const bitInByte = positions[i] % 8;
      const bitVal = ((bytes[bIdx] ?? 0) >>> bitInByte) & 1;
      raw = (raw << BigInt(1)) | BigInt(bitVal);
    }
  }

  const actualLen = BigInt(positions.length);
  const signMask = BigInt(1) << (actualLen - BigInt(1));
  const rawSigned = (raw & signMask) !== BigInt(0) ? raw - (BigInt(1) << actualLen) : raw;

  let numericValue = Number(sig.valueType === "int" ? rawSigned : raw);
  if (sig.valueType === "float32" && positions.length === 32) {
    const ab = new ArrayBuffer(4);
    const dv = new DataView(ab);
    dv.setUint32(0, Number(raw & BigInt(0xffffffff)), false);
    numericValue = dv.getFloat32(0, false);
  } else if (sig.valueType === "float64" && positions.length === 64) {
    const ab = new ArrayBuffer(8);
    const dv = new DataView(ab);
    dv.setBigUint64(0, raw, false);
    numericValue = dv.getFloat64(0, false);
  }

  const physicalValue =
    sig.valueType === "float32" || sig.valueType === "float64"
      ? numericValue
      : numericValue * sig.factor + sig.offset;

  const enumLabel = sig.valueMap?.[raw.toString(10)];
  const msbBit = sig.byteOrder === "intel" ? positions[positions.length - 1] : positions[0];
  const lsbBit = sig.byteOrder === "intel" ? positions[0] : positions[positions.length - 1];

  return {
    rawUnsigned: raw,
    rawSigned,
    numericValue,
    physicalValue,
    enumLabel,
    bitPositions: positions,
    msbBit,
    lsbBit,
  };
}

const SIGNAL_PALETTE = [
  "#38bdf8",
  "#10b981",
  "#f59e0b",
  "#a855f7",
  "#f43f5e",
  "#22d3ee",
  "#84cc16",
  "#fb923c",
];

/** Pure client-side DBC parser supporting BO_, SG_, and VAL_ statements. */
export function parseDbcText(dbcText: string): DbcMessage[] {
  const messages: DbcMessage[] = [];
  const msgMap = new Map<number, DbcMessage>();
  let currentMsg: DbcMessage | null = null;

  const lines = dbcText.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // BO_ <id> <name>: <dlc> <sender>
    const boMatch = line.match(/^BO_\s+(\d+)\s+(\w+)\s*:\s*(\d+)\s+(\S+)/);
    if (boMatch) {
      const rawId = Number(boMatch[1]);
      const isExtended = (rawId & 0x80000000) !== 0;
      const id = isExtended ? (rawId & 0x1fffffff) >>> 0 : rawId >>> 0;
      const msg: DbcMessage = {
        id,
        isExtended,
        name: boMatch[2],
        dlc: Number(boMatch[3]),
        sender: boMatch[4],
        signals: [],
      };
      messages.push(msg);
      msgMap.set(id, msg);
      currentMsg = msg;
      continue;
    }

    // SG_ <name> : <start>|<len>@<order><sign> (<factor>,<offset>) [<min>|<max>] "<unit>" <receiver>
    const sgMatch = line.match(
      /^SG_\s+(\w+)(?:\s+M|\s+m\d+)?\s*:\s*(\d+)\|(\d+)@([01])([+-])\s+\(([^,]+),([^)]+)\)\s+\[[^\]]*\]\s+"([^"]*)"/
    );
    if (sgMatch && currentMsg) {
      const startBit = Number(sgMatch[2]);
      const length = Number(sgMatch[3]);
      const byteOrder: CanByteOrder = sgMatch[4] === "1" ? "intel" : "motorola";
      const valueType: CanValueType = sgMatch[5] === "-" ? "int" : "uint";
      const factor = Number(sgMatch[6]);
      const offset = Number(sgMatch[7]);
      const unit = sgMatch[8] || undefined;
      const color = SIGNAL_PALETTE[currentMsg.signals.length % SIGNAL_PALETTE.length];
      currentMsg.signals.push({
        name: sgMatch[1],
        startBit,
        length,
        byteOrder,
        valueType,
        factor: Number.isFinite(factor) ? factor : 1,
        offset: Number.isFinite(offset) ? offset : 0,
        unit,
        color,
      });
      continue;
    }

    // VAL_ <msgId> <sigName> 0 "Off" 1 "On" ;
    const valMatch = line.match(/^VAL_\s+(\d+)\s+(\w+)\s+(.+);$/);
    if (valMatch) {
      const rawId = Number(valMatch[1]);
      const id = (rawId & 0x80000000) !== 0 ? (rawId & 0x1fffffff) >>> 0 : rawId >>> 0;
      const msg = msgMap.get(id);
      const sig = msg?.signals.find((s) => s.name === valMatch[2]);
      if (sig) {
        const map: Record<string, string> = {};
        const pairRegex = /(-?\d+)\s+"([^"]*)"/g;
        let m: RegExpExecArray | null;
        while ((m = pairRegex.exec(valMatch[3])) !== null) {
          map[m[1]] = m[2];
        }
        sig.valueMap = map;
      }
    }
  }

  return messages;
}

export interface CanPreset {
  name: string;
  canId: string;
  isExtended: boolean;
  isFd: boolean;
  payload: string;
  signal: CanSignalDef;
}

export const CAN_PRESETS: CanPreset[] = [
  {
    name: "Engine RPM (Intel 16-bit)",
    canId: "0x0CF00400",
    isExtended: true,
    isFd: false,
    payload: "F0 7D 84 40 27 00 00 00",
    signal: {
      name: "EngineSpeed",
      startBit: 24,
      length: 16,
      byteOrder: "intel",
      valueType: "uint",
      factor: 0.125,
      offset: 0,
      unit: "rpm",
      color: "#38bdf8",
    },
  },
  {
    name: "Wheel Speed (Motorola 16-bit)",
    canId: "0x240",
    isExtended: false,
    isFd: false,
    payload: "1A 2C 00 00 00 00 00 00",
    signal: {
      name: "VehicleSpeed",
      startBit: 7,
      length: 16,
      byteOrder: "motorola",
      valueType: "uint",
      factor: 0.01,
      offset: 0,
      unit: "km/h",
      color: "#10b981",
    },
  },
  {
    name: "Steering Angle (Signed)",
    canId: "0x180",
    isExtended: false,
    isFd: false,
    payload: "CE FF 00 00 00 00 00 00",
    signal: {
      name: "SteeringAngle",
      startBit: 0,
      length: 16,
      byteOrder: "intel",
      valueType: "int",
      factor: 0.1,
      offset: 0,
      unit: "deg",
      color: "#f59e0b",
    },
  },
  {
    name: "CAN FD 16-Byte Sensor Frame",
    canId: "0x123",
    isExtended: false,
    isFd: true,
    payload: "00 00 80 3F 42 10 00 00 11 22 33 44 55 66 77 88",
    signal: {
      name: "BatteryTemp",
      startBit: 32,
      length: 16,
      byteOrder: "intel",
      valueType: "int",
      factor: 0.01,
      offset: -40,
      unit: "°C",
      color: "#a855f7",
    },
  },
];
