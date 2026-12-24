import type { AncMode } from '../../../core/state.ts';
import { Command, hexByte } from '../constants.ts';

export const NcAsmInquiredType = Object.freeze({
  DUAL_SINGLE_SEAMLESS: 0x16,
  DUAL_SEAMLESS: 0x17,
  DUAL_SEAMLESS_NA: 0x19,
} as const);

export const SUPPORTED_INQUIRED_TYPES: readonly number[] = [
  NcAsmInquiredType.DUAL_SEAMLESS,
  NcAsmInquiredType.DUAL_SEAMLESS_NA,
  NcAsmInquiredType.DUAL_SINGLE_SEAMLESS,
];

export const ValueChangeStatus = Object.freeze({
  UNDER_CHANGING: 0x00,
  CHANGED: 0x01,
} as const);

export const NcAsmOnOffValue = Object.freeze({
  OFF: 0x00,
  ON: 0x01,
} as const);

export const NcAsmMode = Object.freeze({
  NC: 0x00,
  ASM: 0x01,
} as const);

export const AmbientSoundMode = Object.freeze({
  NORMAL: 0x00,
  VOICE: 0x01,
} as const);

export const NcValue = Object.freeze({
  OFF: 0x00,
  ON_SINGLE: 0x01,
  ON_DUAL: 0x02,
  AUTO: 0x03,
  AUTO_SINGLE: 0x04,
  AUTO_DUAL: 0x05,
} as const);

export const NoiseAdaptiveSensitivity = Object.freeze({
  STANDARD: 0x00,
  HIGH: 0x01,
  LOW: 0x02,
} as const);

const INQUIRED_TYPE_LABELS: Readonly<Record<number, string>> = Object.freeze({
  0x16: '0x16 (Dual/Single + ASM)',
  0x17: '0x17 (Dual NC + ASM)',
  0x19: '0x19 (Dual NC + ASM + Auto)',
});

export function inquiredTypeLabel(type: number): string {
  return INQUIRED_TYPE_LABELS[type] || hexByte(type);
}

export function buildGetNcAsmCapabilityPayload(inquiredType: number): Uint8Array {
  return new Uint8Array([Command.NCASM_GET_CAPABILITY, inquiredType & 0xff]);
}

export function buildGetNcAsmParamPayload(inquiredType: number): Uint8Array {
  return new Uint8Array([Command.NCASM_GET_PARAM, inquiredType & 0xff]);
}

export interface SetNcAsmParamOptions {
  inquiredType?: number;
  mode: AncMode;
  asmLevel?: number;
  voiceMode?: boolean;
  underChanging?: boolean;
  noiseAdaptive?: boolean;
  noiseAdaptiveSensitivity?: number;
  ncValue?: number;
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
}: SetNcAsmParamOptions): Uint8Array {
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

export interface ParsedNcAsmParam {
  command: number;
  inquiredType: number;
  valueChangeStatus: number;
  mode: AncMode;
  voiceMode: boolean;
  asmLevel: number;
  noiseAdaptive?: boolean;
  noiseAdaptiveSensitivity?: number;
  ncValue?: number;
}

export function parseNcAsmParamPayload(
  payload: Uint8Array | null | undefined
): ParsedNcAsmParam | null {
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
  const mode: AncMode =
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
