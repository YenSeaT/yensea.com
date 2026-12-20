export type ArincDataFormat = "BNR" | "BCD" | "DISC" | "MIXED";

export interface ArincPackedField {
  name: string;
  /** Inclusive ARINC MSB bit (1..32; standard data payload is 29..11, or include SDI 10..9 / SSM 31..30) */
  startBit: number;
  /** Number of bits downward from startBit */
  length: number;
  type: "uint" | "int" | "bool" | "enum" | "hex";
  scale?: number;
  offset?: number;
  unit?: string;
  enumMap?: Record<string, string>;
  color?: string;
  group?: string;
}

export interface ArincLabelInfo {
  octal: string;
  name: string;
  system: string;
  format: ArincDataFormat;
  unit?: string;
  resolution?: number;
  offset?: number;
  /** Inclusive ARINC MSB bit for BNR/BCD data (defaults to 29) */
  startBit?: number;
  sigBits?: number;
  range?: string;
  /** Optional named discrete bits (key = ARINC bit number "11".."29") */
  discBits?: Record<string, string>;
  /** Optional multi-field packed definitions (supports full bits 32..1) */
  fields?: ArincPackedField[];
  /** Optional custom SDI (bits 10..9) meaning overrides */
  sdiMap?: Record<string, string>;
  /** Optional custom SSM (bits 31..30) meaning overrides */
  ssmMap?: Record<string, string>;
  /** True for user-added or overridden custom ICD entries */
  isCustom?: boolean;
}

