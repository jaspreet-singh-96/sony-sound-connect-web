/**
 * Sony Tandem V2 (RFCOMM / SPP) Framing & NcAsm Protocol Codec
 * Reference: notes/sony-anc-protocol.md (WF-1000XM5)
 */

export const RFCOMM_UUID_V2 = '956c7b26-d49a-4ba8-b03f-b17d393cb6e2';
export const RFCOMM_UUID_V1 = '96cc203e-5068-46ad-b32d-e316f5e069ba';
export const ALLOWED_SERVICE_CLASS_IDS = [RFCOMM_UUID_V2, RFCOMM_UUID_V1];

export const START_MARKER = 0x3e;
export const END_MARKER = 0x3c;
export const ESCAPE_BYTE = 0x3d;

export const DataType = Object.freeze({
  DATA: 0x00,
  ACK: 0x01,
  DATA_MDR: 0x0c,
  DATA_COMMON: 0x0d,
  DATA_MDR_NO2: 0x0e,
  SHOT_MDR: 0x1c,
  SHOT_MDR_NO2: 0x1e,
  LARGE_DATA_MDR: 0x2c,
});

export const ACK_REQUIRED_TYPES = new Set([
  DataType.DATA,
  DataType.DATA_MDR,
  DataType.DATA_COMMON,
  DataType.DATA_MDR_NO2,
  DataType.LARGE_DATA_MDR,
]);

export const Command = Object.freeze({
  CONNECT_GET_PROTOCOL_INFO: 0x00,
  CONNECT_RET_PROTOCOL_INFO: 0x01,
  CONNECT_GET_CAPABILITY_INFO: 0x02,
  CONNECT_RET_CAPABILITY_INFO: 0x03,
  CONNECT_GET_DEVICE_INFO: 0x04,
  CONNECT_RET_DEVICE_INFO: 0x05,
  CONNECT_GET_SUPPORT_FUNCTION: 0x06,
  CONNECT_RET_SUPPORT_FUNCTION: 0x07,
  NCASM_GET_CAPABILITY: 0x60,
  NCASM_RET_CAPABILITY: 0x61,
  NCASM_GET_STATUS: 0x62,
  NCASM_RET_STATUS: 0x63,
  NCASM_SET_STATUS: 0x64,
  NCASM_NTFY_STATUS: 0x65,
  NCASM_GET_PARAM: 0x66,
  NCASM_RET_PARAM: 0x67,
  NCASM_SET_PARAM: 0x68,
  NCASM_NTFY_PARAM: 0x69,
});

export const NcAsmInquiredType = Object.freeze({
  DUAL_SINGLE_SEAMLESS: 0x16,
  DUAL_SEAMLESS: 0x17,
  DUAL_SEAMLESS_NA: 0x19,
});

export const SUPPORTED_INQUIRED_TYPES = [
  NcAsmInquiredType.DUAL_SEAMLESS,
  NcAsmInquiredType.DUAL_SEAMLESS_NA,
  NcAsmInquiredType.DUAL_SINGLE_SEAMLESS,
];

export const ValueChangeStatus = Object.freeze({
  UNDER_CHANGING: 0x00,
  CHANGED: 0x01,
});

export const NcAsmOnOffValue = Object.freeze({
  OFF: 0x00,
  ON: 0x01,
});

export const NcAsmMode = Object.freeze({
  NC: 0x00,
  ASM: 0x01,
});

export const AmbientSoundMode = Object.freeze({
  NORMAL: 0x00,
  VOICE: 0x01,
});

export const NcValue = Object.freeze({
  OFF: 0x00,
  ON_SINGLE: 0x01,
  ON_DUAL: 0x02,
  AUTO: 0x03,
  AUTO_SINGLE: 0x04,
  AUTO_DUAL: 0x05,
});

export const NoiseAdaptiveSensitivity = Object.freeze({
  STANDARD: 0x00,
  HIGH: 0x01,
  LOW: 0x02,
});

const COMMAND_NAMES = Object.freeze(
  Object.fromEntries(Object.entries(Command).map(([name, code]) => [code, name]))
);

const DATA_TYPE_NAMES = Object.freeze(
  Object.fromEntries(Object.entries(DataType).map(([name, code]) => [code, name]))
);

const INQUIRED_TYPE_LABELS = Object.freeze({
  0x16: '0x16 (Dual/Single + ASM)',
  0x17: '0x17 (Dual NC + ASM)',
  0x19: '0x19 (Dual NC + ASM + Auto)',
});

/**
 * Format a byte array as uppercase space-separated hex (e.g. "3E 0C 00 ...").
 */
