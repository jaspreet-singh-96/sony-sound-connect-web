import { Command, EnableDisable, OnOffSettingValue, hexByte } from '../constants.ts';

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
} as const);

export const AssignableKey = Object.freeze({
  LEFT_SIDE: 0x00,
  RIGHT_SIDE: 0x01,
  CUSTOM: 0x02,
  C: 0x03,
  NC_AMB_KEY: 0x04,
  NC_AMBIENT_KEY: 0x05,
} as const);

export const ASSIGNABLE_KEY_LABELS: Readonly<Record<number, string>> = Object.freeze({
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
} as const);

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
} as const);

export const ASSIGNABLE_PRESET_LABELS: Readonly<Record<number, string>> = Object.freeze({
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
} as const);

export const EarpieceOperation = Object.freeze({
  DETECTION_START: 0x00,
  DETECTION_CANCEL: 0x01,
  DETECTION_START_FORCEFUL: 0x02,
} as const);

export const EarpieceOperationStatus = Object.freeze({
  NOT_STARTED: 0x00,
  STARTED: 0x01,
  COMPLETED_SUCCESSFULLY: 0x02,
  COMPLETED_UNSUCCESSFULLY: 0x03,
} as const);

export const EarpieceOperationErrorCode = Object.freeze({
  NO_ERROR: 0x00,
  LEFT_CONNECTION_ERROR: 0x01,
  RIGHT_CONNECTION_ERROR: 0x02,
  FUNCTION_UNAVAILABLE_ERROR: 0x03,
  LEFT_FITTING_ERROR: 0x04,
  RIGHT_FITTING_ERROR: 0x05,
  BOTH_FITTING_ERROR: 0x06,
  MEASURING_ERROR: 0x07,
} as const);

export const EARPIECE_ERROR_MESSAGES: Readonly<Record<number, string>> = Object.freeze({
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
} as const);

export const EarpieceResult = Object.freeze({
  GOOD: 0x00,
  POOR: 0x01,
} as const);

export const EarpieceSeries = Object.freeze({
  OTHER: 0x00,
  POLYURETHANE: 0x01,
  HYBRID: 0x02,
  SOFT_FITTING: 0x03,
  NOT_DETERMINED: 0xff,
} as const);

export const EarpieceSize = Object.freeze({
  SS: 0x00,
  S: 0x01,
  M: 0x02,
  L: 0x03,
  LL: 0x04,
  NOT_DETERMINED: 0xff,
} as const);

export const DetectSensitivity = Object.freeze({
  AUTO: 0x00,
  HIGH: 0x01,
  LOW: 0x02,
} as const);

export const ModeOutTime = Object.freeze({
  FAST: 0x00,
  MID: 0x01,
  SLOW: 0x02,
  NONE: 0x03,
} as const);

export const VoiceAssistant = Object.freeze({
  VOICE_RECOGNITION: 0x30,
  GOOGLE_ASSISTANT: 0x31,
  AMAZON_ALEXA: 0x32,
  TENCENT_XIAOWEI: 0x33,
  SONY_VOICE_ASSISTANT: 0x34,
  ENABLED_IN_OTHER_DEVICE: 0x3f,
  NO_FUNCTION: 0xff,
} as const);

export const VOICE_ASSISTANT_LABELS: Readonly<Record<number, string>> = Object.freeze({
  0x30: 'Voice Recognition (Phone Assistant)',
  0x31: 'Google Assistant',
  0x32: 'Amazon Alexa',
  0x33: 'Tencent Xiaowei',
  0x34: 'Sony Voice Assistant',
  0x3f: 'Enabled on Another Device',
  0xff: 'Disabled',
});

export function buildGetSystemCapabilityPayload(inquiredType: number): Uint8Array {
  return new Uint8Array([Command.SYSTEM_GET_CAPABILITY, inquiredType & 0xff]);
}

export function buildGetSystemStatusPayload(inquiredType: number): Uint8Array {
  return new Uint8Array([Command.SYSTEM_GET_STATUS, inquiredType & 0xff]);
}

export function buildGetSystemParamPayload(inquiredType: number): Uint8Array {
  return new Uint8Array([Command.SYSTEM_GET_PARAM, inquiredType & 0xff]);
}