export const ARINC429_LABELS: ArincLabelInfo[] = [
  { octal: "010", name: "Present Position — Latitude (BCD)", system: "FMS / IRS", format: "BCD", unit: "deg/min", range: "±90°" },
  { octal: "011", name: "Present Position — Longitude (BCD)", system: "FMS / IRS", format: "BCD", unit: "deg/min", range: "±180°" },
  { octal: "012", name: "Ground Speed (BCD)", system: "FMS / IRS", format: "BCD", unit: "kt", range: "0–4095 kt" },
  { octal: "014", name: "Magnetic Heading (BCD)", system: "AHRS / IRS", format: "BCD", unit: "deg", range: "0–359.9°" },
  { octal: "100", name: "Selected Course", system: "EFIS / FCU", format: "BNR", unit: "deg", resolution: 0.010986328125, sigBits: 15, range: "±180°" },
  { octal: "101", name: "Selected Heading", system: "FCU / MCP", format: "BNR", unit: "deg", resolution: 0.010986328125, sigBits: 15, range: "±180°" },
  { octal: "102", name: "Selected Altitude", system: "FCU / MCP", format: "BNR", unit: "ft", resolution: 1, sigBits: 16, range: "0–65535 ft" },
  { octal: "103", name: "Selected Airspeed", system: "FCU / MCP", format: "BNR", unit: "kt", resolution: 0.25, sigBits: 11, range: "0–512 kt" },
  { octal: "104", name: "Selected Vertical Speed", system: "FCU / MCP", format: "BNR", unit: "fpm", resolution: 16, sigBits: 10, range: "±16384 fpm" },
  { octal: "173", name: "Localizer Deviation", system: "ILS / MMR", format: "BNR", unit: "DDM", resolution: 0.0002, sigBits: 11, range: "±0.4 DDM" },
  { octal: "174", name: "Glideslope Deviation", system: "ILS / MMR", format: "BNR", unit: "DDM", resolution: 0.0004, sigBits: 11, range: "±0.8 DDM" },
  { octal: "203", name: "Pressure Altitude (1013.25 hPa)", system: "ADC / ADIRU", format: "BNR", unit: "ft", resolution: 1, sigBits: 17, range: "±131072 ft" },
  { octal: "204", name: "Baro-Corrected Altitude #1", system: "ADC / ADIRU", format: "BNR", unit: "ft", resolution: 1, sigBits: 17, range: "±131072 ft" },
  { octal: "205", name: "Mach Number", system: "ADC / ADIRU", format: "BNR", unit: "Mach", resolution: 0.0000625, sigBits: 16, range: "0–4.096" },
  { octal: "206", name: "Computed Airspeed (CAS)", system: "ADC / ADIRU", format: "BNR", unit: "kt", resolution: 0.0625, sigBits: 14, range: "0–1024 kt" },
  { octal: "210", name: "True Airspeed (TAS)", system: "ADC / ADIRU", format: "BNR", unit: "kt", resolution: 0.0625, sigBits: 15, range: "0–2048 kt" },
  { octal: "211", name: "Total Air Temperature (TAT)", system: "ADC / ADIRU", format: "BNR", unit: "°C", resolution: 0.25, sigBits: 11, range: "±512 °C" },
  { octal: "212", name: "Altitude Rate (Vertical Speed)", system: "ADC / ADIRU", format: "BNR", unit: "fpm", resolution: 16, sigBits: 11, range: "±32768 fpm" },
  { octal: "213", name: "Static Air Temperature (SAT)", system: "ADC / ADIRU", format: "BNR", unit: "°C", resolution: 0.25, sigBits: 11, range: "±512 °C" },
  { octal: "220", name: "Baro-Corrected Altitude #2", system: "ADC / ADIRU", format: "BNR", unit: "ft", resolution: 1, sigBits: 17, range: "±131072 ft" },
  { octal: "235", name: "Baro Correction (hPa)", system: "ADC / ADIRU", format: "BCD", unit: "hPa", range: "745.0–1100.0" },
  { octal: "241", name: "Angle of Attack (AOA)", system: "ADC / ADIRU", format: "BNR", unit: "deg", resolution: 0.0439453125, sigBits: 12, range: "±180°" },
  {
    octal: "270",
    name: "ADC Discrete Status Word #1",
    system: "ADC / ADIRU",
    format: "DISC",
    discBits: {
      "11": "AIR_DATA_FAIL",
      "12": "TAT_PROBE_HEAT",
      "13": "AOA_VANE_HEAT",
      "14": "ICED_MODE",
      "15": "LOW_SPEED_WARN",
      "16": "OVERSPEED_WARN",
      "17": "WOW_ON_GND",
    },
  },
  {
    octal: "271",
    name: "IRS Discrete Status Word",
    system: "IRS / ADIRU",
    format: "DISC",
    discBits: {
      "11": "ALIGN_COMPLETE",
      "12": "NAV_MODE",
      "13": "ATT_ONLY",
      "14": "EXCESS_MOTION",
      "15": "NO_PRESENT_POS",
      "16": "BATT_PWR_ON",
    },
  },
  {
    octal: "274",
    name: "Packed Flight Control Status",
    system: "FCS / PRIM",
    format: "MIXED",
    sdiMap: { "0": "All/Broadcast", "1": "PRIM-1", "2": "PRIM-2", "3": "PRIM-3" },
    fields: [
      {
        name: "Mode",
        startBit: 29,
        length: 3,
        type: "enum",
        enumMap: { "0": "INIT", "1": "NORM", "2": "ALTN", "3": "DIR", "4": "FAIL" },
        color: "#38bdf8",
        group: "Control",
      },
      {
        name: "Temp_C",
        startBit: 26,
        length: 8,
        type: "int",
        scale: 0.5,
        unit: "°C",
        color: "#4ade80",
        group: "Health",
      },
      {
        name: "Channel",
        startBit: 18,
        length: 3,
        type: "uint",
        unit: "ch",
        color: "#22d3ee",
        group: "Control",
      },
      {
        name: "WOW_OnGnd",
        startBit: 15,
        length: 1,
        type: "bool",
        color: "#f87171",
        group: "Status",
      },
      {
        name: "FaultFlags",
        startBit: 14,
        length: 4,
        type: "hex",
        color: "#f59e0b",
        group: "Health",
      },
    ],
  },
  { octal: "310", name: "Present Position — Latitude (BNR)", system: "IRS / ADIRU", format: "BNR", unit: "deg", resolution: 0.000171661376953125, sigBits: 19, range: "±90°" },
  { octal: "311", name: "Present Position — Longitude (BNR)", system: "IRS / ADIRU", format: "BNR", unit: "deg", resolution: 0.000171661376953125, sigBits: 19, range: "±180°" },
  { octal: "312", name: "Ground Speed (BNR)", system: "IRS / ADIRU", format: "BNR", unit: "kt", resolution: 0.125, sigBits: 15, range: "0–4096 kt" },
  { octal: "313", name: "Track Angle — True", system: "IRS / ADIRU", format: "BNR", unit: "deg", resolution: 0.010986328125, sigBits: 15, range: "±180°" },
  { octal: "314", name: "True Heading", system: "IRS / ADIRU", format: "BNR", unit: "deg", resolution: 0.010986328125, sigBits: 15, range: "±180°" },
  { octal: "315", name: "Wind Speed", system: "IRS / ADIRU", format: "BNR", unit: "kt", resolution: 0.125, sigBits: 12, range: "0–512 kt" },
  { octal: "316", name: "Wind Direction — True", system: "IRS / ADIRU", format: "BNR", unit: "deg", resolution: 0.0439453125, sigBits: 12, range: "±180°" },
  { octal: "320", name: "Magnetic Heading", system: "IRS / AHRS", format: "BNR", unit: "deg", resolution: 0.010986328125, sigBits: 15, range: "±180°" },
  { octal: "324", name: "Pitch Angle", system: "IRS / AHRS", format: "BNR", unit: "deg", resolution: 0.010986328125, sigBits: 14, range: "±180°" },
  { octal: "325", name: "Roll Angle", system: "IRS / AHRS", format: "BNR", unit: "deg", resolution: 0.010986328125, sigBits: 14, range: "±180°" },
  { octal: "326", name: "Body Pitch Rate", system: "IRS / AHRS", format: "BNR", unit: "deg/s", resolution: 0.015625, sigBits: 13, range: "±128 deg/s" },
  { octal: "327", name: "Body Roll Rate", system: "IRS / AHRS", format: "BNR", unit: "deg/s", resolution: 0.015625, sigBits: 13, range: "±128 deg/s" },
  { octal: "330", name: "Body Yaw Rate", system: "IRS / AHRS", format: "BNR", unit: "deg/s", resolution: 0.015625, sigBits: 13, range: "±128 deg/s" },
  { octal: "331", name: "Body Longitudinal Acceleration", system: "IRS / ADIRU", format: "BNR", unit: "g", resolution: 0.0009765625, sigBits: 12, range: "±4 g" },
  { octal: "332", name: "Body Lateral Acceleration", system: "IRS / ADIRU", format: "BNR", unit: "g", resolution: 0.0009765625, sigBits: 12, range: "±4 g" },
  { octal: "333", name: "Body Normal Acceleration", system: "IRS / ADIRU", format: "BNR", unit: "g", resolution: 0.0009765625, sigBits: 12, range: "±4 g" },
  { octal: "346", name: "N1 Engine Speed", system: "FADEC / EEC", format: "BNR", unit: "%", resolution: 0.03125, sigBits: 12, range: "0–128 %" },
  { octal: "345", name: "Exhaust Gas Temp (EGT)", system: "FADEC / EEC", format: "BNR", unit: "°C", resolution: 0.5, sigBits: 12, range: "0–2048 °C" },
  { octal: "365", name: "Fuel Flow", system: "FADEC / EEC", format: "BNR", unit: "kg/h", resolution: 1, sigBits: 14, range: "0–16384 kg/h" },
  { octal: "377", name: "Equipment ID", system: "System", format: "DISC" },
];