export function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
}

export function hexByte(b) {
  return `0x${(b & 0xff).toString(16).toUpperCase().padStart(2, '0')}`;
}

export function inquiredTypeLabel(type) {
  return INQUIRED_TYPE_LABELS[type] || hexByte(type);
}

/**
 * Sum of bytes modulo 256.
 */
export function computeChecksum(bytes) {
  let sum = 0;
  for (let i = 0; i < bytes.length; i++) {
    sum = (sum + bytes[i]) & 0xff;
  }
  return sum;
}

/**
 * Escape Tandem control bytes (0x3C -> 3D 2C, 0x3D -> 3D 2D, 0x3E -> 3D 2E).
 */
export function escapeBytes(bytes) {
  const out = [];
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b === END_MARKER) {
      out.push(ESCAPE_BYTE, 0x2c);
    } else if (b === ESCAPE_BYTE) {
      out.push(ESCAPE_BYTE, 0x2d);
    } else if (b === START_MARKER) {
      out.push(ESCAPE_BYTE, 0x2e);
    } else {
      out.push(b);
    }
  }
  return new Uint8Array(out);
}

/**
 * Unescape Tandem control bytes (0x3D <b2> -> b2 | 0x10).
 */
export function unescapeBytes(bytes) {
  const out = [];
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b === ESCAPE_BYTE) {
      if (i + 1 >= bytes.length) {
        throw new Error('Truncated escape sequence at end of frame');
      }
      out.push((bytes[++i] | 0x10) & 0xff);
    } else {
      out.push(b);
    }
  }
  return new Uint8Array(out);
}

/**
 * Encode a complete Tandem wire frame:
 * 0x3E | ESCAPE(DataType | SeqNo | PayloadLen(4B BE) | Payload | Checksum) | 0x3C
 */
export function encodeFrame(dataType, seqNo, payload = new Uint8Array(0)) {
  const payloadBytes = payload instanceof Uint8Array ? payload : new Uint8Array(payload);
  const inner = new Uint8Array(1 + 1 + 4 + payloadBytes.length + 1);
  inner[0] = dataType & 0xff;
  inner[1] = seqNo & 0xff;

  const view = new DataView(inner.buffer);
  view.setUint32(2, payloadBytes.length, false);
  inner.set(payloadBytes, 6);
  inner[6 + payloadBytes.length] = computeChecksum(inner.subarray(0, 6 + payloadBytes.length));

  const escaped = escapeBytes(inner);
  const frame = new Uint8Array(escaped.length + 2);
  frame[0] = START_MARKER;
  frame.set(escaped, 1);
  frame[frame.length - 1] = END_MARKER;
  return frame;
}

export function encodeAckFrame(nextExpectedSeqNo) {
  return encodeFrame(DataType.ACK, nextExpectedSeqNo & 0x01, new Uint8Array(0));
}

/**
 * Stateful streaming decoder for incoming Tandem RFCOMM byte chunks.
 */
export class FrameDecoder {
  constructor(onFrame) {
    this.onFrame = onFrame;
    this._inFrame = false;
    this._buf = [];
    this._maxFrameBytes = 65536;
  }

  reset() {
    this._inFrame = false;
    this._buf = [];
  }

  feed(chunk) {
    for (let i = 0; i < chunk.length; i++) {
      const b = chunk[i];
      if (b === START_MARKER) {
        this._inFrame = true;
        this._buf = [];
        continue;
      }
      if (!this._inFrame) {
        continue;
      }
      if (b === END_MARKER) {
        const escapedInner = new Uint8Array(this._buf);
        const rawFrame = new Uint8Array(escapedInner.length + 2);
        rawFrame[0] = START_MARKER;
        rawFrame.set(escapedInner, 1);
        rawFrame[rawFrame.length - 1] = END_MARKER;
        this._inFrame = false;
        this._buf = [];
        this._emitFrame(escapedInner, rawFrame);
        continue;
      }
      if (this._buf.length >= this._maxFrameBytes) {
        this._inFrame = false;
        this._buf = [];
        continue;
      }
      this._buf.push(b);
    }
  }

