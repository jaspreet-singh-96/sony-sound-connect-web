import { describe, expect, test } from 'vitest';

import {
  AudioCodec,
  AudioInquiredType,
  AutoPowerOffElement,
  BatteryChargingStatus,
  CommandTable2,
  CommonInquiredType,
  ConnectivityActionType,
  DataType,
  DetectSensitivity,
  DeviceInfoType,
  EQ_PRESET_CATALOG,
  EQ_PRESET_DESCRIPTIONS,
  EarpieceOperation,
  EarpieceOperationStatus,
  EarpieceResult,
  EarpieceSeries,
  EarpieceSize,
  EqEbbInquiredType,
  EqPresetId,
  FrameDecoder,
  FunctionTypeTable1,
  FunctionTypeTable2,
  ModeOutTime,
  NcAsmInquiredType,
  NoiseAdaptiveSensitivity,
  PeripheralBluetoothMode,
  PeripheralInquiredType,
  PowerInquiredType,
  PriorMode,
  SystemInquiredType,
  VoiceAssistant,
  VoiceGuidanceInquiredType,
  buildGetAudioParamPayload,
  buildGetCommonStatusPayload,
  buildGetDeviceInfoPayload,
  buildGetEqCapabilityPayload,
  buildGetEqExtendedInfoPayload,
  buildGetEqParamPayload,
  buildGetNcAsmParamPayload,
  buildGetPeripheralParamPayload,
  buildGetPeripheralStatusPayload,
  buildGetPowerParamPayload,
  buildGetPowerStatusPayload,
  buildGetProtocolInfoPayload,
  buildGetSupportFunctionPayload,
  buildGetSystemCapabilityPayload,
  buildGetSystemExtParamPayload,
  buildGetSystemParamPayload,
  buildGetSystemStatusPayload,
  buildGetVoiceGuidanceParamPayload,
  buildPeripheralActionPayload,
  buildPowerOffPayload,
  buildSetAssignableParamPayload,
  buildSetAutoPowerOffPayload,
  buildSetConnectionModePayload,
  buildSetEarpieceModePayload,
  buildSetEarpieceOperationPayload,
  buildSetEqParamPayload,
  buildSetNcAsmParamPayload,
  buildSetPeripheralStatusPayload,
  buildSetSpeakToChatExtParamPayload,
  buildSetSpeakToChatParamPayload,
  buildSetUpscalingPayload,
  buildSetVoiceAssistantPayload,
  buildSetVoiceGuidanceOnOffPayload,
  buildSetVoiceGuidanceVolumePayload,
  buildSetWearDetectionPayload,
  buildSourceSwitchPayload,
  describeFrame,
  encodeAckFrame,
  encodeFrame,
  escapeBytes,
  getEqPresetLabel,
  parseAssignableCapabilityPayload,
  parseAssignableParamPayload,
  parseAssignableStatusPayload,
  parseAutoPowerOffPayload,
  parseCodecStatusPayload,
  parseConnectionModePayload,
  parseDeviceInfoPayload,
  parseEarpieceModeStatusPayload,
  parseEarpieceOperationStatusPayload,
  parseEarpieceResultPayload,
  parseEqCapabilityPayload,
  parseEqExtendedInfoPayload,
  parseEqParamPayload,
  parseNcAsmParamPayload,
  parsePeripheralDevicesPayload,
  parsePeripheralStatusPayload,
  parsePowerStatusPayload,
  parseSpeakToChatExtParamPayload,
  parseSpeakToChatParamPayload,
  parseSupportFunctionPayload,
  parseUpscalingPayload,
  parseVoiceAssistantPayload,
  parseVoiceGuidanceOnOffPayload,
  parseVoiceGuidanceVolumePayload,
  parseWearDetectionPayload,
  toHex,
  unescapeBytes,
  type DecodedFrame,
} from '../index.ts';