const LABEL_MAP = new Map<string, ArincLabelInfo>(ARINC429_LABELS.map((l) => [l.octal, l]));

export function findArincLabel(
  octal: string,
  customMap?: Map<string, ArincLabelInfo>
): ArincLabelInfo | undefined {
  const key = octal.padStart(3, "0");
  return customMap?.get(key) ?? LABEL_MAP.get(key);
}

export function formatDiscBitsInput(discBits?: Record<string, string>): string {
  if (!discBits) return "";
  return Object.entries(discBits)
    .map(([k, v]) => `${k}:${v}`)
    .join(", ");
}

export function parseDiscBitsInput(raw: string): Record<string, string> | undefined {
  const map: Record<string, string> = {};
  for (const part of raw.split(",")) {
    const idx = part.indexOf(":");
    if (idx <= 0) continue;
    const bit = part.slice(0, idx).trim();
    const label = part.slice(idx + 1).trim();
    if (/^\d+$/.test(bit) && label) map[bit] = label;
  }
  return Object.keys(map).length > 0 ? map : undefined;
}

export function parseArincIcdCsv(csvText: string): ArincLabelInfo[] {
  const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return [];
  const startIdx = lines[0].toLowerCase().includes("octal") ? 1 : 0;
  const out: ArincLabelInfo[] = [];
  for (let i = startIdx; i < lines.length; i++) {
    const cols = lines[i].split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    const octal = (cols[0] ?? "").padStart(3, "0");
    if (!/^[0-7]{3}$/.test(octal)) continue;
    const name = cols[1] || `Label ${octal}`;
    const system = cols[2] || "Custom";
    const fmtRaw = (cols[3] || "BNR").toUpperCase();
    const format: ArincDataFormat =
      fmtRaw === "BCD" ? "BCD" : fmtRaw === "DISC" ? "DISC" : "BNR";
    const sigBits = cols[4] ? Number(cols[4]) : undefined;
    const resolution = cols[5] ? Number(cols[5]) : undefined;
    const unit = cols[6] || undefined;
    const range = cols[7] || undefined;
    const discBits = cols[8] ? parseDiscBitsInput(cols[8].replace(/;/g, ",")) : undefined;
    out.push({
      octal,
      name,
      system,
      format,
      sigBits: sigBits && Number.isFinite(sigBits) ? sigBits : undefined,
      resolution: resolution && Number.isFinite(resolution) ? resolution : undefined,
      unit,
      range,
      discBits,
      isCustom: true,
    });
  }
  return out;
}