  _emitFrame(escapedInner, rawFrame) {
    try {
      const unescaped = unescapeBytes(escapedInner);
      if (unescaped.length < 7) {
        this.onFrame({
          rawFrame,
          valid: false,
          error: `Frame too short (${unescaped.length}B)`,
        });
        return;
      }
      const dataType = unescaped[0];
      const seqNo = unescaped[1];
      const view = new DataView(unescaped.buffer, unescaped.byteOffset, unescaped.byteLength);
      const payloadLen = view.getUint32(2, false);
      const expectedTotal = 6 + payloadLen + 1;
      if (unescaped.length !== expectedTotal) {
        this.onFrame({
          dataType,
          seqNo,
          rawFrame,
          valid: false,
          error: `Length mismatch (header=${payloadLen}, actual=${unescaped.length - 7})`,
        });
        return;
      }
      const payload = unescaped.slice(6, 6 + payloadLen);
      const receivedChecksum = unescaped[unescaped.length - 1];
      const expectedChecksum = computeChecksum(unescaped.subarray(0, unescaped.length - 1));
      const checksumValid = receivedChecksum === expectedChecksum;

      this.onFrame({
        dataType,
        seqNo,
        payload,
        rawFrame,
        valid: checksumValid,
        error: checksumValid
          ? null
          : `Checksum mismatch (got ${hexByte(receivedChecksum)}, expected ${hexByte(expectedChecksum)})`,
      });
    } catch (err) {
      this.onFrame({
        rawFrame,
        valid: false,
        error: err.message,
      });
    }
  }
}

/* ── Command Payload Builders ─────────────────────────────────────────────── */

export function buildGetProtocolInfoPayload() {
  return new Uint8Array([Command.CONNECT_GET_PROTOCOL_INFO, 0x00]);
}

export function buildGetSupportFunctionPayload() {
  return new Uint8Array([Command.CONNECT_GET_SUPPORT_FUNCTION, 0x00]);
}

export function buildGetNcAsmCapabilityPayload(inquiredType) {
  return new Uint8Array([Command.NCASM_GET_CAPABILITY, inquiredType & 0xff]);
}

export function buildGetNcAsmParamPayload(inquiredType) {
  return new Uint8Array([Command.NCASM_GET_PARAM, inquiredType & 0xff]);
}

/**
 * Build NCASM_SET_PARAM (0x68) payload for V2 types 0x17, 0x19, or 0x16.
 *
 * @param {object} params
 * @param {number} params.inquiredType - 0x17, 0x19, or 0x16
 * @param {'nc'|'asm'|'off'} params.mode
 * @param {number} params.asmLevel - 1..20 (used for ASM, or preserved when switching to NC/Off)
 * @param {boolean} params.voiceMode - Focus on Voice (NORMAL=0x00, VOICE=0x01)
 * @param {boolean} [params.underChanging=false] - true while dragging slider
 * @param {boolean} [params.noiseAdaptive=false] - for 0x19
 * @param {number} [params.noiseAdaptiveSensitivity=0x00] - for 0x19 (0=STANDARD, 1=HIGH, 2=LOW)
 * @param {number} [params.ncValue=0x02] - for 0x16 (0x02=ON_DUAL)
 */
export function buildSetNcAsmParamPayload({
  inquiredType = NcAsmInquiredType.DUAL_SEAMLESS,
  mode,
  asmLevel = 15,
  voiceMode = false,
  underChanging = false,
  noiseAdaptive = false,
  noiseAdaptiveSensitivity = NoiseAdaptiveSensitivity.STANDARD,
  ncValue = NcValue.ON_DUAL,
}) {
  const changeStatus = underChanging
    ? ValueChangeStatus.UNDER_CHANGING
    : ValueChangeStatus.CHANGED;
  const onOff = mode === 'off' ? NcAsmOnOffValue.OFF : NcAsmOnOffValue.ON;
  const ncAsmMode = mode === 'asm' ? NcAsmMode.ASM : NcAsmMode.NC;
  const ambientMode = voiceMode ? AmbientSoundMode.VOICE : AmbientSoundMode.NORMAL;
  const levelByte = Math.max(1, Math.min(20, Math.round(asmLevel)));

  if (inquiredType === NcAsmInquiredType.DUAL_SEAMLESS_NA) {
    return new Uint8Array([
      Command.NCASM_SET_PARAM,
      NcAsmInquiredType.DUAL_SEAMLESS_NA,
      changeStatus,
      onOff,
      ncAsmMode,
      ambientMode,
      levelByte,
      noiseAdaptive ? NcAsmOnOffValue.ON : NcAsmOnOffValue.OFF,
      noiseAdaptiveSensitivity & 0xff,
    ]);
  }

  if (inquiredType === NcAsmInquiredType.DUAL_SINGLE_SEAMLESS) {
    const ncByte = mode === 'nc' ? (ncValue || NcValue.ON_DUAL) : NcValue.OFF;
    return new Uint8Array([
      Command.NCASM_SET_PARAM,
      NcAsmInquiredType.DUAL_SINGLE_SEAMLESS,
      changeStatus,
      onOff,
      ncAsmMode,
      ncByte,
      ambientMode,
      levelByte,
    ]);
  }

  // Default: 0x17 (MODE_NC_ASM_DUAL_NC_MODE_SWITCH_AND_ASM_SEAMLESS) — 7 bytes
  return new Uint8Array([
    Command.NCASM_SET_PARAM,
    NcAsmInquiredType.DUAL_SEAMLESS,
    changeStatus,
    onOff,
    ncAsmMode,
    ambientMode,
    levelByte,
  ]);
}

