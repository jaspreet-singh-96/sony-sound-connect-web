/**
 * Sony Tandem V2 (RFCOMM / SPP) Framing & Full Table 1 + Table 2 Protocol Codec
 * Reference: notes/sony-anc-protocol.md & notes/sony-advanced-protocol.md
 */

export const RFCOMM_UUID_V2 = '956c7b26-d49a-4ba8-b03f-b17d393cb6e2';
export const RFCOMM_UUID_V1 = '96cc203e-5068-46ad-b32d-e316f5e069ba';
export const ALLOWED_SERVICE_CLASS_IDS = [RFCOMM_UUID_V2, RFCOMM_UUID_V1];

export const START_MARKER = 0x3e;
export const END_MARKER = 0x3c;
export const ESCAPE_BYTE = 0x3d;

const textDecoder = new TextDecoder('utf-8');
const textEncoder = new TextEncoder();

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

/* ── Shared V2 Enums ──────────────────────────────────────────────────────── */

export const OnOffSettingValue = Object.freeze({
  ON: 0x00,
  OFF: 0x01,
});

export const EnableDisable = Object.freeze({
  ENABLE: 0x00,
  DISABLE: 0x01,
});

/* ── Table 1 Commands (DataType.DATA_MDR = 0x0C) ──────────────────────────── */

export const Command = Object.freeze({
  CONNECT_GET_PROTOCOL_INFO: 0x00,
  CONNECT_RET_PROTOCOL_INFO: 0x01,
  CONNECT_GET_CAPABILITY_INFO: 0x02,
  CONNECT_RET_CAPABILITY_INFO: 0x03,
  CONNECT_GET_DEVICE_INFO: 0x04,
  CONNECT_RET_DEVICE_INFO: 0x05,
  CONNECT_GET_SUPPORT_FUNCTION: 0x06,
  CONNECT_RET_SUPPORT_FUNCTION: 0x07,

  COMMON_GET_CAPABILITY: 0x10,
  COMMON_RET_CAPABILITY: 0x11,
  COMMON_GET_STATUS: 0x12,
  COMMON_RET_STATUS: 0x13,
  COMMON_NTFY_STATUS: 0x15,
  COMMON_SET_PARAM: 0x18,
  COMMON_NTFY_PARAM: 0x19,

  POWER_GET_CAPABILITY: 0x20,
  POWER_RET_CAPABILITY: 0x21,
  POWER_GET_STATUS: 0x22,
  POWER_RET_STATUS: 0x23,
  POWER_SET_STATUS: 0x24,
  POWER_NTFY_STATUS: 0x25,
  POWER_GET_PARAM: 0x26,
  POWER_RET_PARAM: 0x27,
  POWER_SET_PARAM: 0x28,
  POWER_NTFY_PARAM: 0x29,

  EQEBB_GET_CAPABILITY: 0x50,
  EQEBB_RET_CAPABILITY: 0x51,
  EQEBB_GET_STATUS: 0x52,
  EQEBB_RET_STATUS: 0x53,
  EQEBB_NTFY_STATUS: 0x55,
  EQEBB_GET_PARAM: 0x56,
  EQEBB_RET_PARAM: 0x57,
  EQEBB_SET_PARAM: 0x58,
  EQEBB_NTFY_PARAM: 0x59,
  EQEBB_GET_EXTENDED_INFO: 0x5a,
  EQEBB_RET_EXTENDED_INFO: 0x5b,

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

  AUDIO_GET_CAPABILITY: 0xe0,
  AUDIO_RET_CAPABILITY: 0xe1,
  AUDIO_GET_STATUS: 0xe2,
  AUDIO_RET_STATUS: 0xe3,
  AUDIO_SET_STATUS: 0xe4,
  AUDIO_NTFY_STATUS: 0xe5,
  AUDIO_GET_PARAM: 0xe6,
  AUDIO_RET_PARAM: 0xe7,
  AUDIO_SET_PARAM: 0xe8,
  AUDIO_NTFY_PARAM: 0xe9,

  SYSTEM_GET_CAPABILITY: 0xf0,
  SYSTEM_RET_CAPABILITY: 0xf1,
  SYSTEM_GET_STATUS: 0xf2,
  SYSTEM_RET_STATUS: 0xf3,
  SYSTEM_SET_STATUS: 0xf4,
  SYSTEM_NTFY_STATUS: 0xf5,
  SYSTEM_GET_PARAM: 0xf6,
  SYSTEM_RET_PARAM: 0xf7,
  SYSTEM_SET_PARAM: 0xf8,
  SYSTEM_NTFY_PARAM: 0xf9,
  SYSTEM_GET_EXT_PARAM: 0xfa,
  SYSTEM_RET_EXT_PARAM: 0xfb,
  SYSTEM_SET_EXT_PARAM: 0xfc,
  SYSTEM_NTFY_EXT_PARAM: 0xfd,
});

/* ── Table 2 Commands (DataType.DATA_MDR_NO2 = 0x0E) ──────────────────────── */

export const CommandTable2 = Object.freeze({
  CONNECT_GET_SUPPORT_FUNCTION: 0x06,
  CONNECT_RET_SUPPORT_FUNCTION: 0x07,

  PERI_GET_CAPABILITY: 0x30,
  PERI_RET_CAPABILITY: 0x31,
  PERI_GET_STATUS: 0x32,
  PERI_RET_STATUS: 0x33,
  PERI_SET_STATUS: 0x34,
  PERI_NTFY_STATUS: 0x35,
  PERI_GET_PARAM: 0x36,
  PERI_RET_PARAM: 0x37,
  PERI_SET_PARAM: 0x38,
  PERI_NTFY_PARAM: 0x39,
  PERI_SET_EXTENDED_PARAM: 0x3c,
  PERI_NTFY_EXTENDED_PARAM: 0x3d,

  VOICE_GUIDANCE_GET_CAPABILITY: 0x40,
  VOICE_GUIDANCE_RET_CAPABILITY: 0x41,
  VOICE_GUIDANCE_GET_STATUS: 0x42,
  VOICE_GUIDANCE_RET_STATUS: 0x43,
  VOICE_GUIDANCE_SET_STATUS: 0x44,
  VOICE_GUIDANCE_NTFY_STATUS: 0x45,
  VOICE_GUIDANCE_GET_PARAM: 0x46,
  VOICE_GUIDANCE_RET_PARAM: 0x47,
  VOICE_GUIDANCE_SET_PARAM: 0x48,
  VOICE_GUIDANCE_NTFY_PARAM: 0x49,
  VOICE_GUIDANCE_GET_EXTENDED_PARAM: 0x4a,
  VOICE_GUIDANCE_RET_EXTENDED_PARAM: 0x4b,
});

/* ── FunctionType (Support Function Advertisement) ────────────────────────── */