export function exportArincIcdCsv(labels: ArincLabelInfo[]): string {
  const header = "octal,name,system,format,sigBits,resolution,unit,range,discBits";
  const rows = labels.map((l) => {
    const discStr = l.discBits
      ? Object.entries(l.discBits)
          .map(([k, v]) => `${k}:${v}`)
          .join(";")
      : "";
    return [
      l.octal,
      l.name,
      l.system,
      l.format,
      l.sigBits ?? "",
      l.resolution ?? "",
      l.unit ?? "",
      l.range ?? "",
      discStr,
    ]
      .map((c) => `"${String(c).replace(/"/g, '""')}"`)
      .join(",");
  });
  return [header, ...rows].join("\n");
}

export const ARINC_ICD_AI_PROMPT = `Convert the following ARINC 429 ICD table into a valid JSON array for BitScope (yensea.com/tools/bitscope/).

Rules:
- Output ONLY valid JSON array matching:
  [
    {
      "octal": "203",
      "name": "Pressure Altitude",
      "system": "ADC / ADIRU",
      "format": "BNR",
      "sigBits": 17,
      "resolution": 1,
      "unit": "ft",
      "range": "±131072 ft"
    },
    {
      "octal": "270",
      "name": "ADC Discrete Status Word",
      "system": "ADC / ADIRU",
      "format": "DISC",
      "discBits": { "11": "AIR_DATA_FAIL", "17": "WOW_ON_GND" }
    }
  ]
- "format" must be "BNR", "BCD", or "DISC".
- "octal" must be a 3-digit octal string ("000" to "377").
- For "DISC" labels, map ARINC bit numbers ("11" to "29") inside "discBits".

Here is my ARINC 429 ICD:
<<< PASTE YOUR ARINC 429 ICD TABLE HERE >>>`;

export function reverse8Bits(n: number): number {
  let res = 0;
  for (let i = 0; i < 8; i++) {
    res = (res << 1) | ((n >> i) & 1);
  }
  return res & 0xff;
}

