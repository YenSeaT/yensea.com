export const UDS_SERVICES: Record<number, string> = {
  0x10: "DiagnosticSessionControl",
  0x11: "ECUReset",
  0x14: "ClearDiagnosticInformation",
  0x19: "ReadDTCInformation",
  0x22: "ReadDataByIdentifier",
  0x23: "ReadMemoryByAddress",
  0x24: "ReadScalingDataByIdentifier",
  0x27: "SecurityAccess",
  0x28: "CommunicationControl",
  0x2c: "DynamicallyDefineDataIdentifier",
  0x2e: "WriteDataByIdentifier",
  0x31: "RoutineControl",
  0x34: "RequestDownload",
  0x35: "RequestUpload",
  0x36: "TransferData",
  0x37: "RequestTransferExit",
  0x3d: "WriteMemoryByAddress",
  0x3e: "TesterPresent",
  0x85: "ControlDTCSetting",
};

export const UDS_NRC: Record<number, string> = {
  0x10: "General Reject",
  0x11: "Service Not Supported",
  0x12: "Sub-Function Not Supported",
  0x13: "Incorrect Message Length Or Invalid Format",
  0x14: "Response Too Long",
  0x21: "Busy Repeat Request",
  0x22: "Conditions Not Correct",
  0x24: "Request Sequence Error",
  0x25: "No Response From Subnet Component",
  0x26: "Failure Prevents Execution Of Requested Action",
  0x31: "Request Out Of Range",
  0x33: "Security Access Denied",
  0x35: "Invalid Key",
  0x36: "Exceeded Number Of Attempts",
  0x37: "Required Time Delay Not Expired",
  0x70: "Upload/Download Not Accepted",
  0x71: "Transfer Data Suspended",
  0x72: "General Programming Failure",
  0x73: "Wrong Block Sequence Counter",
  0x78: "Request Correctly Received — Response Pending",
  0x7e: "Sub-Function Not Supported In Active Session",
  0x7f: "Service Not Supported In Active Session",
};

export const UDS_DIDS: Record<number, string> = {
  0xf186: "Active Diagnostic Session",
  0xf187: "Vehicle Manufacturer Spare Part Number",
  0xf188: "Vehicle Manufacturer ECU Software Number",
  0xf189: "Vehicle Manufacturer ECU Software Version",
  0xf18a: "System Supplier Identifier",
  0xf18b: "ECU Manufacturing Date",
  0xf18c: "ECU Serial Number",
  0xf190: "Vehicle Identification Number (VIN)",
  0xf195: "System Supplier ECU Software Version",
  0xf197: "System Name Or Engine Type",
};

const SUBFUNC_SERVICES = new Set([0x10, 0x11, 0x19, 0x27, 0x28, 0x31, 0x3e, 0x85]);

export interface DecodedDtc {
  code: string;
  rawHex: string;
  statusByte: number;
  flags: string[];
}

export function decodeDtc3Bytes(b0: number, b1: number, b2: number, statusByte = 0): DecodedDtc {
  const prefixIdx = (b0 >>> 6) & 0x3;
  const prefix = ["P", "C", "B", "U"][prefixIdx];
  const d1 = ((b0 >>> 4) & 0x3).toString(16).toUpperCase();
  const d2 = (b0 & 0xf).toString(16).toUpperCase();
  const d3 = b1.toString(16).toUpperCase().padStart(2, "0");
  const d4 = b2.toString(16).toUpperCase().padStart(2, "0");
  const flags: string[] = [];
  if (statusByte & 0x01) flags.push("TestFailed");
  if (statusByte & 0x02) flags.push("TestFailedThisOperationCycle");
  if (statusByte & 0x04) flags.push("PendingDTC");
  if (statusByte & 0x08) flags.push("ConfirmedDTC");
  if (statusByte & 0x10) flags.push("TestNotCompletedSinceLastClear");
  if (statusByte & 0x20) flags.push("TestFailedSinceLastClear");
  if (statusByte & 0x40) flags.push("TestNotCompletedThisOperationCycle");
  if (statusByte & 0x80) flags.push("WarningIndicatorRequested");
  return {
    code: `${prefix}${d1}${d2}${d3}-${d4}`,
    rawHex: [b0, b1, b2].map((b) => b.toString(16).toUpperCase().padStart(2, "0")).join(" "),
    statusByte,
    flags,
  };
}

export interface DecodedUdsFrame {
  frameType: "request" | "positive" | "negative" | "unknown";
  isoTpStripped: boolean;
  bytes: number[];
  sid: number | null;
  originSid: number | null;
  serviceName: string;
  subFunction: number | null;
  suppressPositiveResponse: boolean;
  nrc: number | null;
  nrcDesc: string | null;
  did: number | null;
  didName: string | null;
  payloadBytes: number[];
  dtcs: DecodedDtc[];
}