export function buildGetSystemExtParamPayload(inquiredType: number): Uint8Array {
  return new Uint8Array([Command.SYSTEM_GET_EXT_PARAM, inquiredType & 0xff]);
}

export interface ParsedAssignableAction {
  action: number;
  func: number;
  candidates?: number[];
}

export interface ParsedAssignablePreset {
  preset: number;
  label: string;
  actions: ParsedAssignableAction[];
}

export interface ParsedAssignableKey {
  key: number;
  keyType: number;
  defaultPreset: number;
  label: string;
  presets: ParsedAssignablePreset[];
}

export interface ParsedAssignableCapability {
  inquiredType: number;
  keys: ParsedAssignableKey[];
}

export function parseAssignableCapabilityPayload(
  payload: Uint8Array | null | undefined
): ParsedAssignableCapability | null {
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
  const keys: ParsedAssignableKey[] = [];
  let off = 3;
  for (let k = 0; k < keyCount && off + 3 < payload.length; k++) {
    const key = payload[off++];
    const keyType = payload[off++];
    const defaultPreset = payload[off++];
    const presetCount = payload[off++];
    const presets: ParsedAssignablePreset[] = [];
    for (let p = 0; p < presetCount && off + 2 < payload.length; p++) {
      const preset = payload[off++];
      const fixedActionCount = payload[off++];
      const customActionCount = payload[off++];
      const actions: ParsedAssignableAction[] = [];
      for (let a = 0; a < fixedActionCount && off + 1 < payload.length; a++) {
        actions.push({ action: payload[off++], func: payload[off++] });
      }
      for (let c = 0; c < customActionCount && off + 2 < payload.length; c++) {
        const action = payload[off++];
        const defaultFunc = payload[off++];
        const candCount = payload[off++];
        const candidates: number[] = [];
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
  presets: number[],
  inquiredType: number = SystemInquiredType.ASSIGNABLE_SETTINGS
): Uint8Array {
  const out = new Uint8Array(3 + presets.length);
  out[0] = Command.SYSTEM_SET_PARAM;
  out[1] = inquiredType & 0xff;
  out[2] = presets.length & 0xff;
  for (let i = 0; i < presets.length; i++) {
    out[3 + i] = presets[i] & 0xff;
  }
  return out;
}

export interface ParsedAssignableStatus {
  command: number;
  inquiredType: number;
  enabled: boolean[];
}

export function parseAssignableStatusPayload(
  payload: Uint8Array | null | undefined
): ParsedAssignableStatus | null {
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
  const enabled: boolean[] = [];
  for (let i = 0; i < count && 3 + i < payload.length; i++) {
    enabled.push(payload[3 + i] === EnableDisable.ENABLE);
  }
  return { command: cmd, inquiredType, enabled };
}

export interface ParsedAssignableParam {
  command: number;
  inquiredType: number;
  presets: number[];
}

export function parseAssignableParamPayload(
  payload: Uint8Array | null | undefined
): ParsedAssignableParam | null {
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
  const presets: number[] = [];
  for (let i = 0; i < count && 3 + i < payload.length; i++) {
    presets.push(payload[3 + i]);
  }
  return { command: cmd, inquiredType, presets };
}

export function buildSetEarpieceModePayload(enter: boolean, numSelected = 1): Uint8Array {
  return new Uint8Array([
    Command.SYSTEM_SET_STATUS,
    SystemInquiredType.WEARING_STATUS_DETECTOR,
    enter ? EarpieceModeStatus.MODE_IN : EarpieceModeStatus.MODE_OUT,
    numSelected & 0xff,
  ]);
}

export interface SetEarpieceOperationOptions {
  operation: number;
  index?: number;
  series?: number;
  size?: number;
}

export function buildSetEarpieceOperationPayload({
  operation,
  index = 0,
  series = EarpieceSeries.POLYURETHANE,
  size = EarpieceSize.NOT_DETERMINED,
}: SetEarpieceOperationOptions): Uint8Array {
  return new Uint8Array([
    Command.SYSTEM_SET_PARAM,
    SystemInquiredType.WEARING_STATUS_DETECTOR,
    operation & 0xff,
    index & 0xff,
    series & 0xff,
    size & 0xff,
  ]);
}

export interface ParsedEarpieceModeStatus {
  enabled: boolean;
  modeIn: boolean;
  numSelected: number;
  resultCode: number;
}

export function parseEarpieceModeStatusPayload(
  payload: Uint8Array | null | undefined
): ParsedEarpieceModeStatus | null {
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

export interface ParsedEarpieceOperationStatus {
  status: number;
  errorCode: number;
}

export function parseEarpieceOperationStatusPayload(
  payload: Uint8Array | null | undefined
): ParsedEarpieceOperationStatus | null {
  if (!payload || payload.length < 3) return null;
  const cmd = payload[0];
  if (cmd !== Command.SYSTEM_RET_PARAM && cmd !== Command.SYSTEM_NTFY_PARAM) return null;
  if (payload[1] !== SystemInquiredType.WEARING_STATUS_DETECTOR) return null;
  return {
    status: payload[2],
    errorCode: payload.length > 3 ? payload[3] : 0,
  };
}

export interface ParsedEarpieceResult {
  left: number;
  right: number;
  leftGood: boolean;
  rightGood: boolean;
}

export function parseEarpieceResultPayload(
  payload: Uint8Array | null | undefined
): ParsedEarpieceResult | null {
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

export function buildSetVoiceAssistantPayload(voiceAssistant: number): Uint8Array {
  return new Uint8Array([
    Command.SYSTEM_SET_PARAM,
    SystemInquiredType.VOICE_ASSISTANT_SETTINGS,
    voiceAssistant & 0xff,
  ]);
}

export interface ParsedVoiceAssistant {
  command: number;
  voiceAssistant: number;
  enabled: boolean;
  label: string;
}

export function parseVoiceAssistantPayload(
  payload: Uint8Array | null | undefined
): ParsedVoiceAssistant | null {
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

export interface SetSpeakToChatParamOptions {
  inquiredType?: number;
  enabled: boolean;
  preview?: boolean;
}

export function buildSetSpeakToChatParamPayload({
  inquiredType = SystemInquiredType.SMART_TALKING_MODE_TYPE2,
  enabled,
  preview = false,
}: SetSpeakToChatParamOptions): Uint8Array {
  return new Uint8Array([
    Command.SYSTEM_SET_PARAM,
    inquiredType & 0xff,
    enabled ? OnOffSettingValue.ON : OnOffSettingValue.OFF,
    preview ? OnOffSettingValue.ON : OnOffSettingValue.OFF,
  ]);
}

export interface ParsedSpeakToChatParam {
  inquiredType: number;
  enabled: boolean;
  preview: boolean;
}

export function parseSpeakToChatParamPayload(
  payload: Uint8Array | null | undefined
): ParsedSpeakToChatParam | null {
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

export interface SetSpeakToChatExtParamOptions {
  inquiredType?: number;
  sensitivity?: number;
  modeOutTime?: number;
  voiceFocus?: boolean;
}

export function buildSetSpeakToChatExtParamPayload({
  inquiredType = SystemInquiredType.SMART_TALKING_MODE_TYPE2,
  sensitivity = DetectSensitivity.AUTO,
  modeOutTime = ModeOutTime.MID,
  voiceFocus = false,
}: SetSpeakToChatExtParamOptions): Uint8Array {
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

export interface ParsedSpeakToChatExtParam {
  inquiredType: number;
  sensitivity: number;
  voiceFocus?: boolean;
  modeOutTime: number;
}

export function parseSpeakToChatExtParamPayload(
  payload: Uint8Array | null | undefined
): ParsedSpeakToChatExtParam | null {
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

export function buildSetWearDetectionPayload(enabled: boolean): Uint8Array {
  return new Uint8Array([
    Command.SYSTEM_SET_PARAM,
    SystemInquiredType.PLAYBACK_CONTROL_BY_WEARING,
    enabled ? OnOffSettingValue.ON : OnOffSettingValue.OFF,
  ]);
}

export interface ParsedWearDetection {
  enabled: boolean;
}

export function parseWearDetectionPayload(
  payload: Uint8Array | null | undefined
): ParsedWearDetection | null {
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