export function parseHexWord(rawInput: string): number | null {
  const cleaned = rawInput.trim().replace(/^0x/i, "").replace(/[\s_]+/g, "");
  if (!/^[0-9a-fA-F]{1,8}$/.test(cleaned)) return null;
  return parseInt(cleaned, 16) >>> 0;
}

export function formatHexWord(word: number): string {
  return `0x${(word >>> 0).toString(16).toUpperCase().padStart(8, "0")}`;
}

export function countOnes32(word: number): number {
  let ones = 0;
  const u = word >>> 0;
  for (let i = 0; i < 32; i++) {
    if ((u >>> i) & 1) ones++;
  }
  return ones;
}

export function fixOddParity(word: number): number {
  const withoutParity = (word >>> 0) & 0x7fffffff;
  const ones = countOnes32(withoutParity);
  // Set bit 32 so total count of 1-bits is odd
  return ones % 2 === 0 ? (withoutParity | 0x80000000) >>> 0 : withoutParity >>> 0;
}

export interface BcdDecoded {
  digits: string;
  valid: boolean;
  sign: "+" | "-" | "NCD/Test";
}

export function decodeBcd19(data19: number, ssm: number): BcdDecoded {
  // Bits 29..11 (19 bits): 3-bit MSB digit (0..7) + four 4-bit nibbles (0..9)
  const d4 = (data19 >>> 16) & 0x7;
  const d3 = (data19 >>> 12) & 0xf;
  const d2 = (data19 >>> 8) & 0xf;
  const d1 = (data19 >>> 4) & 0xf;
  const d0 = data19 & 0xf;
  const valid = d3 <= 9 && d2 <= 9 && d1 <= 9 && d0 <= 9;
  const sign: BcdDecoded["sign"] = ssm === 0 ? "+" : ssm === 3 ? "-" : "NCD/Test";
  return {
    digits: `${d4}${d3.toString(10)}${d2.toString(10)}${d1.toString(10)}${d0.toString(10)}`,
    valid,
    sign,
  };
}

export function decodeBnrSigned(
  data19: number,
  sigBits: number,
  resolution: number,
  msbBit = 29,
  offset = 0
): {
  signedInt: number;
  scaled: number;
} {
  // Support custom MSB bit (11..29) and configurable significant length (1..19).
  const clampedMsb = Math.max(11, Math.min(29, Math.round(msbBit)));
  const maxLen = clampedMsb - 10;
  const clampedBits = Math.max(1, Math.min(maxLen, Math.round(sigBits)));
  const lsbIdx = Math.max(0, clampedMsb - 11 - clampedBits + 1);
  const mask = (1 << clampedBits) - 1;
  const raw = (data19 >>> lsbIdx) & mask;
  const signBit = 1 << (clampedBits - 1);
  const signedInt = (raw & signBit) !== 0 ? raw - (1 << clampedBits) : raw;
  return {
    signedInt,
    scaled: signedInt * resolution + offset,
  };
}

export function encodeBnrData19(value: number, sigBits: number, resolution: number): number {
  const clampedBits = Math.max(1, Math.min(19, Math.round(sigBits)));
  const shift = 19 - clampedBits;
  const maxSigned = (1 << (clampedBits - 1)) - 1;
  const minSigned = -(1 << (clampedBits - 1));
  const res = resolution > 0 ? resolution : 1;
  const q = Math.max(minSigned, Math.min(maxSigned, Math.round(value / res)));
  const shifted = (q << shift) & 0x7ffff;
  return shifted >>> 0;
}

export function encodeArinc429(params: {
  labelOctal: string;
  sdi: number;
  ssm: number;
  data19: number;
  autoOddParity: boolean;
  parityBit?: number;
}): number | null {
  const cleanedLabel = params.labelOctal.trim();
  if (!/^[0-7]{1,3}$/.test(cleanedLabel)) return null;
  const labelNum = parseInt(cleanedLabel, 8);
  if (labelNum > 0xff) return null;
  const rawLabelByte = reverse8Bits(labelNum);
  const sdi = (params.sdi & 0x3) >>> 0;
  const ssm = (params.ssm & 0x3) >>> 0;
  const data19 = (params.data19 & 0x7ffff) >>> 0;

  let word = ((ssm << 29) | (data19 << 10) | (sdi << 8) | rawLabelByte) >>> 0;
  if (params.autoOddParity) {
    word = fixOddParity(word);
  } else if (params.parityBit === 1) {
    word = (word | 0x80000000) >>> 0;
  }
  return word >>> 0;
}