function fromHex(hex: string): Uint8Array {
  const clean = hex.replace(/\s+/g, '');
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function roundTripFrame(dataType: number, seqNo: number, payload: Uint8Array) {
  const wire = encodeFrame(dataType, seqNo, payload);
  const frames: DecodedFrame[] = [];
  const decoder = new FrameDecoder((f) => frames.push(f));
  for (let i = 0; i < wire.length; i += 3) {
    decoder.feed(wire.subarray(i, i + 3));
  }
  expect(frames).toHaveLength(1);
  expect(frames[0].valid, frames[0].error || 'expected valid frame').toBe(true);
  expect(frames[0].dataType).toBe(dataType);
  expect(frames[0].seqNo).toBe(seqNo);
  expect(frames[0].payload).toEqual(payload);
  return { wire, frame: frames[0] };
}

describe('Sony Tandem V2 protocol codecs & framing', () => {
  test('Framing, checksum, and 0x3C/0x3D/0x3E byte escaping round-trip', () => {
    const tricky = new Uint8Array([0x3c, 0x3d, 0x3e, 0x00, 0xff, 0x3c, 0x3e]);
    const escaped = escapeBytes(tricky);
    expect(toHex(escaped)).toBe('3D 2C 3D 2D 3D 2E 00 FF 3D 2C 3D 2E');
    expect(unescapeBytes(escaped)).toEqual(tricky);

    const { wire } = roundTripFrame(DataType.DATA_MDR, 1, tricky);
    expect(wire[0]).toBe(0x3e);
    expect(wire[wire.length - 1]).toBe(0x3c);
    for (let i = 1; i < wire.length - 1; i++) {
      expect(wire[i]).not.toBe(0x3c);
      expect(wire[i]).not.toBe(0x3e);
    }

    const ack = encodeAckFrame(1);
    expect(toHex(ack)).toBe('3E 01 01 00 00 00 00 02 3C');

    const badWire = new Uint8Array(ack);
    badWire[badWire.length - 2] ^= 0xff;
    const decoded: DecodedFrame[] = [];
    new FrameDecoder((f) => decoded.push(f)).feed(badWire);
    expect(decoded).toHaveLength(1);
    expect(decoded[0].valid).toBe(false);
    expect(decoded[0].error).toMatch(/Checksum mismatch/);
  });

  test('1. Device Info, Support Functions (T1 & T2), Battery & Codec', () => {
    expect(toHex(buildGetProtocolInfoPayload())).toBe('00 00');

    expect(toHex(buildGetDeviceInfoPayload(DeviceInfoType.MODEL_NAME))).toBe('04 01');
    const modelPayload = fromHex('05 01 0A 57 46 2D 31 30 30 30 58 4D 35');
    const { frame: modelFrame } = roundTripFrame(DataType.DATA_MDR, 0, modelPayload);
    const modelInfo = parseDeviceInfoPayload(modelFrame.payload);
    expect(modelInfo?.modelName).toBe('WF-1000XM5');
    expect(describeFrame(modelFrame)).toMatch(/WF-1000XM5/);

    const fwPayload = fromHex('05 02 05 33 2E 32 2E 31');
    expect(parseDeviceInfoPayload(fwPayload)?.fwVersion).toBe('3.2.1');

    const scPayload = fromHex('05 03 30 01');
    const scInfo = parseDeviceInfoPayload(scPayload);
    expect(scInfo?.series).toBe('Premium');
    expect(scInfo?.color).toBe('Black');

    expect(toHex(buildGetSupportFunctionPayload())).toBe('06 00');
    const supT1 = fromHex('07 00 04 12 00 21 00 50 00 6B 00');
    const parsedT1 = parseSupportFunctionPayload(supT1);
    expect(parsedT1?.count).toBe(4);
    expect(parsedT1?.functions.map((f) => f.type)).toEqual([
      FunctionTypeTable1.CODEC_INDICATOR,
      FunctionTypeTable1.LEFT_RIGHT_BATTERY_LEVEL_INDICATOR,
      FunctionTypeTable1.PRESET_EQ,
      FunctionTypeTable1.NCASM_DUAL,
    ]);

    const supT2 = fromHex('07 00 03 31 00 32 00 45 00');
    const { frame: t2Frame } = roundTripFrame(DataType.DATA_MDR_NO2, 1, supT2);
    const parsedT2 = parseSupportFunctionPayload(t2Frame.payload);
    expect(parsedT2?.functions.map((f) => f.type)).toEqual([
      FunctionTypeTable2.SOURCE_SWITCH_CONTROL,
      FunctionTypeTable2.PAIRING_DEVICE_MANAGEMENT_WITH_COD_CLASSIC_BT,
      FunctionTypeTable2.VOICE_GUIDANCE_ONLY_ON_OFF,
    ]);
    expect(describeFrame(t2Frame)).toMatch(/\[T2\] \(3 functions\)/);

    expect(toHex(buildGetCommonStatusPayload(CommonInquiredType.AUDIO_CODEC))).toBe('12 02');
    const codecFrame = roundTripFrame(DataType.DATA_MDR, 0, fromHex('13 02 10')).frame;
    expect(parseCodecStatusPayload(codecFrame.payload)).toEqual({
      codec: AudioCodec.LDAC,
      label: 'LDAC',
    });
    expect(describeFrame(codecFrame)).toMatch(/CODEC=LDAC/);

    expect(toHex(buildGetPowerStatusPayload(PowerInquiredType.LEFT_RIGHT_BATTERY))).toBe('22 01');
    expect(parsePowerStatusPayload(fromHex('23 01 55 00 5A 01'))).toEqual({
      kind: 'lr',
      inquiredType: PowerInquiredType.LEFT_RIGHT_BATTERY,
      leftLevel: 85,
      leftCharging: BatteryChargingStatus.NOT_CHARGING,
      rightLevel: 90,
      rightCharging: BatteryChargingStatus.CHARGING,
    });

    expect(parsePowerStatusPayload(fromHex('25 02 46 03'))).toEqual({
      kind: 'cradle',
      inquiredType: PowerInquiredType.CRADLE_BATTERY,
      level: 70,
      charging: BatteryChargingStatus.CHARGED,
    });
  });

  test('2. NCASM existing protocol preservation (0x17, 0x19, 0x16)', () => {
    expect(toHex(buildGetNcAsmParamPayload(NcAsmInquiredType.DUAL_SEAMLESS))).toBe('66 17');

    const nc17 = buildSetNcAsmParamPayload({
      inquiredType: NcAsmInquiredType.DUAL_SEAMLESS,
      mode: 'asm',
      asmLevel: 15,
      voiceMode: true,
      underChanging: false,
    });
    expect(toHex(nc17)).toBe('68 17 01 01 01 01 0F');
    const parsed17 = parseNcAsmParamPayload(nc17);
    expect(parsed17?.mode).toBe('asm');
    expect(parsed17?.asmLevel).toBe(15);
    expect(parsed17?.voiceMode).toBe(true);

    const nc19 = buildSetNcAsmParamPayload({
      inquiredType: NcAsmInquiredType.DUAL_SEAMLESS_NA,
      mode: 'asm',
      asmLevel: 12,
      voiceMode: false,
      noiseAdaptive: true,
      noiseAdaptiveSensitivity: NoiseAdaptiveSensitivity.HIGH,
    });
    expect(toHex(nc19)).toBe('68 19 01 01 01 00 0C 01 01');
    const parsed19 = parseNcAsmParamPayload(nc19);
    expect(parsed19?.noiseAdaptive).toBe(true);
    expect(parsed19?.noiseAdaptiveSensitivity).toBe(NoiseAdaptiveSensitivity.HIGH);
  });

  test('3. Equalizer (EQEBB_*) capability, extended info, and param round-trip', () => {
    expect(toHex(buildGetEqCapabilityPayload())).toBe('50 00 01');
    expect(toHex(buildGetEqExtendedInfoPayload())).toBe('5A 00');
    expect(toHex(buildGetEqParamPayload())).toBe('56 00');

    expect(Object.keys(EqPresetId)).toHaveLength(59);
    expect(EqPresetId.GAMING_EQ).toBe(0x20);
    expect(EqPresetId.FPS_1).toBe(0x21);
    expect(EqPresetId.FPS_2).toBe(0x22);
    expect(EqPresetId.FPS_3).toBe(0x23);
    expect(EqPresetId.ARTIST_COLLAB1).toBe(0xb0);
    expect(EqPresetId.ARTIST_COLLAB12).toBe(0xbb);
    expect(EqPresetId.UNSPECIFIED).toBe(0xff);
    expect(EQ_PRESET_CATALOG).toHaveLength(30);

    expect(getEqPresetLabel(EqPresetId.OFF, '')).toBe('Off');
    expect(getEqPresetLabel(EqPresetId.FPS_1, 'ignored')).toBe('FPS-1');
    expect(getEqPresetLabel(EqPresetId.ARTIST_COLLAB1, 'Apache 207')).toBe('Apache 207');
    expect(getEqPresetLabel(EqPresetId.ARTIST_COLLAB2, '')).toBe("Creators' EQ 2");

    const capPayload = fromHex(
      '51 00 06 15 04 ' +
        '00 00 ' +
        '21 00 ' +
        'A1 08 43 75 73 74 6F 6D 20 31 ' +
        'B0 0A 41 70 61 63 68 65 20 32 30 37'
    );
    const cap = parseEqCapabilityPayload(capPayload);
    expect(cap?.bandCount).toBe(6);
    expect(cap?.levelSteps).toBe(21);
    expect(cap?.presets).toEqual([
      { id: EqPresetId.OFF, name: 'Off', rawName: '', description: '' },
      {
        id: EqPresetId.FPS_1,
        name: 'FPS-1',
        rawName: '',
        description: EQ_PRESET_DESCRIPTIONS[EqPresetId.FPS_1],
      },
      {
        id: EqPresetId.USER_SETTING1,
        name: 'Custom 1',
        rawName: 'Custom 1',
        description: EQ_PRESET_DESCRIPTIONS[EqPresetId.USER_SETTING1],
      },
      {
        id: EqPresetId.ARTIST_COLLAB1,
        name: 'Apache 207',
        rawName: 'Apache 207',
        description: EQ_PRESET_DESCRIPTIONS[EqPresetId.ARTIST_COLLAB1],
      },
    ]);

    const ultCap = parseEqCapabilityPayload(fromHex('51 03 07 15 02 02 00 00 10 00'));
    expect(ultCap?.ultModeSteps).toBe(2);
    expect(ultCap?.presets).toHaveLength(2);
    expect(ultCap?.presets[1].name).toBe('Bright');

    const extPayload = fromHex(
      '5B 00 06 10 00 01 01 01 90 02 00 01 02 00 64 02 00 3F 02 00 10'
    );
    const ext = parseEqExtendedInfoPayload(extPayload);
    expect(ext?.bandCount).toBe(6);
    expect(ext?.bands[0].isClearBass).toBe(true);
    expect(ext?.bands[0].label).toBe('Clear Bass');
    expect(ext?.bands[1].label).toBe('400 Hz');
    expect(ext?.bands[2].label).toBe('1 kHz');
    expect(ext?.bands[3].label).toBe('10 kHz');

    const setEq = buildSetEqParamPayload({
      inquiredType: EqEbbInquiredType.PRESET_EQ,
      presetId: EqPresetId.CUSTOM,
      bandSteps: [12, 10, 11, 13, 14, 12],
    });
    expect(toHex(setEq)).toBe('58 00 A0 06 0C 0A 0B 0D 0E 0C');
    const { frame: eqFrame } = roundTripFrame(DataType.DATA_MDR, 0, setEq);
    expect(parseEqParamPayload(eqFrame.payload)?.bandSteps).toEqual([12, 10, 11, 13, 14, 12]);
    expect(describeFrame(eqFrame)).toMatch(/preset=Manual/);
  });

  test('4. Assignable Touch / Button Controls (SYSTEM_*)', () => {
    expect(toHex(buildGetSystemCapabilityPayload(SystemInquiredType.ASSIGNABLE_SETTINGS))).toBe(
      'F0 03'
    );
    expect(toHex(buildGetSystemStatusPayload(SystemInquiredType.ASSIGNABLE_SETTINGS))).toBe(
      'F2 03'
    );
    expect(toHex(buildGetSystemParamPayload(SystemInquiredType.ASSIGNABLE_SETTINGS))).toBe('F6 03');

    expect(parseAssignableStatusPayload(fromHex('F3 03 02 00 01'))?.enabled).toEqual([true, false]);

    const capPayload = fromHex(
      'F1 03 02 ' +
        '00 00 00 02 00 01 00 00 01 FF 00 00 ' +
        '01 00 20 02 20 01 00 00 10 FF 00 00'
    );
    const cap = parseAssignableCapabilityPayload(capPayload);
    expect(cap?.keys).toHaveLength(2);
    expect(cap?.keys[0].label).toBe('Left Earbud');
    expect(cap?.keys[1].label).toBe('Right Earbud');
    expect(cap?.keys[0].presets[0].label).toBe('Ambient Sound Control');
    expect(cap?.keys[1].presets[0].label).toBe('Playback Control');

    const setAssign = buildSetAssignableParamPayload([0x00, 0x10]);
    expect(toHex(setAssign)).toBe('F8 03 02 00 10');
    const { frame } = roundTripFrame(DataType.DATA_MDR, 1, setAssign);
    expect(parseAssignableParamPayload(frame.payload)?.presets).toEqual([0x00, 0x10]);
    expect(describeFrame(frame)).toMatch(/Ambient Sound Control, Volume Control/);

    const disableVa = buildSetVoiceAssistantPayload(VoiceAssistant.NO_FUNCTION);
    expect(toHex(disableVa)).toBe('F8 04 FF');
    expect(parseVoiceAssistantPayload(disableVa)?.enabled).toBe(false);
    const { frame: vaFrame } = roundTripFrame(
      DataType.DATA_MDR,
      0,
      buildSetVoiceAssistantPayload(VoiceAssistant.VOICE_RECOGNITION)
    );
    expect(parseVoiceAssistantPayload(vaFrame.payload)?.enabled).toBe(true);
    expect(describeFrame(vaFrame)).toMatch(/VOICE_ASSISTANT=Voice Recognition/);
  });

  test('5. Device Switching & Multipoint (Table 2, DATA_MDR_NO2 = 0x0E)', () => {
    expect(toHex(buildGetPeripheralStatusPayload())).toBe('32 02');
    expect(toHex(buildGetPeripheralParamPayload())).toBe('36 02');

    const setStatus = buildSetPeripheralStatusPayload({
      inquiredType: PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD,
      bluetoothMode: PeripheralBluetoothMode.INQUIRY_SCAN_MODE,
      enabled: true,
    });
    expect(toHex(setStatus)).toBe('34 02 01 00');
    const { frame: stFrame } = roundTripFrame(DataType.DATA_MDR_NO2, 0, setStatus);
    expect(parsePeripheralStatusPayload(stFrame.payload)).toEqual({
      inquiredType: PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD,
      bluetoothMode: PeripheralBluetoothMode.INQUIRY_SCAN_MODE,
      pairingMode: true,
      enabled: true,
    });
    expect(describeFrame(stFrame)).toMatch(/multipoint=ON pairing=ON/);

    const macAscii = Array.from(new TextEncoder().encode('AA:BB:CC:DD:EE:FF'));
    const devPayload = new Uint8Array([
      CommandTable2.PERI_RET_PARAM,
      PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD,
      1,
      ...macAscii,
      1,
      0x24,
      0x04,
      0x04,
      3,
      0x4d,
      0x61,
      0x63,
      1,
    ]);
    const { frame: devFrame } = roundTripFrame(DataType.DATA_MDR_NO2, 1, devPayload);
    const parsedDevs = parsePeripheralDevicesPayload(devFrame.payload);
    expect(parsedDevs?.devices).toHaveLength(1);
    expect(parsedDevs?.devices[0].mac).toBe('AA:BB:CC:DD:EE:FF');
    expect(parsedDevs?.devices[0].name).toBe('Mac');
    expect(parsedDevs?.devices[0].connected).toBe(true);
    expect(parsedDevs?.devices[0].cod).toBe(0x240404);
    expect(parsedDevs?.activeIndex).toBe(1);

    const connectCmd = buildPeripheralActionPayload({
      action: ConnectivityActionType.CONNECT,
      mac: 'AA:BB:CC:DD:EE:FF',
    });
    expect(connectCmd).toHaveLength(20);
    expect(connectCmd[0]).toBe(CommandTable2.PERI_SET_EXTENDED_PARAM);
    expect(connectCmd[2]).toBe(ConnectivityActionType.CONNECT);

    const switchCmd = buildSourceSwitchPayload('AA:BB:CC:DD:EE:FF');
    expect(switchCmd).toHaveLength(19);
    expect(switchCmd[0]).toBe(CommandTable2.PERI_SET_EXTENDED_PARAM);
    expect(switchCmd[1]).toBe(PeripheralInquiredType.SOURCE_SWITCH_CONTROL);
    const { wire: switchWire } = roundTripFrame(DataType.DATA_MDR_NO2, 0, switchCmd);
    expect(toHex(switchWire)).toContain('3D 2C');
  });

  test('6. Eartip Fit Test (WEARING_STATUS_DETECTOR = 0x06)', () => {
    expect(toHex(buildSetEarpieceModePayload(true, 1))).toBe('F4 06 01 01');
    expect(toHex(buildSetEarpieceModePayload(false, 1))).toBe('F4 06 00 01');

    expect(parseEarpieceModeStatusPayload(fromHex('F5 06 00 01 01 00'))).toEqual({
      enabled: true,
      modeIn: true,
      numSelected: 1,
      resultCode: 0,
    });

    const startOp = buildSetEarpieceOperationPayload({
      operation: EarpieceOperation.DETECTION_START,
      index: 0,
      series: EarpieceSeries.POLYURETHANE,
      size: EarpieceSize.NOT_DETERMINED,
    });
    expect(toHex(startOp)).toBe('F8 06 00 00 01 FF');

    const progress = parseEarpieceOperationStatusPayload(fromHex('F9 06 01 00'));
    expect(progress?.status).toBe(EarpieceOperationStatus.STARTED);
    expect(progress?.errorCode).toBe(0);

    const resultFrame = roundTripFrame(DataType.DATA_MDR, 1, fromHex('FD 06 00 01')).frame;
    const result = parseEarpieceResultPayload(resultFrame.payload);
    expect(result?.left).toBe(EarpieceResult.GOOD);
    expect(result?.right).toBe(EarpieceResult.POOR);
    expect(result?.leftGood).toBe(true);
    expect(result?.rightGood).toBe(false);
    expect(describeFrame(resultFrame)).toMatch(/EARTIP L=GOOD R=POOR/);
  });

  test('7. Quick-Win Settings (Speak-to-Chat, DSEE, BT Quality, Wear, Auto Power Off, Power Off, Voice Guidance)', () => {
    const stcOn = buildSetSpeakToChatParamPayload({
      inquiredType: SystemInquiredType.SMART_TALKING_MODE_TYPE2,
      enabled: true,
      preview: false,
    });
    expect(toHex(stcOn)).toBe('F8 0C 00 01');
    expect(parseSpeakToChatParamPayload(stcOn)?.enabled).toBe(true);

    expect(toHex(buildGetSystemExtParamPayload(SystemInquiredType.SMART_TALKING_MODE_TYPE2))).toBe(
      'FA 0C'
    );
    const stcExt = buildSetSpeakToChatExtParamPayload({
      inquiredType: SystemInquiredType.SMART_TALKING_MODE_TYPE2,
      sensitivity: DetectSensitivity.HIGH,
      modeOutTime: ModeOutTime.FAST,
    });
    expect(toHex(stcExt)).toBe('FC 0C 01 00');
    expect(parseSpeakToChatExtParamPayload(stcExt)).toEqual({
      inquiredType: SystemInquiredType.SMART_TALKING_MODE_TYPE2,
      sensitivity: DetectSensitivity.HIGH,
      modeOutTime: ModeOutTime.FAST,
    });

    expect(toHex(buildGetAudioParamPayload(AudioInquiredType.CONNECTION_MODE))).toBe('E6 00');
    const connStable = buildSetConnectionModePayload(PriorMode.CONNECTION_QUALITY_PRIOR);
    expect(toHex(connStable)).toBe('E8 00 01');
    expect(parseConnectionModePayload(connStable)?.priorMode).toBe(
      PriorMode.CONNECTION_QUALITY_PRIOR
    );

    const dseeAuto = buildSetUpscalingPayload(true);
    expect(toHex(dseeAuto)).toBe('E8 01 01');
    expect(parseUpscalingPayload(dseeAuto)?.enabled).toBe(true);

    const wearOn = buildSetWearDetectionPayload(true);
    expect(toHex(wearOn)).toBe('F8 01 00');
    expect(parseWearDetectionPayload(wearOn)?.enabled).toBe(true);

    expect(
      toHex(buildGetPowerParamPayload(PowerInquiredType.AUTO_POWER_OFF_WEARING_DETECTION))
    ).toBe('26 05');
    const apo = buildSetAutoPowerOffPayload({
      inquiredType: PowerInquiredType.AUTO_POWER_OFF_WEARING_DETECTION,
      activeElement: AutoPowerOffElement.DISABLE,
      lastActiveElement: AutoPowerOffElement.WHEN_REMOVED,
    });
    expect(toHex(apo)).toBe('28 05 11 10');
    expect(parseAutoPowerOffPayload(apo)).toEqual({
      inquiredType: PowerInquiredType.AUTO_POWER_OFF_WEARING_DETECTION,
      activeElement: AutoPowerOffElement.DISABLE,
      lastActiveElement: AutoPowerOffElement.WHEN_REMOVED,
    });

    expect(toHex(buildPowerOffPayload())).toBe('28 03 01');

    expect(toHex(buildGetVoiceGuidanceParamPayload(VoiceGuidanceInquiredType.ONLY_ON_OFF))).toBe(
      '46 03'
    );
    const vgOff = buildSetVoiceGuidanceOnOffPayload(false, VoiceGuidanceInquiredType.ONLY_ON_OFF);
    expect(toHex(vgOff)).toBe('48 03 01');
    expect(parseVoiceGuidanceOnOffPayload(vgOff)?.enabled).toBe(false);

    const vgVolNeg = buildSetVoiceGuidanceVolumePayload(
      -2,
      VoiceGuidanceInquiredType.VOLUME_5_STEPS
    );
    expect(toHex(vgVolNeg)).toBe('48 21 FE');
    const { frame: vgFrame } = roundTripFrame(DataType.DATA_MDR_NO2, 1, vgVolNeg);
    expect(parseVoiceGuidanceVolumePayload(vgFrame.payload)?.volume).toBe(-2);
    expect(describeFrame(vgFrame)).toMatch(/VOICE_GUIDANCE_VOL=-2/);
  });
});
