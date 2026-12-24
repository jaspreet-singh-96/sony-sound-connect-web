import { Command, hexByte, textDecoder } from '../constants.ts';

export const DisplayLanguage = Object.freeze({
  UNDEFINED_LANGUAGE: 0x00,
  ENGLISH: 0x01,
  FRENCH: 0x02,
  GERMAN: 0x03,
  SPANISH: 0x04,
  ITALIAN: 0x05,
  PORTUGUESE: 0x06,
  DUTCH: 0x07,
  SWEDISH: 0x08,
  FINNISH: 0x09,
  RUSSIAN: 0x0a,
  JAPANESE: 0x0b,
  SIMPLIFIED_CHINESE: 0x0c,
  BRAZILIAN_PORTUGUESE: 0x0d,
  TRADITIONAL_CHINESE: 0x0e,
  KOREAN: 0x0f,
  TURKISH: 0x10,
  OUT_OF_RANGE: 0xff,
} as const);

export const EqEbbInquiredType = Object.freeze({
  PRESET_EQ: 0x00,
  EBB: 0x01,
  PRESET_EQ_NONCUSTOMIZABLE: 0x02,
  PRESET_EQ_AND_ULT_MODE: 0x03,
  PRESET_EQ_AND_ERRORCODE: 0x04,
} as const);

export const EqPresetId = Object.freeze({
  OFF: 0x00,
  ROCK: 0x01,
  POP: 0x02,
  JAZZ: 0x03,
  DANCE: 0x04,
  EDM: 0x05,
  R_AND_B_HIP_HOP: 0x06,
  ACOUSTIC: 0x07,
  RESERVED_FOR_FUTURE_NO8: 0x08,
  RESERVED_FOR_FUTURE_NO9: 0x09,
  RESERVED_FOR_FUTURE_NO10: 0x0a,
  RESERVED_FOR_FUTURE_NO11: 0x0b,
  RESERVED_FOR_FUTURE_NO12: 0x0c,
  RESERVED_FOR_FUTURE_NO13: 0x0d,
  RESERVED_FOR_FUTURE_NO14: 0x0e,
  RESERVED_FOR_FUTURE_NO15: 0x0f,
  BRIGHT: 0x10,
  EXCITED: 0x11,
  MELLOW: 0x12,
  RELAXED: 0x13,
  VOCAL: 0x14,
  TREBLE: 0x15,
  BASS: 0x16,
  SPEECH: 0x17,
  RESERVED_FOR_FUTURE_NO24: 0x18,
  RESERVED_FOR_FUTURE_NO25: 0x19,
  RESERVED_FOR_FUTURE_NO26: 0x1a,
  RESERVED_FOR_FUTURE_NO27: 0x1b,
  RESERVED_FOR_FUTURE_NO28: 0x1c,
  RESERVED_FOR_FUTURE_NO29: 0x1d,
  RESERVED_FOR_FUTURE_NO30: 0x1e,
  RESERVED_FOR_FUTURE_NO31: 0x1f,
  GAMING_EQ: 0x20,
  FPS_1: 0x21,
  FPS_2: 0x22,
  FPS_3: 0x23,
  HEAVY: 0x30,
  CLEAR: 0x31,
  HARD: 0x32,
  SOFT: 0x33,
  CUSTOM: 0xa0,
  USER_SETTING1: 0xa1,
  USER_SETTING2: 0xa2,
  USER_SETTING3: 0xa3,
  USER_SETTING4: 0xa4,
  USER_SETTING5: 0xa5,
  ARTIST_COLLAB1: 0xb0,
  ARTIST_COLLAB2: 0xb1,
  ARTIST_COLLAB3: 0xb2,
  ARTIST_COLLAB4: 0xb3,
  ARTIST_COLLAB5: 0xb4,
  ARTIST_COLLAB6: 0xb5,
  ARTIST_COLLAB7: 0xb6,
  ARTIST_COLLAB8: 0xb7,
  ARTIST_COLLAB9: 0xb8,
  ARTIST_COLLAB10: 0xb9,
  ARTIST_COLLAB11: 0xba,
  ARTIST_COLLAB12: 0xbb,
  UNSPECIFIED: 0xff,
} as const);