export interface DecodedArinc429 {
  word: number;
  hex: string;
  binary32: string;
  parityBit: number;
  oddParityValid: boolean;
  ssm: number;
  ssmShort: string;
  ssmDesc: string;
  data19: number;
  sdi: number;
  rawLabelOctal: string;
  arincLabelOctal: string;
  labelInfo: ArincLabelInfo | undefined;
  bcd: BcdDecoded;
  floatVal: number;
}

export const SSM_MEANINGS: Record<number, { short: string; desc: string }> = {
  0: { short: "FW / +", desc: "00 — Failure Warning (BNR) / Plus, North, East (BCD)" },
  1: { short: "NCD", desc: "01 — No Computed Data (NCD)" },
  2: { short: "FT", desc: "10 — Functional Test" },
  3: { short: "NO / -", desc: "11 — Normal Operation (BNR) / Minus, South, West (BCD)" },
};

export function decodeArinc429(wordInput: number): DecodedArinc429 {
  const word = wordInput >>> 0;
  const binary32 = word.toString(2).padStart(32, "0");
  const parityBit = (word >>> 31) & 1;
  const ssm = (word >>> 29) & 0x3;
  const data19 = (word >>> 10) & 0x7ffff;
  const sdi = (word >>> 8) & 0x3;
  const rawLabel = word & 0xff;
  const arincLabel = reverse8Bits(rawLabel);
  const arincLabelOctal = arincLabel.toString(8).padStart(3, "0");
  const oddParityValid = countOnes32(word) % 2 === 1;

  const buf = new ArrayBuffer(4);
  const view = new DataView(buf);
  view.setUint32(0, word, false);
  const floatVal = view.getFloat32(0, false);

  return {
    word,
    hex: formatHexWord(word),
    binary32,
    parityBit,
    oddParityValid,
    ssm,
    ssmShort: SSM_MEANINGS[ssm].short,
    ssmDesc: SSM_MEANINGS[ssm].desc,
    data19,
    sdi,
    rawLabelOctal: rawLabel.toString(8).padStart(3, "0"),
    arincLabelOctal,
    labelInfo: findArincLabel(arincLabelOctal),
    bcd: decodeBcd19(data19, ssm),
    floatVal,
  };
}

export interface ArincPreset {
  label: string;
  hex: string;
  note: string;
}

export function decodeArincMixedFields(
  wordOrData19: number,
  fields: ArincPackedField[],
  isFullWord32 = false
): { field: ArincPackedField; raw: number; value: string }[] {
  const fullWord = isFullWord32 ? wordOrData19 >>> 0 : ((wordOrData19 & 0x7ffff) << 10) >>> 0;
  return fields.map((field) => {
    const startBit = Math.max(1, Math.min(32, Math.round(field.startBit)));
    const len = Math.max(1, Math.min(startBit, Math.round(field.length)));
    const lsbPos = startBit - len; // 0-based shift from Bit 1
    const mask = len >= 32 ? 0xffffffff : ((1 << len) - 1) >>> 0;
    const raw = ((fullWord >>> lsbPos) & mask) >>> 0;
    let value = String(raw);
    if (field.type === "bool") {
      value = raw ? "true (1)" : "false (0)";
    } else if (field.type === "hex") {
      value = `0x${raw.toString(16).toUpperCase().padStart(Math.ceil(len / 4), "0")}`;
    } else if (field.type === "enum") {
      value = field.enumMap?.[String(raw)]
        ? `${field.enumMap[String(raw)]} (${raw})`
        : `Unknown (${raw})`;
    } else if (field.type === "int") {
      const signBit = (1 << (len - 1)) >>> 0;
      const signed = (raw & signBit) !== 0 ? raw - 2 ** len : raw;
      const scaled = signed * (field.scale ?? 1) + (field.offset ?? 0);
      value = `${Number(scaled.toPrecision(6))}${field.unit ? ` ${field.unit}` : ""}`;
    } else {
      const scaled = raw * (field.scale ?? 1) + (field.offset ?? 0);
      value = `${Number(scaled.toPrecision(6))}${field.unit ? ` ${field.unit}` : ""}`;
    }
    return { field, raw, value };
  });
}

