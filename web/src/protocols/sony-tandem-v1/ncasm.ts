import type { AncMode } from '../../core/state.ts';
import { Command } from '../sony-tandem-common/constants.ts';

/**
 * Sony Tandem V1 (TABLE_SET_1) NC / Ambient Sound commands (8-byte payload).
 * Reference: notes/sony-anc-protocol.md §4.4
 */

export const NcAsmInquiredTypeV1 = Object.freeze({
  NOISE_CANCELLING: 0x01,
  NOISE_CANCELLING_AND_AMBIENT_SOUND_MODE: 0x02,
  AMBIENT_SOUND_MODE: 0x03,
} as const);

export const NcAsmEffectV1 = Object.freeze({
  OFF: 0x00,
  ON: 0x01,
  ADJUSTMENT_IN_PROGRESS: 0x10,
  ADJUSTMENT_COMPLETION: 0x11,
} as const);

export const NcSettingTypeV1 = Object.freeze({
  ON_OFF: 0x00,
  LEVEL_ADJUSTMENT: 0x01,
  DUAL_SINGLE_OFF: 0x02,
} as const);

export const AsmSettingTypeV1 = Object.freeze({
  ON_OFF: 0x00,
  LEVEL_ADJUSTMENT: 0x01,
} as const);

export const AsmIdV1 = Object.freeze({
  NORMAL: 0x00,
  VOICE: 0x01,
} as const);

export interface BuildV1NcAsmSetOptions {
  inquiredType?: number;
  mode: AncMode;
  asmLevel?: number;
  voiceMode?: boolean;
  underChanging?: boolean;
  ncSettingType?: number;
  asmSettingType?: number;
  ncAmount?: number;
}

export interface ParsedV1NcAsmParam {
  inquiredType: number;
  effect: number;
  ncSettingType: number;
  ncAmount: number;
  asmSettingType: number;
  asmId: number;
  asmLevel: number;
  mode: AncMode;
  voiceMode: boolean;
}

export function buildV1GetNcAsmParamPayload(
  inquiredType: number = NcAsmInquiredTypeV1.NOISE_CANCELLING_AND_AMBIENT_SOUND_MODE
): Uint8Array {
  return new Uint8Array([Command.NCASM_GET_PARAM, inquiredType & 0xff]);
}

export function buildV1GetNcAsmCapabilityPayload(
  inquiredType: number = NcAsmInquiredTypeV1.NOISE_CANCELLING_AND_AMBIENT_SOUND_MODE
): Uint8Array {
  return new Uint8Array([Command.NCASM_GET_CAPABILITY, inquiredType & 0xff]);
}

export function buildV1SetNcAsmParamPayload({
  inquiredType = NcAsmInquiredTypeV1.NOISE_CANCELLING_AND_AMBIENT_SOUND_MODE,
  mode,
  asmLevel = 10,
  voiceMode = false,
  underChanging = false,
  ncSettingType = NcSettingTypeV1.DUAL_SINGLE_OFF,
  asmSettingType = AsmSettingTypeV1.LEVEL_ADJUSTMENT,
  ncAmount = 0x02,
}: BuildV1NcAsmSetOptions): Uint8Array {
  const clampedAsm = Math.max(0, Math.min(20, Math.round(asmLevel)));
  const asmId = voiceMode ? AsmIdV1.VOICE : AsmIdV1.NORMAL;

  if (mode === 'off') {
    return new Uint8Array([
      Command.NCASM_SET_PARAM,
      inquiredType & 0xff,
      NcAsmEffectV1.OFF,
      ncSettingType & 0xff,
      0x00,
      asmSettingType & 0xff,
      asmId,
      0x00,
    ]);
  }

  if (mode === 'nc') {
    const activeNcAmount = ncSettingType === NcSettingTypeV1.DUAL_SINGLE_OFF ? ncAmount : 0x01;
    return new Uint8Array([
      Command.NCASM_SET_PARAM,
      inquiredType & 0xff,
      NcAsmEffectV1.ON,
      ncSettingType & 0xff,
      activeNcAmount & 0xff,
      asmSettingType & 0xff,
      asmId,
      0x00,
    ]);
  }

  // mode === 'asm'
  const effect = underChanging
    ? NcAsmEffectV1.ADJUSTMENT_IN_PROGRESS
    : NcAsmEffectV1.ADJUSTMENT_COMPLETION;
  const amount = asmSettingType === AsmSettingTypeV1.ON_OFF ? 0x01 : Math.max(1, clampedAsm);
  return new Uint8Array([
    Command.NCASM_SET_PARAM,
    inquiredType & 0xff,
    effect,
    ncSettingType & 0xff,
    0x00,
    asmSettingType & 0xff,
    asmId,
    amount,
  ]);
}

export function parseV1NcAsmParamPayload(payload: Uint8Array): ParsedV1NcAsmParam | null {
  if (!payload || payload.length < 8) return null;
  if (payload[0] !== Command.NCASM_RET_PARAM && payload[0] !== Command.NCASM_NTFY_PARAM) {
    return null;
  }

  const inquiredType = payload[1];
  const effect = payload[2];
  const ncSettingType = payload[3];
  const ncAmount = payload[4];
  const asmSettingType = payload[5];
  const asmId = payload[6];
  const asmLevel = payload[7];

  let mode: AncMode;
  if (effect === NcAsmEffectV1.OFF) {
    mode = 'off';
  } else if (asmLevel > 0) {
    mode = 'asm';
  } else if (ncAmount > 0) {
    mode = 'nc';
  } else {
    mode = 'off';
  }

  return {
    inquiredType,
    effect,
    ncSettingType,
    ncAmount,
    asmSettingType,
    asmId,
    asmLevel,
    mode,
    voiceMode: asmId === AsmIdV1.VOICE,
  };
}
