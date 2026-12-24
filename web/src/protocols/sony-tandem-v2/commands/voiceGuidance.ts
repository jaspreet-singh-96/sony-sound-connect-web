import { CommandTable2, OnOffSettingValue } from '../constants.ts';

export const VoiceGuidanceInquiredType = Object.freeze({
  MTK_NO_LANG: 0x00,
  MTK_LANG: 0x01,
  SUPPORT_LANG: 0x02,
  ONLY_ON_OFF: 0x03,
  VOLUME: 0x20,
  VOLUME_5_STEPS: 0x21,
} as const);

export function buildGetVoiceGuidanceParamPayload(inquiredType: number): Uint8Array {
  return new Uint8Array([CommandTable2.VOICE_GUIDANCE_GET_PARAM, inquiredType & 0xff]);
}

export function buildSetVoiceGuidanceOnOffPayload(
  enabled: boolean,
  inquiredType: number = VoiceGuidanceInquiredType.ONLY_ON_OFF
): Uint8Array {
  return new Uint8Array([
    CommandTable2.VOICE_GUIDANCE_SET_PARAM,
    inquiredType & 0xff,
    enabled ? OnOffSettingValue.ON : OnOffSettingValue.OFF,
  ]);
}

export interface ParsedVoiceGuidanceOnOff {
  inquiredType: number;
  enabled: boolean;
}

export function parseVoiceGuidanceOnOffPayload(
  payload: Uint8Array | null | undefined
): ParsedVoiceGuidanceOnOff | null {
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
  volume: number,
  inquiredType: number = VoiceGuidanceInquiredType.VOLUME
): Uint8Array {
  const clamped = Math.max(-2, Math.min(2, Math.round(volume)));
  return new Uint8Array([
    CommandTable2.VOICE_GUIDANCE_SET_PARAM,
    inquiredType & 0xff,
    clamped & 0xff,
  ]);
}

export interface ParsedVoiceGuidanceVolume {
  inquiredType: number;
  volume: number;
}

export function parseVoiceGuidanceVolumePayload(
  payload: Uint8Array | null | undefined
): ParsedVoiceGuidanceVolume | null {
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