export const EQ_PRESET_LABELS: Readonly<Record<number, string>> = Object.freeze({
  0x00: 'Off',
  0x01: 'Rock',
  0x02: 'Pop',
  0x03: 'Jazz',
  0x04: 'Dance',
  0x05: 'EDM',
  0x06: 'R&B / Hip Hop',
  0x07: 'Acoustic',
  0x10: 'Bright',
  0x11: 'Excited',
  0x12: 'Mellow',
  0x13: 'Relaxed',
  0x14: 'Vocal',
  0x15: 'Treble Boost',
  0x16: 'Bass Boost',
  0x17: 'Speech',
  0x20: 'Game',
  0x21: 'FPS-1',
  0x22: 'FPS-2',
  0x23: 'FPS-3',
  0x30: 'Heavy',
  0x31: 'Clear',
  0x32: 'Hard',
  0x33: 'Soft',
  0xa0: 'Manual',
  0xa1: 'Custom 1',
  0xa2: 'Custom 2',
  0xa3: 'Custom 3',
  0xa4: 'Custom 4',
  0xa5: 'Custom 5',
  0xb0: "Creators' EQ 1",
  0xb1: "Creators' EQ 2",
  0xb2: "Creators' EQ 3",
  0xb3: "Creators' EQ 4",
  0xb4: "Creators' EQ 5",
  0xb5: "Creators' EQ 6",
  0xb6: "Creators' EQ 7",
  0xb7: "Creators' EQ 8",
  0xb8: "Creators' EQ 9",
  0xb9: "Creators' EQ 10",
  0xba: "Creators' EQ 11",
  0xbb: "Creators' EQ 12",
  0xff: 'Unspecified',
});

export const EQ_PRESET_DESCRIPTIONS: Readonly<Record<number, string>> = Object.freeze({
  0x20: 'This setting enhances footsteps and gunshots in FPS games.',
  0x21: 'This setting enhances footsteps and gunshots in FPS games.',
  0x22: 'This setting enhances gunshots in FPS games.',
  0x23: 'This setting is optimized for extended FPS gameplay sessions.',
  0x30: 'This setting enhances the bass.',
  0x31: 'This setting enhances the treble.',
  0x32: 'This setting enhances the bass and treble.',
  0x33: 'This setting reduces the bass and treble.',
  0xa0: 'Your custom setting based on a preset will be saved.',
  0xa1: 'You can save a custom setting.',
  0xa2: 'You can save a custom setting.',
  0xa3: 'You can save a custom setting.',
  0xa4: 'You can save a custom setting.',
  0xa5: 'You can save a custom setting.',
  0xb0: 'This is a special setting developed in collaboration with creators.',
  0xb1: 'This is a special setting developed in collaboration with creators.',
  0xb2: 'This is a special setting developed in collaboration with creators.',
  0xb3: 'This is a special setting developed in collaboration with creators.',
  0xb4: 'This is a special setting developed in collaboration with creators.',
  0xb5: 'This is a special setting developed in collaboration with creators.',
  0xb6: 'This is a special setting developed in collaboration with creators.',
  0xb7: 'This is a special setting developed in collaboration with creators.',
  0xb8: 'This is a special setting developed in collaboration with creators.',
  0xb9: 'This is a special setting developed in collaboration with creators.',
  0xba: 'This is a special setting developed in collaboration with creators.',
  0xbb: 'This is a special setting developed in collaboration with creators.',
});