export function decodeUdsFrame(rawBytes: number[], stripIsoTpSf = false): DecodedUdsFrame {
  let bytes = rawBytes.map((b) => b & 0xff);
  let isoTpStripped = false;
  if (stripIsoTpSf && bytes.length >= 2 && (bytes[0] & 0xf0) === 0x00) {
    const sfLen = bytes[0] & 0x0f;
    if (sfLen > 0 && sfLen <= bytes.length - 1) {
      bytes = bytes.slice(1, 1 + sfLen);
      isoTpStripped = true;
    }
  }

  if (bytes.length === 0) {
    return {
      frameType: "unknown",
      isoTpStripped,
      bytes,
      sid: null,
      originSid: null,
      serviceName: "Empty",
      subFunction: null,
      suppressPositiveResponse: false,
      nrc: null,
      nrcDesc: null,
      did: null,
      didName: null,
      payloadBytes: [],
      dtcs: [],
    };
  }

  const b0 = bytes[0];

  // Negative Response: 0x7F [Request SID] [NRC]
  if (b0 === 0x7f) {
    const rejSid = bytes[1] ?? null;
    const nrc = bytes[2] ?? null;
    return {
      frameType: "negative",
      isoTpStripped,
      bytes,
      sid: 0x7f,
      originSid: rejSid,
      serviceName: rejSid !== null ? (UDS_SERVICES[rejSid] ?? `Unknown Service (0x${rejSid.toString(16).toUpperCase()})`) : "Negative Response",
      subFunction: null,
      suppressPositiveResponse: false,
      nrc,
      nrcDesc: nrc !== null ? (UDS_NRC[nrc] ?? "Vendor-Specific / Unknown NRC") : null,
      did: null,
      didName: null,
      payloadBytes: bytes.slice(3),
      dtcs: [],
    };
  }

  // Positive Response: SID + 0x40
  const isPos = b0 >= 0x50 && b0 - 0x40 in UDS_SERVICES;
  const isReq = b0 in UDS_SERVICES;
  const frameType: DecodedUdsFrame["frameType"] = isPos
    ? "positive"
    : isReq
      ? "request"
      : "unknown";
  const originSid = isPos ? b0 - 0x40 : b0;
  const serviceName = UDS_SERVICES[originSid] ?? `Unknown Service (0x${b0.toString(16).toUpperCase()})`;

  let subFunction: number | null = null;
  let suppressPositiveResponse = false;
  let did: number | null = null;
  let didName: string | null = null;
  let payloadBytes = bytes.slice(1);
  const dtcs: DecodedDtc[] = [];

  if (SUBFUNC_SERVICES.has(originSid) && bytes.length >= 2) {
    const rawSub = bytes[1];
    suppressPositiveResponse = frameType === "request" && (rawSub & 0x80) !== 0;
    subFunction = suppressPositiveResponse ? rawSub & 0x7f : rawSub;
    payloadBytes = bytes.slice(2);
  }

  if ((originSid === 0x22 || originSid === 0x2e) && bytes.length >= 3) {
    did = (bytes[1] << 8) | bytes[2];
    didName = UDS_DIDS[did] ?? null;
    payloadBytes = bytes.slice(3);
  }

  // ReadDTCInformation (0x59 0x02 <mask> [DTC_H DTC_M DTC_L Status]*)
  if (originSid === 0x19 && frameType === "positive" && bytes.length >= 7) {
    const start = subFunction === 0x02 || subFunction === 0x0a ? 3 : 2;
    for (let i = start; i + 3 < bytes.length; i += 4) {
      dtcs.push(decodeDtc3Bytes(bytes[i], bytes[i + 1], bytes[i + 2], bytes[i + 3]));
    }
  }

  return {
    frameType,
    isoTpStripped,
    bytes,
    sid: b0,
    originSid,
    serviceName,
    subFunction,
    suppressPositiveResponse,
    nrc: null,
    nrcDesc: null,
    did,
    didName,
    payloadBytes,
    dtcs,
  };
}

export const UDS_PRESETS = [
  { label: "Read VIN Response (62 F1 90)", hex: "62 F1 90 57 42 41 31 32 33 34 35 36 37 38 39 30 31 32 33" },
  { label: "Read DID Request (22 F1 90)", hex: "22 F1 90" },
  { label: "Negative Response (7F 22 31)", hex: "7F 22 31" },
  { label: "TesterPresent SPR (3E 80)", hex: "3E 80" },
  { label: "ReadDTC Response (59 02)", hex: "59 02 FF 03 00 11 09 C0 10 00 2F" },
  { label: "ISO-TP SF Read Session (03 22 F1 86)", hex: "03 22 F1 86" },
];
