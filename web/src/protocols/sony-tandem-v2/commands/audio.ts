import { Command } from '../constants.ts';

export const AudioInquiredType = Object.freeze({
  CONNECTION_MODE: 0x00,
  UPSCALING: 0x01,
  CONNECTION_MODE_WITH_LDAC_STATUS: 0x02,
  UPSCALING_AUTO_OFF_WITH_DISABLE_REASON: 0x0b,
} as const);

export const PriorMode = Object.freeze({
  SOUND_QUALITY_PRIOR: 0x00,
  CONNECTION_QUALITY_PRIOR: 0x01,
  LOW_LATENCY_PRIOR_BETA: 0x02,
} as const);

export const UpscalingTypeAutoOff = Object.freeze({
  OFF: 0x00,
  AUTO: 0x01,
} as const);

export function buildGetAudioParamPayload(inquiredType: number): Uint8Array {
  return new Uint8Array([Command.AUDIO_GET_PARAM, inquiredType & 0xff]);
}

export function buildSetConnectionModePayload(
  priorMode: number,
  inquiredType: number = AudioInquiredType.CONNECTION_MODE
): Uint8Array {
  return new Uint8Array([Command.AUDIO_SET_PARAM, inquiredType & 0xff, priorMode & 0xff]);
}

export interface ParsedConnectionMode {
  inquiredType: number;
  priorMode: number;
}

export function parseConnectionModePayload(payload: Uint8Array | null | undefined): ParsedConnectionMode | null {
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

export function buildSetUpscalingPayload(
  enabled: boolean,
  inquiredType: number = AudioInquiredType.UPSCALING
): Uint8Array {
  return new Uint8Array([
    Command.AUDIO_SET_PARAM,
    inquiredType & 0xff,
    enabled ? UpscalingTypeAutoOff.AUTO : UpscalingTypeAutoOff.OFF,
  ]);
}

export interface ParsedUpscaling {
  inquiredType: number;
  enabled: boolean;
}

export function parseUpscalingPayload(payload: Uint8Array | null | undefined): ParsedUpscaling | null {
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