export const FunctionTypeTable1 = Object.freeze({
  CODEC_INDICATOR: 0x12,
  UPSCALING_INDICATOR: 0x13,
  BATTERY_LEVEL_INDICATOR: 0x20,
  LEFT_RIGHT_BATTERY_LEVEL_INDICATOR: 0x21,
  CRADLE_BATTERY_LEVEL_INDICATOR: 0x22,
  POWER_OFF: 0x23,
  AUTO_POWER_OFF: 0x24,
  AUTO_POWER_OFF_WITH_WEARING_DETECTION: 0x25,
  BATTERY_LEVEL_WITH_THRESHOLD: 0x28,
  LR_BATTERY_LEVEL_WITH_THRESHOLD: 0x29,
  CRADLE_BATTERY_LEVEL_WITH_THRESHOLD: 0x2a,
  PRESET_EQ: 0x50,
  EBB: 0x51,
  PRESET_EQ_NON_CUSTOMIZABLE: 0x52,
  PRESET_EQ_AND_ULT_MODE: 0x53,
  PRESET_EQ_AND_ERRORCODE: 0x57,
  NCASM_DUAL_SINGLE: 0x6a,
  NCASM_DUAL: 0x6b,
  NCASM_DUAL_NA: 0x6d,
  CONNECTION_MODE: 0xe1,
  UPSCALING_AUTO_OFF: 0xe2,
  CONNECTION_MODE_WITH_LDAC_STATUS: 0xe3,
  UPSCALING_AUTO_OFF_WITH_DISABLE_REASON: 0xed,
  PLAYBACK_CONTROL_BY_WEARING: 0xf1,
  SMART_TALKING_MODE_TYPE1: 0xf2,
  ASSIGNABLE_SETTING: 0xf3,
  VOICE_ASSISTANT_SETTINGS: 0xf4,
  WEARING_STATUS_DETECTOR: 0xf6,
  EARPIECE_SELECTION: 0xf7,
  SMART_TALKING_MODE_TYPE2: 0xfc,
  ASSIGNABLE_SETTING_WITH_LIMITATION: 0xfe,
});

export const FunctionTypeTable2 = Object.freeze({
  PAIRING_DEVICE_MANAGEMENT_CLASSIC_BT: 0x30,
  SOURCE_SWITCH_CONTROL: 0x31,
  PAIRING_DEVICE_MANAGEMENT_WITH_COD_CLASSIC_BT: 0x32,
  PAIRING_DEVICE_MANAGEMENT_WITH_COD_CLASSIC_LE: 0x33,
  VOICE_GUIDANCE_MTK_NO_LANG: 0x40,
  VOICE_GUIDANCE_MTK_LANG: 0x41,
  VOICE_GUIDANCE_MTK_LANG_VOL: 0x42,
  VOICE_GUIDANCE_VOL_5_STEPS: 0x43,
  VOICE_GUIDANCE_LANG: 0x44,
  VOICE_GUIDANCE_ONLY_ON_OFF: 0x45,
});

/* ── Device Info, Battery & Codec Enums ───────────────────────────────────── */

export const DeviceInfoType = Object.freeze({
  MODEL_NAME: 0x01,
  FW_VERSION: 0x02,
  SERIES_AND_COLOR_INFO: 0x03,
  INSTRUCTION_GUIDE: 0x04,
});

