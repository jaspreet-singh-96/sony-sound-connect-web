import { Command, hexByte, textDecoder } from '../constants.ts';

export const DeviceInfoType = Object.freeze({
  MODEL_NAME: 0x01,
  FW_VERSION: 0x02,
  SERIES_AND_COLOR_INFO: 0x03,
  INSTRUCTION_GUIDE: 0x04,
} as const);

export const ModelSeries: Readonly<Record<number, string>> = Object.freeze({
  0x00: 'Standard',
  0x10: 'Extra Bass',
  0x11: 'ULT Power Sound',
  0x20: 'h.ear',
  0x30: 'Premium',
  0x40: 'Sports',
  0x50: 'Casual',
  0x60: 'LinkBuds',
  0x70: 'Neckband',
  0x80: 'LinkPod',
  0x90: 'Gaming',
});

export const ModelColor: Readonly<Record<number, string>> = Object.freeze({
  0x00: 'Default',
  0x01: 'Black',
  0x02: 'White',
  0x03: 'Silver',
  0x04: 'Red',
  0x05: 'Blue',
  0x06: 'Pink',
  0x07: 'Yellow',
  0x08: 'Green',
  0x09: 'Gray',
  0x0a: 'Gold',
  0x0b: 'Cream',
  0x0c: 'Orange',
  0x0d: 'Brown',
  0x0e: 'Violet',
  0x11: 'Black',
  0x12: 'White',
  0x13: 'Silver',
});

export const CommonInquiredType = Object.freeze({
  AUDIO_CODEC: 0x02,
  UPSCALING_EFFECT: 0x03,
} as const);

export const AudioCodec = Object.freeze({
  UNSETTLED: 0x00,
  SBC: 0x01,
  AAC: 0x02,
  LDAC: 0x10,
  APT_X: 0x20,
  APT_X_HD: 0x21,
  LC3: 0x30,
  OTHER: 0xff,
} as const);

export const AUDIO_CODEC_NAMES: Readonly<Record<number, string>> = Object.freeze({
  0x00: '—',
  0x01: 'SBC',
  0x02: 'AAC',
  0x10: 'LDAC',
  0x20: 'aptX',
  0x21: 'aptX HD',
  0x30: 'LC3',
  0xff: 'Other',
});

export function buildGetProtocolInfoPayload(): Uint8Array {
  return new Uint8Array([Command.CONNECT_GET_PROTOCOL_INFO, 0x00]);
}

export function buildGetDeviceInfoPayload(deviceInfoType: number): Uint8Array {
  return new Uint8Array([Command.CONNECT_GET_DEVICE_INFO, deviceInfoType & 0xff]);
}

export interface ParsedDeviceInfo {
  type: number;
  modelName?: string;
  fwVersion?: string;
  seriesCode?: number;
  colorCode?: number;
  series?: string;
  color?: string;
}

export function parseDeviceInfoPayload(payload: Uint8Array | null | undefined): ParsedDeviceInfo | null {
  if (!payload || payload.length < 3 || payload[0] !== Command.CONNECT_RET_DEVICE_INFO) {
    return null;
  }
  const type = payload[1];
  if (type === DeviceInfoType.MODEL_NAME || type === DeviceInfoType.FW_VERSION) {
    const len = payload[2];
    const str = textDecoder.decode(payload.subarray(3, Math.min(payload.length, 3 + len)));
    return {
      type,
      modelName: type === DeviceInfoType.MODEL_NAME ? str : undefined,
      fwVersion: type === DeviceInfoType.FW_VERSION ? str : undefined,
    };
  }
  if (type === DeviceInfoType.SERIES_AND_COLOR_INFO && payload.length >= 4) {
    const seriesCode = payload[2];
    const colorCode = payload[3];
    return {
      type,
      seriesCode,
      colorCode,
      series: ModelSeries[seriesCode] || hexByte(seriesCode),
      color: ModelColor[colorCode] || hexByte(colorCode),
    };
  }
  return { type };
}

export function buildGetSupportFunctionPayload(): Uint8Array {
  return new Uint8Array([Command.CONNECT_GET_SUPPORT_FUNCTION, 0x00]);
}

export interface ParsedSupportFunction {
  count: number;
  functions: Array<{ type: number; priority: number }>;
}

export function parseSupportFunctionPayload(
  payload: Uint8Array | null | undefined
): ParsedSupportFunction | null {
  if (!payload || payload.length < 3 || payload[0] !== Command.CONNECT_RET_SUPPORT_FUNCTION) {
    return null;
  }
  const count = payload[2];
  const functions: Array<{ type: number; priority: number }> = [];
  for (let i = 0; i < count; i++) {
    const off = 3 + i * 2;
    if (off + 1 >= payload.length) break;
    functions.push({ type: payload[off], priority: payload[off + 1] });
  }
  return { count, functions };
}

export function buildGetCommonStatusPayload(inquiredType: number): Uint8Array {
  return new Uint8Array([Command.COMMON_GET_STATUS, inquiredType & 0xff]);
}

export interface ParsedCodecStatus {
  codec: number;
  label: string;
}

export function parseCodecStatusPayload(
  payload: Uint8Array | null | undefined
): ParsedCodecStatus | null {
  if (!payload || payload.length < 3) return null;
  const cmd = payload[0];
  if (cmd !== Command.COMMON_RET_STATUS && cmd !== Command.COMMON_NTFY_STATUS) return null;
  if (payload[1] !== CommonInquiredType.AUDIO_CODEC) return null;
  const codec = payload[2];
  return {
    codec,
    label: AUDIO_CODEC_NAMES[codec] || hexByte(codec),
  };
}