export const EQ_PRESET_CATALOG = Object.freeze([
  { id: 0x00, key: 'OFF', name: 'Off', category: 'Standard' },
  { id: 0x10, key: 'BRIGHT', name: 'Bright', category: 'Sound Profile' },
  { id: 0x11, key: 'EXCITED', name: 'Excited', category: 'Sound Profile' },
  { id: 0x12, key: 'MELLOW', name: 'Mellow', category: 'Sound Profile' },
  { id: 0x13, key: 'RELAXED', name: 'Relaxed', category: 'Sound Profile' },
  { id: 0x14, key: 'VOCAL', name: 'Vocal', category: 'Sound Profile' },
  { id: 0x15, key: 'TREBLE', name: 'Treble Boost', category: 'Sound Profile' },
  { id: 0x16, key: 'BASS', name: 'Bass Boost', category: 'Sound Profile' },
  { id: 0x17, key: 'SPEECH', name: 'Speech', category: 'Sound Profile' },
  { id: 0x01, key: 'ROCK', name: 'Rock', category: 'Genre' },
  { id: 0x02, key: 'POP', name: 'Pop', category: 'Genre' },
  { id: 0x03, key: 'JAZZ', name: 'Jazz', category: 'Genre' },
  { id: 0x04, key: 'DANCE', name: 'Dance', category: 'Genre' },
  { id: 0x05, key: 'EDM', name: 'EDM', category: 'Genre' },
  { id: 0x06, key: 'R_AND_B_HIP_HOP', name: 'R&B / Hip Hop', category: 'Genre' },
  { id: 0x07, key: 'ACOUSTIC', name: 'Acoustic', category: 'Genre' },
  { id: 0x30, key: 'HEAVY', name: 'Heavy', category: 'Tone' },
  { id: 0x31, key: 'CLEAR', name: 'Clear', category: 'Tone' },
  { id: 0x32, key: 'HARD', name: 'Hard', category: 'Tone' },
  { id: 0x33, key: 'SOFT', name: 'Soft', category: 'Tone' },
  { id: 0x20, key: 'GAMING_EQ', name: 'Game', category: 'Gaming' },
  { id: 0x21, key: 'FPS_1', name: 'FPS-1', category: 'Gaming' },
  { id: 0x22, key: 'FPS_2', name: 'FPS-2', category: 'Gaming' },
  { id: 0x23, key: 'FPS_3', name: 'FPS-3', category: 'Gaming' },
  { id: 0xa0, key: 'CUSTOM', name: 'Manual', category: 'Custom' },
  { id: 0xa1, key: 'USER_SETTING1', name: 'Custom 1', category: 'Custom' },
  { id: 0xa2, key: 'USER_SETTING2', name: 'Custom 2', category: 'Custom' },
  { id: 0xa3, key: 'USER_SETTING3', name: 'Custom 3', category: 'Custom' },
  { id: 0xa4, key: 'USER_SETTING4', name: 'Custom 4', category: 'Custom' },
  { id: 0xa5, key: 'USER_SETTING5', name: 'Custom 5', category: 'Custom' },
] as const);

export function getEqPresetLabel(id: number, deviceName = ''): string {
  const isDynamicCollab = id >= 0xb0 && id <= 0xbb;
  const trimmed = typeof deviceName === 'string' ? deviceName.trim() : '';
  if (isDynamicCollab) {
    return trimmed || EQ_PRESET_LABELS[id] || `Creators' EQ (${hexByte(id)})`;
  }
  if (Object.prototype.hasOwnProperty.call(EQ_PRESET_LABELS, id) && id !== EqPresetId.UNSPECIFIED) {
    return EQ_PRESET_LABELS[id];
  }
  return trimmed || EQ_PRESET_LABELS[id] || `Preset ${hexByte(id)}`;
}

export const EqBandInformationType = Object.freeze({
  NO_INFORMATION: 0x00,
  HZ: 0x01,
  KHZ: 0x02,
  SPECIFIC_INFORMATION: 0x10,
} as const);

export function buildGetEqCapabilityPayload(
  inquiredType: number = EqEbbInquiredType.PRESET_EQ,
  displayLanguage: number = DisplayLanguage.ENGLISH
): Uint8Array {
  return new Uint8Array([
    Command.EQEBB_GET_CAPABILITY,
    inquiredType & 0xff,
    displayLanguage & 0xff,
  ]);
}

export interface ParsedEqPreset {
  id: number;
  name: string;
  rawName: string;
  description: string;
}

export interface ParsedEqCapability {
  inquiredType: number;
  bandCount: number;
  levelSteps: number;
  ultModeSteps: number;
  presets: ParsedEqPreset[];
}

export function parseEqCapabilityPayload(
  payload: Uint8Array | null | undefined
): ParsedEqCapability | null {
  if (!payload || payload.length < 5 || payload[0] !== Command.EQEBB_RET_CAPABILITY) {
    return null;
  }
  const inquiredType = payload[1];
  const isUltMode = inquiredType === EqEbbInquiredType.PRESET_EQ_AND_ULT_MODE;
  const headerLen = isUltMode ? 6 : 5;
  if (payload.length < headerLen) return null;

  const bandCount = payload[2];
  const levelSteps = payload[3];
  const ultModeSteps = isUltMode ? payload[4] : 0;
  const presetCount = payload[isUltMode ? 5 : 4];
  const presets: ParsedEqPreset[] = [];
  let off = headerLen;
  for (let i = 0; i < presetCount && off + 1 < payload.length; i++) {
    const id = payload[off];
    const nameLen = payload[off + 1];
    const rawName =
      nameLen > 0
        ? textDecoder.decode(payload.subarray(off + 2, Math.min(payload.length, off + 2 + nameLen)))
        : '';
    const name = getEqPresetLabel(id, rawName);
    const description = EQ_PRESET_DESCRIPTIONS[id] || '';
    presets.push({ id, name, rawName, description });
    off += 2 + nameLen;
  }
  return { inquiredType, bandCount, levelSteps, ultModeSteps, presets };
}