export const ModelSeries = Object.freeze({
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

export const ModelColor = Object.freeze({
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

export const PowerInquiredType = Object.freeze({
  BATTERY: 0x00,
  LEFT_RIGHT_BATTERY: 0x01,
  CRADLE_BATTERY: 0x02,
  POWER_OFF: 0x03,
  AUTO_POWER_OFF: 0x04,
  AUTO_POWER_OFF_WEARING_DETECTION: 0x05,
  BATTERY_WITH_THRESHOLD: 0x08,
  LR_BATTERY_WITH_THRESHOLD: 0x09,
  CRADLE_BATTERY_WITH_THRESHOLD: 0x0a,
});

export const BatteryChargingStatus = Object.freeze({
  NOT_CHARGING: 0x00,
  CHARGING: 0x01,
  UNKNOWN: 0x02,
  CHARGED: 0x03,
});

export const CommonInquiredType = Object.freeze({
  AUDIO_CODEC: 0x02,
  UPSCALING_EFFECT: 0x03,
});

export const AudioCodec = Object.freeze({
  UNSETTLED: 0x00,
  SBC: 0x01,
  AAC: 0x02,
  LDAC: 0x10,
  APT_X: 0x20,
  APT_X_HD: 0x21,
  LC3: 0x30,
  OTHER: 0xff,
});

export const AUDIO_CODEC_NAMES = Object.freeze({
  0x00: '—',
  0x01: 'SBC',
  0x02: 'AAC',
  0x10: 'LDAC',
  0x20: 'aptX',
  0x21: 'aptX HD',
  0x30: 'LC3',
  0xff: 'Other',
});

/* ── NC / ASM Enums ───────────────────────────────────────────────────────── */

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

/* ── Equalizer Enums ──────────────────────────────────────────────────────── */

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
});

export const EqEbbInquiredType = Object.freeze({
  PRESET_EQ: 0x00,
  EBB: 0x01,
  PRESET_EQ_NONCUSTOMIZABLE: 0x02,
  PRESET_EQ_AND_ULT_MODE: 0x03,
  PRESET_EQ_AND_ERRORCODE: 0x04,
});

export const EqPresetId = Object.freeze({
  // Standard Music Presets (0x00–0x07)
  OFF: 0x00,
  ROCK: 0x01,
  POP: 0x02,
  JAZZ: 0x03,
  DANCE: 0x04,
  EDM: 0x05,
  R_AND_B_HIP_HOP: 0x06,
  ACOUSTIC: 0x07,
  // Reserved (0x08–0x0F)
  RESERVED_FOR_FUTURE_NO8: 0x08,
  RESERVED_FOR_FUTURE_NO9: 0x09,
  RESERVED_FOR_FUTURE_NO10: 0x0a,
  RESERVED_FOR_FUTURE_NO11: 0x0b,
  RESERVED_FOR_FUTURE_NO12: 0x0c,
  RESERVED_FOR_FUTURE_NO13: 0x0d,
  RESERVED_FOR_FUTURE_NO14: 0x0e,
  RESERVED_FOR_FUTURE_NO15: 0x0f,
  // Character / Boost Presets (0x10–0x17)
  BRIGHT: 0x10,
  EXCITED: 0x11,
  MELLOW: 0x12,
  RELAXED: 0x13,
  VOCAL: 0x14,
  TREBLE: 0x15,
  BASS: 0x16,
  SPEECH: 0x17,
  // Reserved (0x18–0x1F)
  RESERVED_FOR_FUTURE_NO24: 0x18,
  RESERVED_FOR_FUTURE_NO25: 0x19,
  RESERVED_FOR_FUTURE_NO26: 0x1a,
  RESERVED_FOR_FUTURE_NO27: 0x1b,
  RESERVED_FOR_FUTURE_NO28: 0x1c,
  RESERVED_FOR_FUTURE_NO29: 0x1d,
  RESERVED_FOR_FUTURE_NO30: 0x1e,
  RESERVED_FOR_FUTURE_NO31: 0x1f,
  // Gaming / FPS Presets (0x20–0x23)
  GAMING_EQ: 0x20,
  FPS_1: 0x21,
  FPS_2: 0x22,
  FPS_3: 0x23,
  // 10-Band / Tone Presets (0x30–0x33)
  HEAVY: 0x30,
  CLEAR: 0x31,
  HARD: 0x32,
  SOFT: 0x33,
  // Manual & User Custom Presets (0xA0–0xA5)
  CUSTOM: 0xa0,
  USER_SETTING1: 0xa1,
  USER_SETTING2: 0xa2,
  USER_SETTING3: 0xa3,
  USER_SETTING4: 0xa4,
  USER_SETTING5: 0xa5,
  // Creators' EQ / Artist Collaboration Presets (0xB0–0xBB)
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
  // Sentinel
  UNSPECIFIED: 0xff,
});

// Exact English labels from EqResourceMap$EqPresetIdResourceMap + res/values/strings.xml
export const EQ_PRESET_LABELS = Object.freeze({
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

// Exact descriptions from res/values/strings.xml (EQ_Preset_*_Description)
export const EQ_PRESET_DESCRIPTIONS = Object.freeze({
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
]);

/**
 * Resolve a preset display label matching Sony Sound Connect's EqResourceMap.d:
 * - Standard / fixed-word presets use the localized app label.
 * - ARTIST_COLLAB1..12 (0xB0–0xBB) and reserved/unknown presets use the
 *   UTF-8 name reported by the headphones in EQEBB_RET_CAPABILITY when present.
 */
export function getEqPresetLabel(id, deviceName = '') {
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
});

/* ── System / Tap / Speak-to-Chat / Eartip Enums ──────────────────────────── */

export const SystemInquiredType = Object.freeze({
  VIBRATOR: 0x00,
  PLAYBACK_CONTROL_BY_WEARING: 0x01,
  SMART_TALKING_MODE_TYPE1: 0x02,
  ASSIGNABLE_SETTINGS: 0x03,
  VOICE_ASSISTANT_SETTINGS: 0x04,
  WEARING_STATUS_DETECTOR: 0x06,
  EARPIECE_SELECTION: 0x07,
  SMART_TALKING_MODE_TYPE2: 0x0c,
  ASSIGNABLE_SETTINGS_WITH_LIMITATION: 0x0e,
});

export const AssignableKey = Object.freeze({
  LEFT_SIDE: 0x00,
  RIGHT_SIDE: 0x01,
  CUSTOM: 0x02,
  C: 0x03,
  NC_AMB_KEY: 0x04,
  NC_AMBIENT_KEY: 0x05,
});

export const ASSIGNABLE_KEY_LABELS = Object.freeze({
  0x00: 'Left Earbud',
  0x01: 'Right Earbud',
  0x02: 'Custom Button',
  0x03: 'C Button',
  0x04: 'NC/AMB Button',
  0x05: 'NC/Ambient Button',
});

export const AssignableKeyType = Object.freeze({
  TOUCH_SENSOR: 0x00,
  BUTTON: 0x01,
  FACE_TAP: 0x02,
});

export const AssignablePreset = Object.freeze({
  AMBIENT_SOUND_CONTROL: 0x00,
  VOLUME_CONTROL: 0x10,
  PLAYBACK_CONTROL: 0x20,
  TRACK_CONTROL: 0x21,
  PLAYBACK_CONTROL_VA_LIMIT: 0x22,
  VOICE_RECOGNITION: 0x30,
  GOOGLE_ASSIST: 0x31,
  AMAZON_ALEXA: 0x32,
  AMBIENT_SOUND_CONTROL_QUICK_ACCESS: 0x35,
  QUICK_ACCESS: 0x36,
  AMBIENT_SOUND_CONTROL_MIC: 0x45,
  NO_FUNCTION: 0xff,
});

export const ASSIGNABLE_PRESET_LABELS = Object.freeze({
  0x00: 'Ambient Sound Control',
  0x10: 'Volume Control',
  0x20: 'Playback Control',
  0x21: 'Track Control',
  0x22: 'Playback Control',
  0x30: 'Voice Assistant',
  0x31: 'Google Assistant',
  0x32: 'Amazon Alexa',
  0x35: 'Ambient Sound + Quick Access',
  0x36: 'Quick Access',
  0x45: 'Ambient Sound + Mic Mute',
  0x46: 'Listening Mode + Quick Access',
  0x47: 'Ambient Sound + Listening Mode',
  0x70: 'Chat Mix',
  0x71: 'Custom 1',
  0x72: 'Custom 2',
  0xff: 'Not Assigned',
});

export const EarpieceModeStatus = Object.freeze({
  MODE_OUT: 0x00,
  MODE_IN: 0x01,
});

export const EarpieceOperation = Object.freeze({
  DETECTION_START: 0x00,
  DETECTION_CANCEL: 0x01,
  DETECTION_START_FORCEFUL: 0x02,
});

export const EarpieceOperationStatus = Object.freeze({
  NOT_STARTED: 0x00,
  STARTED: 0x01,
  COMPLETED_SUCCESSFULLY: 0x02,
  COMPLETED_UNSUCCESSFULLY: 0x03,
});

export const EarpieceOperationErrorCode = Object.freeze({
  NO_ERROR: 0x00,
  LEFT_CONNECTION_ERROR: 0x01,
  RIGHT_CONNECTION_ERROR: 0x02,
  FUNCTION_UNAVAILABLE_ERROR: 0x03,
  LEFT_FITTING_ERROR: 0x04,
  RIGHT_FITTING_ERROR: 0x05,
  BOTH_FITTING_ERROR: 0x06,
  MEASURING_ERROR: 0x07,
});

export const EARPIECE_ERROR_MESSAGES = Object.freeze({
  0x00: 'No error',
  0x01: 'Left earbud is not connected.',
  0x02: 'Right earbud is not connected.',
  0x03: 'Fit test is currently unavailable (check that no call or incompatible mode is active).',
  0x04: 'Left earbud is not properly worn in ear.',
  0x05: 'Right earbud is not properly worn in ear.',
  0x06: 'Both earbuds must be worn in your ears.',
  0x07: 'Measurement failed due to noise or movement — try again in a quiet environment.',
});

export const EarpieceModeResultCode = Object.freeze({
  NO_ERROR: 0x00,
  FORCEFULLY_CHANGED_FROM_ACC_BY_GENERAL_ERROR: 0x01,
});

export const EarpieceResult = Object.freeze({
  GOOD: 0x00,
  POOR: 0x01,
});

export const EarpieceSeries = Object.freeze({
  OTHER: 0x00,
  POLYURETHANE: 0x01,
  HYBRID: 0x02,
  SOFT_FITTING: 0x03,
  NOT_DETERMINED: 0xff,
});

export const EarpieceSize = Object.freeze({
  SS: 0x00,
  S: 0x01,
  M: 0x02,
  L: 0x03,
  LL: 0x04,
  NOT_DETERMINED: 0xff,
});

export const DetectSensitivity = Object.freeze({
  AUTO: 0x00,
  HIGH: 0x01,
  LOW: 0x02,
});

export const ModeOutTime = Object.freeze({
  FAST: 0x00,
  MID: 0x01,
  SLOW: 0x02,
  NONE: 0x03,
});

export const VoiceAssistant = Object.freeze({
  VOICE_RECOGNITION: 0x30,
  GOOGLE_ASSISTANT: 0x31,
  AMAZON_ALEXA: 0x32,
  TENCENT_XIAOWEI: 0x33,
  SONY_VOICE_ASSISTANT: 0x34,
  ENABLED_IN_OTHER_DEVICE: 0x3f,
  NO_FUNCTION: 0xff,
});

export const VOICE_ASSISTANT_LABELS = Object.freeze({
  0x30: 'Voice Recognition (Phone Assistant)',
  0x31: 'Google Assistant',
  0x32: 'Amazon Alexa',
  0x33: 'Tencent Xiaowei',
  0x34: 'Sony Voice Assistant',
  0x3f: 'Enabled on Another Device',
  0xff: 'Disabled',
});

/* ── Audio Quality, Power & Table 2 Peripheral / Voice Guidance Enums ─────── */

export const AudioInquiredType = Object.freeze({
  CONNECTION_MODE: 0x00,
  UPSCALING: 0x01,
  CONNECTION_MODE_WITH_LDAC_STATUS: 0x02,
  UPSCALING_AUTO_OFF_WITH_DISABLE_REASON: 0x0b,
});

export const PriorMode = Object.freeze({
  SOUND_QUALITY_PRIOR: 0x00,
  CONNECTION_QUALITY_PRIOR: 0x01,
  LOW_LATENCY_PRIOR_BETA: 0x02,
});

export const UpscalingTypeAutoOff = Object.freeze({
  OFF: 0x00,
  AUTO: 0x01,
});

export const AutoPowerOffElement = Object.freeze({
  MIN_5: 0x00,
  MIN_30: 0x01,
  MIN_60: 0x02,
  MIN_180: 0x03,
  MIN_15: 0x04,
  WHEN_REMOVED: 0x10,
  DISABLE: 0x11,
});

export const PowerOffSettingValue = Object.freeze({
  USER_POWER_OFF: 0x01,
});

export const PeripheralInquiredType = Object.freeze({
  PAIRING_DEVICE_MANAGEMENT_CLASSIC_BT: 0x00,
  SOURCE_SWITCH_CONTROL: 0x01,
  PAIRING_DEVICE_MANAGEMENT_WITH_COD: 0x02,
});

export const ConnectivityActionType = Object.freeze({
  DISCONNECT: 0x00,
  CONNECT: 0x01,
  UNPAIR: 0x02,
});

export const PeripheralBluetoothMode = Object.freeze({
  NORMAL_MODE: 0x00,
  INQUIRY_SCAN_MODE: 0x01,
});

export const VoiceGuidanceInquiredType = Object.freeze({
  MTK_NO_LANG: 0x00,
  MTK_LANG: 0x01,
  SUPPORT_LANG: 0x02,
  ONLY_ON_OFF: 0x03,
  VOLUME: 0x20,
  VOLUME_5_STEPS: 0x21,
});

/* ── Lookup Maps ──────────────────────────────────────────────────────────── */

const COMMAND_NAMES = Object.freeze(
  Object.fromEntries(Object.entries(Command).map(([name, code]) => [code, name]))
);

const COMMAND_T2_NAMES = Object.freeze(
  Object.fromEntries(Object.entries(CommandTable2).map(([name, code]) => [code, name]))
);

const DATA_TYPE_NAMES = Object.freeze(
  Object.fromEntries(Object.entries(DataType).map(([name, code]) => [code, name]))
);

const INQUIRED_TYPE_LABELS = Object.freeze({
  0x16: '0x16 (Dual/Single + ASM)',
  0x17: '0x17 (Dual NC + ASM)',
  0x19: '0x19 (Dual NC + ASM + Auto)',
});

/* ── Hex, Checksum & Escaping ─────────────────────────────────────────────── */

export function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
}

export function hexByte(b) {
  return `0x${(b & 0xff).toString(16).toUpperCase().padStart(2, '0')}`;
}

export function inquiredTypeLabel(type) {
  return INQUIRED_TYPE_LABELS[type] || hexByte(type);
}

export function computeChecksum(bytes) {
  let sum = 0;
  for (let i = 0; i < bytes.length; i++) {
    sum = (sum + bytes[i]) & 0xff;
  }
  return sum;
}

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

/* ── 1. Connect / Device Info / Support Function / Battery / Codec ────────── */

export function buildGetProtocolInfoPayload() {
  return new Uint8Array([Command.CONNECT_GET_PROTOCOL_INFO, 0x00]);
}

export function buildGetDeviceInfoPayload(deviceInfoType) {
  return new Uint8Array([Command.CONNECT_GET_DEVICE_INFO, deviceInfoType & 0xff]);
}

export function parseDeviceInfoPayload(payload) {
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

export function buildGetSupportFunctionPayload() {
  return new Uint8Array([Command.CONNECT_GET_SUPPORT_FUNCTION, 0x00]);
}

export function parseSupportFunctionPayload(payload) {
  if (!payload || payload.length < 3 || payload[0] !== Command.CONNECT_RET_SUPPORT_FUNCTION) {
    return null;
  }
  const count = payload[2];
  const functions = [];
  for (let i = 0; i < count; i++) {
    const off = 3 + i * 2;
    if (off + 1 >= payload.length) break;
    functions.push({ type: payload[off], priority: payload[off + 1] });
  }
  return { count, functions };
}

export function buildGetCommonStatusPayload(inquiredType) {
  return new Uint8Array([Command.COMMON_GET_STATUS, inquiredType & 0xff]);
}

export function parseCodecStatusPayload(payload) {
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

export function buildGetPowerStatusPayload(inquiredType) {
  return new Uint8Array([Command.POWER_GET_STATUS, inquiredType & 0xff]);
}

export function parsePowerStatusPayload(payload) {
  if (!payload || payload.length < 4) return null;
  const cmd = payload[0];
  if (cmd !== Command.POWER_RET_STATUS && cmd !== Command.POWER_NTFY_STATUS) return null;
  const type = payload[1];

  if (
    type === PowerInquiredType.LEFT_RIGHT_BATTERY ||
    type === PowerInquiredType.LR_BATTERY_WITH_THRESHOLD
  ) {
    if (payload.length < 6) return null;
    return {
      kind: 'lr',
      inquiredType: type,
      leftLevel: payload[2],
      leftCharging: payload[3],
      rightLevel: payload[4],
      rightCharging: payload[5],
    };
  }

  if (
    type === PowerInquiredType.CRADLE_BATTERY ||
    type === PowerInquiredType.CRADLE_BATTERY_WITH_THRESHOLD
  ) {
    return {
      kind: 'cradle',
      inquiredType: type,
      level: payload[2],
      charging: payload[3],
    };
  }

  if (
    type === PowerInquiredType.BATTERY ||
    type === PowerInquiredType.BATTERY_WITH_THRESHOLD
  ) {
    return {
      kind: 'single',
      inquiredType: type,
      level: payload[2],
      charging: payload[3],
    };
  }

  return null;
}

/* ── 2. ANC & Ambient Sound (NCASM_*) ─────────────────────────────────────── */

export function buildGetNcAsmCapabilityPayload(inquiredType) {
  return new Uint8Array([Command.NCASM_GET_CAPABILITY, inquiredType & 0xff]);
}

export function buildGetNcAsmParamPayload(inquiredType) {
  return new Uint8Array([Command.NCASM_GET_PARAM, inquiredType & 0xff]);
}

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
    const ncByte = mode === 'nc' ? ncValue || NcValue.ON_DUAL : NcValue.OFF;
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

/* ── 3. Equalizer (EQEBB_*) ───────────────────────────────────────────────── */

export function buildGetEqCapabilityPayload(
  inquiredType = EqEbbInquiredType.PRESET_EQ,
  displayLanguage = DisplayLanguage.ENGLISH
) {
  return new Uint8Array([
    Command.EQEBB_GET_CAPABILITY,
    inquiredType & 0xff,
    displayLanguage & 0xff,
  ]);
}

export function parseEqCapabilityPayload(payload) {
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
  const presets = [];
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

export function buildGetEqExtendedInfoPayload(inquiredType = EqEbbInquiredType.PRESET_EQ) {
  return new Uint8Array([Command.EQEBB_GET_EXTENDED_INFO, inquiredType & 0xff]);
}

export function parseEqExtendedInfoPayload(payload) {
  if (!payload || payload.length < 3 || payload[0] !== Command.EQEBB_RET_EXTENDED_INFO) {
    return null;
  }
  const inquiredType = payload[1];
  const bandCount = payload[2];
  const bands = [];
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

export function buildGetEqParamPayload(inquiredType = EqEbbInquiredType.PRESET_EQ) {
  return new Uint8Array([Command.EQEBB_GET_PARAM, inquiredType & 0xff]);
}

export function buildSetEqParamPayload({
  inquiredType = EqEbbInquiredType.PRESET_EQ,
  presetId,
  bandSteps = [],
}) {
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

export function parseEqParamPayload(payload) {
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
  const bandSteps = [];
  for (let i = 0; i < bandCount && 4 + i < payload.length; i++) {
    bandSteps.push(payload[4 + i]);
  }
  return { command: cmd, inquiredType, presetId, bandSteps };
}

/* ── 4. Tap / Touch Control Settings (SYSTEM_* Assignable Settings) ───────── */

export function buildGetSystemCapabilityPayload(inquiredType) {
  return new Uint8Array([Command.SYSTEM_GET_CAPABILITY, inquiredType & 0xff]);
}

export function buildGetSystemStatusPayload(inquiredType) {
  return new Uint8Array([Command.SYSTEM_GET_STATUS, inquiredType & 0xff]);
}

export function buildGetSystemParamPayload(inquiredType) {
  return new Uint8Array([Command.SYSTEM_GET_PARAM, inquiredType & 0xff]);
}

export function buildGetSystemExtParamPayload(inquiredType) {
  return new Uint8Array([Command.SYSTEM_GET_EXT_PARAM, inquiredType & 0xff]);
}

export function parseAssignableCapabilityPayload(payload) {
  if (!payload || payload.length < 3 || payload[0] !== Command.SYSTEM_RET_CAPABILITY) {
    return null;
  }
  const inquiredType = payload[1];
  if (
    inquiredType !== SystemInquiredType.ASSIGNABLE_SETTINGS &&
    inquiredType !== SystemInquiredType.ASSIGNABLE_SETTINGS_WITH_LIMITATION
  ) {
    return null;
  }
  const keyCount = payload[2];
  const keys = [];
  let off = 3;
  for (let k = 0; k < keyCount && off + 3 < payload.length; k++) {
    const key = payload[off++];
    const keyType = payload[off++];
    const defaultPreset = payload[off++];
    const presetCount = payload[off++];
    const presets = [];
    for (let p = 0; p < presetCount && off + 2 < payload.length; p++) {
      const preset = payload[off++];
      const fixedActionCount = payload[off++];
      const customActionCount = payload[off++];
      const actions = [];
      for (let a = 0; a < fixedActionCount && off + 1 < payload.length; a++) {
        actions.push({ action: payload[off++], func: payload[off++] });
      }
      for (let c = 0; c < customActionCount && off + 2 < payload.length; c++) {
        const action = payload[off++];
        const defaultFunc = payload[off++];
        const candCount = payload[off++];
        const candidates = [];
        for (let ci = 0; ci < candCount && off < payload.length; ci++) {
          candidates.push(payload[off++]);
        }
        actions.push({ action, func: defaultFunc, candidates });
      }
      presets.push({
        preset,
        label: ASSIGNABLE_PRESET_LABELS[preset] || `Preset ${hexByte(preset)}`,
        actions,
      });
    }
    keys.push({
      key,
      keyType,
      defaultPreset,
      label: ASSIGNABLE_KEY_LABELS[key] || `Key ${hexByte(key)}`,
      presets,
    });
  }
  return { inquiredType, keys };
}

export function buildSetAssignableParamPayload(
  presets,
  inquiredType = SystemInquiredType.ASSIGNABLE_SETTINGS
) {
  const out = new Uint8Array(3 + presets.length);
  out[0] = Command.SYSTEM_SET_PARAM;
  out[1] = inquiredType & 0xff;
  out[2] = presets.length & 0xff;
  for (let i = 0; i < presets.length; i++) {
    out[3 + i] = presets[i] & 0xff;
  }
  return out;
}

export function parseAssignableStatusPayload(payload) {
  if (!payload || payload.length < 4) return null;
  const cmd = payload[0];
  if (cmd !== Command.SYSTEM_RET_STATUS && cmd !== Command.SYSTEM_NTFY_STATUS) {
    return null;
  }
  const inquiredType = payload[1];
  if (
    inquiredType !== SystemInquiredType.ASSIGNABLE_SETTINGS &&
    inquiredType !== SystemInquiredType.ASSIGNABLE_SETTINGS_WITH_LIMITATION
  ) {
    return null;
  }
  const count = payload[2];
  const enabled = [];
  for (let i = 0; i < count && 3 + i < payload.length; i++) {
    enabled.push(payload[3 + i] === EnableDisable.ENABLE);
  }
  return { command: cmd, inquiredType, enabled };
}

export function parseAssignableParamPayload(payload) {
  if (!payload || payload.length < 4) return null;
  const cmd = payload[0];
  if (
    cmd !== Command.SYSTEM_RET_PARAM &&
    cmd !== Command.SYSTEM_SET_PARAM &&
    cmd !== Command.SYSTEM_NTFY_PARAM
  ) {
    return null;
  }
  const inquiredType = payload[1];
  if (
    inquiredType !== SystemInquiredType.ASSIGNABLE_SETTINGS &&
    inquiredType !== SystemInquiredType.ASSIGNABLE_SETTINGS_WITH_LIMITATION
  ) {
    return null;
  }
  const count = payload[2];
  const presets = [];
  for (let i = 0; i < count && 3 + i < payload.length; i++) {
    presets.push(payload[3 + i]);
  }
  return { command: cmd, inquiredType, presets };
}

/* ── 5. Device Switching & Multipoint (Table 2, DataType.DATA_MDR_NO2) ────── */

export function buildGetPeripheralStatusPayload(
  inquiredType = PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD
) {
  return new Uint8Array([CommandTable2.PERI_GET_STATUS, inquiredType & 0xff]);
}

export function buildSetPeripheralStatusPayload({
  inquiredType = PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD,
  bluetoothMode = PeripheralBluetoothMode.NORMAL_MODE,
  enabled = true,
}) {
  return new Uint8Array([
    CommandTable2.PERI_SET_STATUS,
    inquiredType & 0xff,
    bluetoothMode & 0xff,
    enabled ? EnableDisable.ENABLE : EnableDisable.DISABLE,
  ]);
}

export function parsePeripheralStatusPayload(payload) {
  if (!payload || payload.length < 4) return null;
  const cmd = payload[0];
  if (
    cmd !== CommandTable2.PERI_RET_STATUS &&
    cmd !== CommandTable2.PERI_SET_STATUS &&
    cmd !== CommandTable2.PERI_NTFY_STATUS
  ) {
    return null;
  }
  const inquiredType = payload[1];
  if (
    inquiredType !== PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_CLASSIC_BT &&
    inquiredType !== PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD
  ) {
    return null;
  }
  return {
    inquiredType,
    bluetoothMode: payload[2],
    pairingMode: payload[2] === PeripheralBluetoothMode.INQUIRY_SCAN_MODE,
    enabled: payload[3] === EnableDisable.ENABLE,
  };
}

export function buildGetPeripheralParamPayload(
  inquiredType = PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD
) {
  return new Uint8Array([CommandTable2.PERI_GET_PARAM, inquiredType & 0xff]);
}

export function parsePeripheralDevicesPayload(payload) {
  if (!payload || payload.length < 3) return null;
  const cmd = payload[0];
  if (cmd !== CommandTable2.PERI_RET_PARAM && cmd !== CommandTable2.PERI_NTFY_PARAM) {
    return null;
  }
  const inquiredType = payload[1];
  const hasCod = inquiredType === PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD;
  if (
    inquiredType !== PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_CLASSIC_BT &&
    !hasCod
  ) {
    return null;
  }

  const deviceCount = payload[2];
  const devices = [];
  let off = 3;
  for (let i = 0; i < deviceCount; i++) {
    const headerLen = hasCod ? 22 : 19;
    if (off + headerLen > payload.length) break;
    const mac = textDecoder.decode(payload.subarray(off, off + 17));
    const connectedIndex = payload[off + 17];
    let cod = 0xffffff;
    let nameLen;
    let nameOff;
    if (hasCod) {
      cod = (payload[off + 18] << 16) | (payload[off + 19] << 8) | payload[off + 20];
      nameLen = payload[off + 21];
      nameOff = off + 22;
    } else {
      nameLen = payload[off + 18];
      nameOff = off + 19;
    }
    const name = textDecoder.decode(
      payload.subarray(nameOff, Math.min(payload.length, nameOff + nameLen))
    );
    devices.push({
      mac,
      connectedIndex,
      connected: connectedIndex > 0,
      cod,
      name: name || mac,
    });
    off = nameOff + nameLen;
  }
  const activeIndex = off < payload.length ? payload[off] : 0;
  return { inquiredType, devices, activeIndex };
}

export function buildPeripheralActionPayload({
  inquiredType = PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD,
  action,
  mac,
}) {
  const macBytes = textEncoder.encode(mac);
  if (macBytes.length !== 17) {
    throw new Error(`Invalid BT MAC address length: expected 17 ASCII bytes, got ${macBytes.length}`);
  }
  const out = new Uint8Array(3 + 17);
  out[0] = CommandTable2.PERI_SET_EXTENDED_PARAM;
  out[1] = inquiredType & 0xff;
  out[2] = action & 0xff;
  out.set(macBytes, 3);
  return out;
}

export function buildSourceSwitchPayload(mac) {
  const macBytes = textEncoder.encode(mac);
  if (macBytes.length !== 17) {
    throw new Error(`Invalid BT MAC address length: expected 17 ASCII bytes, got ${macBytes.length}`);
  }
  const out = new Uint8Array(2 + 17);
  out[0] = CommandTable2.PERI_SET_EXTENDED_PARAM;
  out[1] = PeripheralInquiredType.SOURCE_SWITCH_CONTROL;
  out.set(macBytes, 2);
  return out;
}

/* ── 6. Eartip Fit Test (WEARING_STATUS_DETECTOR = 0x06) ──────────────────── */

export function buildSetEarpieceModePayload(enter, numSelected = 1) {
  return new Uint8Array([
    Command.SYSTEM_SET_STATUS,
    SystemInquiredType.WEARING_STATUS_DETECTOR,
    enter ? EarpieceModeStatus.MODE_IN : EarpieceModeStatus.MODE_OUT,
    numSelected & 0xff,
  ]);
}

export function buildSetEarpieceOperationPayload({
  operation,
  index = 0,
  series = EarpieceSeries.POLYURETHANE,
  size = EarpieceSize.NOT_DETERMINED,
}) {
  return new Uint8Array([
    Command.SYSTEM_SET_PARAM,
    SystemInquiredType.WEARING_STATUS_DETECTOR,
    operation & 0xff,
    index & 0xff,
    series & 0xff,
    size & 0xff,
  ]);
}

export function parseEarpieceModeStatusPayload(payload) {
  if (!payload || payload.length < 6) return null;
  const cmd = payload[0];
  if (cmd !== Command.SYSTEM_RET_STATUS && cmd !== Command.SYSTEM_NTFY_STATUS) return null;
  if (payload[1] !== SystemInquiredType.WEARING_STATUS_DETECTOR) return null;
  return {
    enabled: payload[2] === EnableDisable.ENABLE,
    modeIn: payload[3] === EarpieceModeStatus.MODE_IN,
    numSelected: payload[4],
    resultCode: payload[5],
  };
}

export function parseEarpieceOperationStatusPayload(payload) {
  if (!payload || payload.length < 3) return null;
  const cmd = payload[0];
  if (cmd !== Command.SYSTEM_RET_PARAM && cmd !== Command.SYSTEM_NTFY_PARAM) return null;
  if (payload[1] !== SystemInquiredType.WEARING_STATUS_DETECTOR) return null;
  return {
    status: payload[2],
    errorCode: payload.length > 3 ? payload[3] : 0,
  };
}

export function parseEarpieceResultPayload(payload) {
  if (!payload || payload.length < 4) return null;
  const cmd = payload[0];
  if (cmd !== Command.SYSTEM_RET_EXT_PARAM && cmd !== Command.SYSTEM_NTFY_EXT_PARAM) return null;
  if (payload[1] !== SystemInquiredType.WEARING_STATUS_DETECTOR) return null;
  return {
    left: payload[2],
    right: payload[3],
    leftGood: payload[2] === EarpieceResult.GOOD,
    rightGood: payload[3] === EarpieceResult.GOOD,
  };
}

/* ── 7. Quick-Win Settings ────────────────────────────────────────────────── */

export function buildSetVoiceAssistantPayload(voiceAssistant) {
  return new Uint8Array([
    Command.SYSTEM_SET_PARAM,
    SystemInquiredType.VOICE_ASSISTANT_SETTINGS,
    voiceAssistant & 0xff,
  ]);
}

export function parseVoiceAssistantPayload(payload) {
  if (!payload || payload.length < 3) return null;
  const cmd = payload[0];
  if (
    cmd !== Command.SYSTEM_RET_PARAM &&
    cmd !== Command.SYSTEM_SET_PARAM &&
    cmd !== Command.SYSTEM_NTFY_PARAM
  ) {
    return null;
  }
  if (payload[1] !== SystemInquiredType.VOICE_ASSISTANT_SETTINGS) return null;
  const voiceAssistant = payload[2];
  return {
    command: cmd,
    voiceAssistant,
    enabled: voiceAssistant !== VoiceAssistant.NO_FUNCTION,
    label: VOICE_ASSISTANT_LABELS[voiceAssistant] || hexByte(voiceAssistant),
  };
}

export function buildSetSpeakToChatParamPayload({
  inquiredType = SystemInquiredType.SMART_TALKING_MODE_TYPE2,
  enabled,
  preview = false,
}) {
  return new Uint8Array([
    Command.SYSTEM_SET_PARAM,
    inquiredType & 0xff,
    enabled ? OnOffSettingValue.ON : OnOffSettingValue.OFF,
    preview ? OnOffSettingValue.ON : OnOffSettingValue.OFF,
  ]);
}

export function parseSpeakToChatParamPayload(payload) {
  if (!payload || payload.length < 4) return null;
  const cmd = payload[0];
  if (
    cmd !== Command.SYSTEM_RET_PARAM &&
    cmd !== Command.SYSTEM_SET_PARAM &&
    cmd !== Command.SYSTEM_NTFY_PARAM
  ) {
    return null;
  }
  const inquiredType = payload[1];
  if (
    inquiredType !== SystemInquiredType.SMART_TALKING_MODE_TYPE1 &&
    inquiredType !== SystemInquiredType.SMART_TALKING_MODE_TYPE2
  ) {
    return null;
  }
  return {
    inquiredType,
    enabled: payload[2] === OnOffSettingValue.ON,
    preview: payload[3] === OnOffSettingValue.ON,
  };
}

export function buildSetSpeakToChatExtParamPayload({
  inquiredType = SystemInquiredType.SMART_TALKING_MODE_TYPE2,
  sensitivity = DetectSensitivity.AUTO,
  modeOutTime = ModeOutTime.MID,
  voiceFocus = false,
}) {
  if (inquiredType === SystemInquiredType.SMART_TALKING_MODE_TYPE1) {
    return new Uint8Array([
      Command.SYSTEM_SET_EXT_PARAM,
      SystemInquiredType.SMART_TALKING_MODE_TYPE1,
      sensitivity & 0xff,
      voiceFocus ? OnOffSettingValue.ON : OnOffSettingValue.OFF,
      modeOutTime & 0xff,
    ]);
  }
  return new Uint8Array([
    Command.SYSTEM_SET_EXT_PARAM,
    SystemInquiredType.SMART_TALKING_MODE_TYPE2,
    sensitivity & 0xff,
    modeOutTime & 0xff,
  ]);
}

export function parseSpeakToChatExtParamPayload(payload) {
  if (!payload || payload.length < 4) return null;
  const cmd = payload[0];
  if (
    cmd !== Command.SYSTEM_RET_EXT_PARAM &&
    cmd !== Command.SYSTEM_SET_EXT_PARAM &&
    cmd !== Command.SYSTEM_NTFY_EXT_PARAM
  ) {
    return null;
  }
  const inquiredType = payload[1];
  if (inquiredType === SystemInquiredType.SMART_TALKING_MODE_TYPE1 && payload.length >= 5) {
    return {
      inquiredType,
      sensitivity: payload[2],
      voiceFocus: payload[3] === OnOffSettingValue.ON,
      modeOutTime: payload[4],
    };
  }
  if (inquiredType === SystemInquiredType.SMART_TALKING_MODE_TYPE2) {
    return {
      inquiredType,
      sensitivity: payload[2],
      modeOutTime: payload[3],
    };
  }
  return null;
}

export function buildGetAudioParamPayload(inquiredType) {
  return new Uint8Array([Command.AUDIO_GET_PARAM, inquiredType & 0xff]);
}

export function buildSetConnectionModePayload(
  priorMode,
  inquiredType = AudioInquiredType.CONNECTION_MODE
) {
  return new Uint8Array([Command.AUDIO_SET_PARAM, inquiredType & 0xff, priorMode & 0xff]);
}

export function parseConnectionModePayload(payload) {
  if (!payload || payload.length < 3) return null;
  const cmd = payload[0];
  if (
    cmd !== Command.AUDIO_RET_PARAM &&
    cmd !== Command.AUDIO_SET_PARAM &&
    cmd !== Command.AUDIO_NTFY_PARAM
  ) {
    return null;
  }
  const inquiredType = payload[1];
  if (
    inquiredType !== AudioInquiredType.CONNECTION_MODE &&
    inquiredType !== AudioInquiredType.CONNECTION_MODE_WITH_LDAC_STATUS
  ) {
    return null;
  }
  return { inquiredType, priorMode: payload[2] };
}

export function buildSetUpscalingPayload(enabled, inquiredType = AudioInquiredType.UPSCALING) {
  return new Uint8Array([
    Command.AUDIO_SET_PARAM,
    inquiredType & 0xff,
    enabled ? UpscalingTypeAutoOff.AUTO : UpscalingTypeAutoOff.OFF,
  ]);
}

export function parseUpscalingPayload(payload) {
  if (!payload || payload.length < 3) return null;
  const cmd = payload[0];
  if (
    cmd !== Command.AUDIO_RET_PARAM &&
    cmd !== Command.AUDIO_SET_PARAM &&
    cmd !== Command.AUDIO_NTFY_PARAM
  ) {
    return null;
  }
  const inquiredType = payload[1];
  if (
    inquiredType !== AudioInquiredType.UPSCALING &&
    inquiredType !== AudioInquiredType.UPSCALING_AUTO_OFF_WITH_DISABLE_REASON
  ) {
    return null;
  }
  return { inquiredType, enabled: payload[2] === UpscalingTypeAutoOff.AUTO };
}

export function buildSetWearDetectionPayload(enabled) {
  return new Uint8Array([
    Command.SYSTEM_SET_PARAM,
    SystemInquiredType.PLAYBACK_CONTROL_BY_WEARING,
    enabled ? OnOffSettingValue.ON : OnOffSettingValue.OFF,
  ]);
}

export function parseWearDetectionPayload(payload) {
  if (!payload || payload.length < 3) return null;
  const cmd = payload[0];
  if (
    cmd !== Command.SYSTEM_RET_PARAM &&
    cmd !== Command.SYSTEM_SET_PARAM &&
    cmd !== Command.SYSTEM_NTFY_PARAM
  ) {
    return null;
  }
  if (payload[1] !== SystemInquiredType.PLAYBACK_CONTROL_BY_WEARING) return null;
  return { enabled: payload[2] === OnOffSettingValue.ON };
}

export function buildGetPowerParamPayload(inquiredType) {
  return new Uint8Array([Command.POWER_GET_PARAM, inquiredType & 0xff]);
}

export function buildSetAutoPowerOffPayload({
  inquiredType = PowerInquiredType.AUTO_POWER_OFF_WEARING_DETECTION,
  activeElement,
  lastActiveElement = AutoPowerOffElement.WHEN_REMOVED,
}) {
  const remembered =
    activeElement === AutoPowerOffElement.DISABLE ? lastActiveElement : activeElement;
  return new Uint8Array([
    Command.POWER_SET_PARAM,
    inquiredType & 0xff,
    activeElement & 0xff,
    remembered & 0xff,
  ]);
}

export function parseAutoPowerOffPayload(payload) {
  if (!payload || payload.length < 4) return null;
  const cmd = payload[0];
  if (
    cmd !== Command.POWER_RET_PARAM &&
    cmd !== Command.POWER_SET_PARAM &&
    cmd !== Command.POWER_NTFY_PARAM
  ) {
    return null;
  }
  const inquiredType = payload[1];
  if (
    inquiredType !== PowerInquiredType.AUTO_POWER_OFF &&
    inquiredType !== PowerInquiredType.AUTO_POWER_OFF_WEARING_DETECTION
  ) {
    return null;
  }
  return {
    inquiredType,
    activeElement: payload[2],
    lastActiveElement: payload[3],
  };
}

export function buildPowerOffPayload() {
  return new Uint8Array([
    Command.POWER_SET_PARAM,
    PowerInquiredType.POWER_OFF,
    PowerOffSettingValue.USER_POWER_OFF,
  ]);
}

export function buildGetVoiceGuidanceParamPayload(inquiredType) {
  return new Uint8Array([CommandTable2.VOICE_GUIDANCE_GET_PARAM, inquiredType & 0xff]);
}

export function buildSetVoiceGuidanceOnOffPayload(
  enabled,
  inquiredType = VoiceGuidanceInquiredType.ONLY_ON_OFF
) {
  return new Uint8Array([
    CommandTable2.VOICE_GUIDANCE_SET_PARAM,
    inquiredType & 0xff,
    enabled ? OnOffSettingValue.ON : OnOffSettingValue.OFF,
  ]);
}

export function parseVoiceGuidanceOnOffPayload(payload) {
  if (!payload || payload.length < 3) return null;
  const cmd = payload[0];
  if (
    cmd !== CommandTable2.VOICE_GUIDANCE_RET_PARAM &&
    cmd !== CommandTable2.VOICE_GUIDANCE_SET_PARAM &&
    cmd !== CommandTable2.VOICE_GUIDANCE_NTFY_PARAM
  ) {
    return null;
  }
  const inquiredType = payload[1];
  if (inquiredType > VoiceGuidanceInquiredType.ONLY_ON_OFF) return null;
  return { inquiredType, enabled: payload[2] === OnOffSettingValue.ON };
}

export function buildSetVoiceGuidanceVolumePayload(
  volume,
  inquiredType = VoiceGuidanceInquiredType.VOLUME
) {
  const clamped = Math.max(-2, Math.min(2, Math.round(volume)));
  return new Uint8Array([
    CommandTable2.VOICE_GUIDANCE_SET_PARAM,
    inquiredType & 0xff,
    clamped & 0xff,
  ]);
}

export function parseVoiceGuidanceVolumePayload(payload) {
  if (!payload || payload.length < 3) return null;
  const cmd = payload[0];
  if (
    cmd !== CommandTable2.VOICE_GUIDANCE_RET_PARAM &&
    cmd !== CommandTable2.VOICE_GUIDANCE_SET_PARAM &&
    cmd !== CommandTable2.VOICE_GUIDANCE_NTFY_PARAM
  ) {
    return null;
  }
  const inquiredType = payload[1];
  if (
    inquiredType !== VoiceGuidanceInquiredType.VOLUME &&
    inquiredType !== VoiceGuidanceInquiredType.VOLUME_5_STEPS
  ) {
    return null;
  }
  const raw = payload[2];
  const volume = raw > 127 ? raw - 256 : raw;
  return { inquiredType, volume };
}

/* ── Human-Readable Packet Log Formatter ──────────────────────────────────── */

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

  // Table 1 (DATA_MDR = 0x0C)
  if (dataType === DataType.DATA_MDR || dataType === DataType.SHOT_MDR) {
    const opcode = payload[0];
    const cmdName = COMMAND_NAMES[opcode] || `MDR_${hexByte(opcode)}`;

    const ncAsm = parseNcAsmParamPayload(payload);
    if (ncAsm) {
      const modeText = ncAsm.mode.toUpperCase();
      const extra =
        ncAsm.inquiredType === NcAsmInquiredType.DUAL_SEAMLESS_NA
          ? ` na=${ncAsm.noiseAdaptive ? 'ON' : 'OFF'}:${ncAsm.noiseAdaptiveSensitivity}`
          : '';
      return `${cmdName} [${hexByte(ncAsm.inquiredType)}] ${modeText} lvl=${ncAsm.asmLevel} voice=${ncAsm.voiceMode ? 'ON' : 'OFF'}${extra}`;
    }

    const devInfo = parseDeviceInfoPayload(payload);
    if (devInfo) {
      if (devInfo.modelName) return `${cmdName} MODEL="${devInfo.modelName}"`;
      if (devInfo.fwVersion) return `${cmdName} FW="${devInfo.fwVersion}"`;
      if (devInfo.series) return `${cmdName} ${devInfo.series} / ${devInfo.color}`;
    }

    const sup = parseSupportFunctionPayload(payload);
    if (sup) return `${cmdName} [T1] (${sup.functions.length} functions)`;

    const codec = parseCodecStatusPayload(payload);
    if (codec) return `${cmdName} CODEC=${codec.label}`;

    const batt = parsePowerStatusPayload(payload);
    if (batt) {
      if (batt.kind === 'lr') {
        return `${cmdName} L=${batt.leftLevel}% R=${batt.rightLevel}%`;
      }
      return `${cmdName} ${batt.kind.toUpperCase()}=${batt.level}%`;
    }

    const eq = parseEqParamPayload(payload);
    if (eq) {
      const presetName = EQ_PRESET_LABELS[eq.presetId] || hexByte(eq.presetId);
      return `${cmdName} preset=${presetName} bands=[${eq.bandSteps.join(',')}]`;
    }

    const assignStatus = parseAssignableStatusPayload(payload);
    if (assignStatus) {
      return `${cmdName} ASSIGN_STATUS=[${assignStatus.enabled.map((e) => (e ? 'EN' : 'DIS')).join(', ')}]`;
    }

    const assign = parseAssignableParamPayload(payload);
    if (assign) {
      return `${cmdName} ASSIGN=[${assign.presets.map((p) => ASSIGNABLE_PRESET_LABELS[p] || hexByte(p)).join(', ')}]`;
    }

    const earMode = parseEarpieceModeStatusPayload(payload);
    if (earMode) {
      return `${cmdName} EARTIP_MODE=${earMode.modeIn ? 'IN' : 'OUT'} (${earMode.enabled ? 'EN' : 'DIS'}, rc=${hexByte(earMode.resultCode)})`;
    }

    const earOp = parseEarpieceOperationStatusPayload(payload);
    if (earOp) {
      return `${cmdName} EARTIP_OP status=${hexByte(earOp.status)} err=${hexByte(earOp.errorCode)}`;
    }

    const stc = parseSpeakToChatParamPayload(payload);
    if (stc) return `${cmdName} SPEAK_TO_CHAT=${stc.enabled ? 'ON' : 'OFF'}`;

    const va = parseVoiceAssistantPayload(payload);
    if (va) return `${cmdName} VOICE_ASSISTANT=${va.label}`;

    const connMode = parseConnectionModePayload(payload);
    if (connMode) {
      return `${cmdName} BT_QUALITY=${connMode.priorMode === PriorMode.SOUND_QUALITY_PRIOR ? 'SOUND' : 'STABLE'}`;
    }

    const dsee = parseUpscalingPayload(payload);
    if (dsee) return `${cmdName} DSEE=${dsee.enabled ? 'AUTO' : 'OFF'}`;

    const wear = parseWearDetectionPayload(payload);
    if (wear) return `${cmdName} PAUSE_ON_REMOVE=${wear.enabled ? 'ON' : 'OFF'}`;

    const apo = parseAutoPowerOffPayload(payload);
    if (apo) return `${cmdName} AUTO_POWER_OFF=${hexByte(apo.activeElement)}`;

    const earRes = parseEarpieceResultPayload(payload);
    if (earRes) {
      return `${cmdName} EARTIP L=${earRes.leftGood ? 'GOOD' : 'POOR'} R=${earRes.rightGood ? 'GOOD' : 'POOR'}`;
    }

    if (payload.length >= 2) {
      return `${cmdName} [${hexByte(payload[1])}]`;
    }
    return cmdName;
  }

  // Table 2 (DATA_MDR_NO2 = 0x0E)
  if (dataType === DataType.DATA_MDR_NO2 || dataType === DataType.SHOT_MDR_NO2) {
    const opcode = payload[0];
    const cmdName = COMMAND_T2_NAMES[opcode] || `MDR2_${hexByte(opcode)}`;

    const sup = parseSupportFunctionPayload(payload);
    if (sup) return `${cmdName} [T2] (${sup.functions.length} functions)`;

    const peri = parsePeripheralDevicesPayload(payload);
    if (peri) return `${cmdName} [T2] (${peri.devices.length} devices)`;

    const periStatus = parsePeripheralStatusPayload(payload);
    if (periStatus) {
      return `${cmdName} [T2] multipoint=${periStatus.enabled ? 'ON' : 'OFF'} pairing=${periStatus.pairingMode ? 'ON' : 'OFF'}`;
    }

    const vgOnOff = parseVoiceGuidanceOnOffPayload(payload);
    if (vgOnOff) return `${cmdName} [T2] VOICE_GUIDANCE=${vgOnOff.enabled ? 'ON' : 'OFF'}`;

    const vgVol = parseVoiceGuidanceVolumePayload(payload);
    if (vgVol) return `${cmdName} [T2] VOICE_GUIDANCE_VOL=${vgVol.volume}`;

    if (payload.length >= 2) {
      return `${cmdName} [T2 ${hexByte(payload[1])}]`;
    }
    return `${cmdName} [T2]`;
  }

  return `${dtName} (${hexByte(payload[0])})`;
}
