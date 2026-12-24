import { describe, expect, test } from 'vitest';
import {
  AsmIdV1,
  AsmSettingTypeV1,
  NcAsmEffectV1,
  NcAsmInquiredTypeV1,
  NcSettingTypeV1,
  buildV1SetNcAsmParamPayload,
  parseV1NcAsmParamPayload,
} from '../ncasm.ts';
import { Command } from '../../sony-tandem-common/constants.ts';

describe('Sony Tandem V1 NC/ASM 8-byte payload encoding & decoding', () => {
  test('encodes and parses Noise Canceling ON', () => {
    const setPayload = buildV1SetNcAsmParamPayload({
      mode: 'nc',
      ncSettingType: NcSettingTypeV1.DUAL_SINGLE_OFF,
      ncAmount: 0x02,
    });
    expect(Array.from(setPayload)).toEqual([
      Command.NCASM_SET_PARAM,
      NcAsmInquiredTypeV1.NOISE_CANCELLING_AND_AMBIENT_SOUND_MODE,
      NcAsmEffectV1.ON,
      NcSettingTypeV1.DUAL_SINGLE_OFF,
      0x02,
      AsmSettingTypeV1.LEVEL_ADJUSTMENT,
      AsmIdV1.NORMAL,
      0x00,
    ]);

    const retPayload = new Uint8Array(setPayload);
    retPayload[0] = Command.NCASM_RET_PARAM;
    const parsed = parseV1NcAsmParamPayload(retPayload);
    expect(parsed).toMatchObject({
      mode: 'nc',
      ncAmount: 0x02,
      asmLevel: 0,
      voiceMode: false,
    });
  });

  test('encodes Ambient Sound with level, voice focus, and underChanging flag', () => {
    const dragging = buildV1SetNcAsmParamPayload({
      mode: 'asm',
      asmLevel: 14,
      voiceMode: true,
      underChanging: true,
    });
    expect(Array.from(dragging)).toEqual([
      Command.NCASM_SET_PARAM,
      NcAsmInquiredTypeV1.NOISE_CANCELLING_AND_AMBIENT_SOUND_MODE,
      NcAsmEffectV1.ADJUSTMENT_IN_PROGRESS,
      NcSettingTypeV1.DUAL_SINGLE_OFF,
      0x00,
      AsmSettingTypeV1.LEVEL_ADJUSTMENT,
      AsmIdV1.VOICE,
      14,
    ]);

    const committed = buildV1SetNcAsmParamPayload({
      mode: 'asm',
      asmLevel: 14,
      voiceMode: true,
      underChanging: false,
    });
    expect(committed[2]).toBe(NcAsmEffectV1.ADJUSTMENT_COMPLETION);

    const ntfyPayload = new Uint8Array(committed);
    ntfyPayload[0] = Command.NCASM_NTFY_PARAM;
    const parsed = parseV1NcAsmParamPayload(ntfyPayload);
    expect(parsed).toMatchObject({
      mode: 'asm',
      asmLevel: 14,
      voiceMode: true,
    });
  });

  test('encodes and parses Off state', () => {
    const offPayload = buildV1SetNcAsmParamPayload({ mode: 'off' });
    expect(offPayload[2]).toBe(NcAsmEffectV1.OFF);
    expect(offPayload[4]).toBe(0x00);
    expect(offPayload[7]).toBe(0x00);

    const retPayload = new Uint8Array(offPayload);
    retPayload[0] = Command.NCASM_RET_PARAM;
    expect(parseV1NcAsmParamPayload(retPayload)?.mode).toBe('off');
  });
});
