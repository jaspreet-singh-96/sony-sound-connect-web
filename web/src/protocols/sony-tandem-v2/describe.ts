import {
  COMMAND_NAMES,
  COMMAND_T2_NAMES,
  DATA_TYPE_NAMES,
  DataType,
  hexByte,
} from './constants.ts';
import type { DecodedFrame } from './framing.ts';
import {
  parseCodecStatusPayload,
  parseDeviceInfoPayload,
  parseSupportFunctionPayload,
} from './commands/connect.ts';
import { parseAutoPowerOffPayload, parsePowerStatusPayload } from './commands/power.ts';
import { NcAsmInquiredType, parseNcAsmParamPayload } from './commands/ncasm.ts';
import { EQ_PRESET_LABELS, parseEqParamPayload } from './commands/eq.ts';
import { PriorMode, parseConnectionModePayload, parseUpscalingPayload } from './commands/audio.ts';
import {
  ASSIGNABLE_PRESET_LABELS,
  parseAssignableParamPayload,
  parseAssignableStatusPayload,
  parseEarpieceModeStatusPayload,
  parseEarpieceOperationStatusPayload,
  parseEarpieceResultPayload,
  parseSpeakToChatParamPayload,
  parseVoiceAssistantPayload,
  parseWearDetectionPayload,
} from './commands/system.ts';
import {
  parsePeripheralDevicesPayload,
  parsePeripheralStatusPayload,
} from './commands/peripheral.ts';
import {
  parseVoiceGuidanceOnOffPayload,
  parseVoiceGuidanceVolumePayload,
} from './commands/voiceGuidance.ts';

export function describeFrame(frame: DecodedFrame | null | undefined): string {
  if (!frame) return 'UNKNOWN';
  if (frame.valid === false) {
    return `INVALID (${frame.error || 'decode error'})`;
  }
  const { dataType, seqNo, payload } = frame;
  if (dataType === undefined) return 'UNKNOWN';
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