export function buildGetEqExtendedInfoPayload(
  inquiredType: number = EqEbbInquiredType.PRESET_EQ
): Uint8Array {
  return new Uint8Array([Command.EQEBB_GET_EXTENDED_INFO, inquiredType & 0xff]);
}

export interface ParsedEqBandInfo {
  type: number;
  value: number;
  label: string;
  isClearBass: boolean;
}

export interface ParsedEqExtendedInfo {
  inquiredType: number;
  bandCount: number;
  bands: ParsedEqBandInfo[];
}

export function parseEqExtendedInfoPayload(
  payload: Uint8Array | null | undefined
): ParsedEqExtendedInfo | null {
  if (!payload || payload.length < 3 || payload[0] !== Command.EQEBB_RET_EXTENDED_INFO) {
    return null;
  }
  const inquiredType = payload[1];
  const bandCount = payload[2];
  const bands: ParsedEqBandInfo[] = [];
  for (let i = 0; i < bandCount; i++) {
    const off = 3 + i * 3;
    if (off + 2 >= payload.length) break;
    const type = payload[off];
    const value = (payload[off + 1] << 8) | payload[off + 2];
    let label = `Band ${i + 1}`;
    let isClearBass = false;
    if (type === EqBandInformationType.SPECIFIC_INFORMATION && value === 1) {
      label = 'Clear Bass';
      isClearBass = true;
    } else if (type === EqBandInformationType.HZ) {
      label = `${value} Hz`;
    } else if (type === EqBandInformationType.KHZ) {
      label = value >= 100 ? `${(value / 10).toFixed(1).replace(/\.0$/, '')} kHz` : `${value} kHz`;
    }
    bands.push({ type, value, label, isClearBass });
  }
  return { inquiredType, bandCount, bands };
}

export function buildGetEqParamPayload(
  inquiredType: number = EqEbbInquiredType.PRESET_EQ
): Uint8Array {
  return new Uint8Array([Command.EQEBB_GET_PARAM, inquiredType & 0xff]);
}

export interface SetEqParamOptions {
  inquiredType?: number;
  presetId: number;
  bandSteps?: number[];
}

export function buildSetEqParamPayload({
  inquiredType = EqEbbInquiredType.PRESET_EQ,
  presetId,
  bandSteps = [],
}: SetEqParamOptions): Uint8Array {
  const out = new Uint8Array(4 + bandSteps.length);
  out[0] = Command.EQEBB_SET_PARAM;
  out[1] = inquiredType & 0xff;
  out[2] = presetId & 0xff;
  out[3] = bandSteps.length & 0xff;
  for (let i = 0; i < bandSteps.length; i++) {
    out[4 + i] = Math.max(0, Math.min(255, Math.round(bandSteps[i])));
  }
  return out;
}

export interface ParsedEqParam {
  command: number;
  inquiredType: number;
  presetId: number;
  bandSteps: number[];
}

export function parseEqParamPayload(
  payload: Uint8Array | null | undefined
): ParsedEqParam | null {
  if (!payload || payload.length < 4) return null;
  const cmd = payload[0];
  if (
    cmd !== Command.EQEBB_RET_PARAM &&
    cmd !== Command.EQEBB_SET_PARAM &&
    cmd !== Command.EQEBB_NTFY_PARAM
  ) {
    return null;
  }
  const inquiredType = payload[1];
  const presetId = payload[2];
  const bandCount = payload[3];
  const bandSteps: number[] = [];
  for (let i = 0; i < bandCount && 4 + i < payload.length; i++) {
    bandSteps.push(payload[4 + i]);
  }
  return { command: cmd, inquiredType, presetId, bandSteps };
}
