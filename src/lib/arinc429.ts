export type ArincDataFormat = "BNR" | "BCD" | "DISC";

export interface ArincLabelInfo {
  octal: string;
  name: string;
  system: string;
  format: ArincDataFormat;
  unit?: string;
  resolution?: number;
  sigBits?: number;
  range?: string;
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
  { octal: "270", name: "ADC Discrete Status Word #1", system: "ADC / ADIRU", format: "DISC" },
  { octal: "271", name: "IRS Discrete Status Word", system: "IRS / ADIRU", format: "DISC" },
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

export function findArincLabel(octal: string): ArincLabelInfo | undefined {
  return LABEL_MAP.get(octal.padStart(3, "0"));
}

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

export function decodeBnrSigned(data19: number, sigBits: number, resolution: number): {
  signedInt: number;
  scaled: number;
} {
  // ARINC 429 BNR uses bit 29 (index 18 in data19) as sign bit (two's complement)
  // Significant bits occupy MSB side down; shift off unused LSB pad bits.
  const clampedBits = Math.max(1, Math.min(19, Math.round(sigBits)));
  const shift = 19 - clampedBits;
  const rawSigned = (data19 >>> shift) & ((1 << clampedBits) - 1);
  // Treat bit 29 as sign bit if data19 >= 2^18
  const isNeg = (data19 & 0x40000) !== 0;
  const signed19 = isNeg ? data19 - 0x80000 : data19;
  const signedInt = shift > 0 ? Math.trunc(signed19 / (1 << shift)) : signed19;
  void rawSigned;
  return {
    signedInt,
    scaled: signedInt * resolution,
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