export const ARINC429_PRESETS: ArincPreset[] = [
  {
    label: "203 · Pressure Alt (35,000 ft)",
    hex: formatHexWord(
      encodeArinc429({
        labelOctal: "203",
        sdi: 1,
        ssm: 3,
        data19: encodeBnrData19(35000, 17, 1),
        autoOddParity: true,
      })!
    ),
    note: "BNR, 1 ft/LSB, Normal Op",
  },
  {
    label: "205 · Mach 0.78",
    hex: formatHexWord(
      encodeArinc429({
        labelOctal: "205",
        sdi: 1,
        ssm: 3,
        data19: encodeBnrData19(0.78, 16, 0.0000625),
        autoOddParity: true,
      })!
    ),
    note: "BNR, 0.0000625/LSB",
  },
  {
    label: "206 · Airspeed 280 kt",
    hex: formatHexWord(
      encodeArinc429({
        labelOctal: "206",
        sdi: 0,
        ssm: 3,
        data19: encodeBnrData19(280, 14, 0.0625),
        autoOddParity: true,
      })!
    ),
    note: "BNR, 0.0625 kt/LSB",
  },
  {
    label: "320 · Mag Heading 142.5°",
    hex: formatHexWord(
      encodeArinc429({
        labelOctal: "320",
        sdi: 2,
        ssm: 3,
        data19: encodeBnrData19(142.5, 15, 0.010986328125),
        autoOddParity: true,
      })!
    ),
    note: "BNR, 180/16384 deg/LSB",
  },
  {
    label: "324 · Pitch Angle +2.5°",
    hex: formatHexWord(
      encodeArinc429({
        labelOctal: "324",
        sdi: 1,
        ssm: 3,
        data19: encodeBnrData19(2.5, 14, 0.010986328125),
        autoOddParity: true,
      })!
    ),
    note: "BNR, signed pitch",
  },
  {
    label: "325 · Roll Angle -15.0°",
    hex: formatHexWord(
      encodeArinc429({
        labelOctal: "325",
        sdi: 1,
        ssm: 3,
        data19: encodeBnrData19(-15.0, 14, 0.010986328125),
        autoOddParity: true,
      })!
    ),
    note: "BNR, negative 2's comp",
  },
  {
    label: "012 · Ground Speed (BCD 485 kt)",
    hex: formatHexWord(
      encodeArinc429({
        labelOctal: "012",
        sdi: 0,
        ssm: 0,
        data19: (0 << 16) | (0 << 12) | (4 << 8) | (8 << 4) | 5,
        autoOddParity: true,
      })!
    ),
    note: "BCD, 485 kt",
  },
  {
    label: "274 · Packed Status (Mixed Fields)",
    hex: formatHexWord(
      encodeArinc429({
        labelOctal: "274",
        sdi: 1,
        ssm: 3,
        // Mode=1 (NORM)@29..27, Temp=+25.0C (50)@26..19, Ch=2@18..16, WOW=1@15, Fault=0x3@14..11
        data19: (1 << 16) | (50 << 8) | (2 << 5) | (1 << 4) | 0x3,
        autoOddParity: true,
      })!
    ),
    note: "MIXED: enum + int + uint + bool + hex",
  },
];

export const SAMPLE_BATCH_WORDS = ARINC429_PRESETS.map((p) => p.hex).join("\n");

export function parseBatchWords(text: string): DecodedArinc429[] {
  const tokens = text
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const results: DecodedArinc429[] = [];
  for (const tok of tokens) {
    const w = parseHexWord(tok);
    if (w !== null) results.push(decodeArinc429(w));
  }
  return results;
}