/* ── Payload Parsers ──────────────────────────────────────────────────────── */

/**
 * Parse NCASM_RET_PARAM (0x67), NCASM_SET_PARAM (0x68), or NCASM_NTFY_PARAM (0x69).
 * Returns null if the payload is not a supported V2 NcAsm param payload.
 */
export function parseNcAsmParamPayload(payload) {
  if (!payload || payload.length < 7) return null;
  const cmd = payload[0];
  if (
    cmd !== Command.NCASM_RET_PARAM &&
    cmd !== Command.NCASM_SET_PARAM &&
    cmd !== Command.NCASM_NTFY_PARAM
  ) {
    return null;
  }

  const inquiredType = payload[1];
  const valueChangeStatus = payload[2];
  const onOff = payload[3];
  const ncAsmMode = payload[4];
  const mode =
    onOff === NcAsmOnOffValue.OFF
      ? 'off'
      : ncAsmMode === NcAsmMode.ASM
        ? 'asm'
        : 'nc';

  if (inquiredType === NcAsmInquiredType.DUAL_SEAMLESS && payload.length >= 7) {
    return {
      command: cmd,
      inquiredType,
      valueChangeStatus,
      mode,
      voiceMode: payload[5] === AmbientSoundMode.VOICE,
      asmLevel: payload[6],
    };
  }

  if (inquiredType === NcAsmInquiredType.DUAL_SEAMLESS_NA && payload.length >= 9) {
    return {
      command: cmd,
      inquiredType,
      valueChangeStatus,
      mode,
      voiceMode: payload[5] === AmbientSoundMode.VOICE,
      asmLevel: payload[6],
      noiseAdaptive: payload[7] === NcAsmOnOffValue.ON,
      noiseAdaptiveSensitivity: payload[8],
    };
  }

  if (
    (inquiredType === NcAsmInquiredType.DUAL_SINGLE_SEAMLESS || inquiredType === 0x15) &&
    payload.length >= 8
  ) {
    return {
      command: cmd,
      inquiredType,
      valueChangeStatus,
      mode,
      ncValue: payload[5],
      voiceMode: payload[6] === AmbientSoundMode.VOICE,
      asmLevel: payload[7],
    };
  }

  return null;
}

/**
 * Human-readable label for packet log entries.
 */
export function describeFrame(frame) {
  if (!frame) return 'UNKNOWN';
  if (frame.valid === false) {
    return `INVALID (${frame.error || 'decode error'})`;
  }
  const { dataType, seqNo, payload } = frame;
  if (dataType === DataType.ACK) {
    return `ACK (nextSeq=${seqNo})`;
  }
  const dtName = DATA_TYPE_NAMES[dataType] || hexByte(dataType);
  if (!payload || payload.length === 0) {
    return `${dtName} (empty)`;
  }

  if (dataType === DataType.DATA_MDR || dataType === DataType.SHOT_MDR) {
    const opcode = payload[0];
    const cmdName = COMMAND_NAMES[opcode] || `MDR_${hexByte(opcode)}`;
    const parsed = parseNcAsmParamPayload(payload);
    if (parsed) {
      const modeText = parsed.mode.toUpperCase();
      const extra =
        parsed.inquiredType === NcAsmInquiredType.DUAL_SEAMLESS_NA
          ? ` na=${parsed.noiseAdaptive ? 'ON' : 'OFF'}:${parsed.noiseAdaptiveSensitivity}`
          : '';
      return `${cmdName} [${hexByte(parsed.inquiredType)}] ${modeText} lvl=${parsed.asmLevel} voice=${parsed.voiceMode ? 'ON' : 'OFF'}${extra}`;
    }
    if (opcode === Command.NCASM_GET_PARAM && payload.length >= 2) {
      return `${cmdName} [${hexByte(payload[1])}]`;
    }
    if (opcode === Command.NCASM_GET_CAPABILITY && payload.length >= 2) {
      return `${cmdName} [${hexByte(payload[1])}]`;
    }
    return cmdName;
  }

  return `${dtName} (${hexByte(payload[0])})`;
}
