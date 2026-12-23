import test from 'node:test';
import assert from 'node:assert/strict';

import {
  AudioCodec,
  AudioInquiredType,
  AutoPowerOffElement,
  BatteryChargingStatus,
  Command,
  CommandTable2,
  CommonInquiredType,
  ConnectivityActionType,
  DataType,
  DetectSensitivity,
  DeviceInfoType,
  EQ_PRESET_CATALOG,
  EQ_PRESET_DESCRIPTIONS,
  EQ_PRESET_LABELS,
  EarpieceModeStatus,
  EarpieceOperation,
  EarpieceOperationStatus,
  EarpieceResult,
  EarpieceSeries,
  EarpieceSize,
  EnableDisable,
  EqBandInformationType,
  EqEbbInquiredType,
  EqPresetId,
  FrameDecoder,
  FunctionTypeTable1,
  FunctionTypeTable2,
  ModeOutTime,
  NcAsmInquiredType,
  NoiseAdaptiveSensitivity,
  OnOffSettingValue,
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
  computeChecksum,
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
} from './protocol.js';

function fromHex(hex) {
  const clean = hex.replace(/\s+/g, '');
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function roundTripFrame(dataType, seqNo, payload) {
  const wire = encodeFrame(dataType, seqNo, payload);
  const frames = [];
  const decoder = new FrameDecoder((f) => frames.push(f));
  // Feed in fragmented 3-byte chunks to also verify streaming reassembly
  for (let i = 0; i < wire.length; i += 3) {
    decoder.feed(wire.subarray(i, i + 3));
  }
  assert.equal(frames.length, 1);
  assert.equal(frames[0].valid, true, frames[0].error || 'expected valid frame');
  assert.equal(frames[0].dataType, dataType);
  assert.equal(frames[0].seqNo, seqNo);
  assert.deepEqual(frames[0].payload, payload);
  return { wire, frame: frames[0] };
}

test('Framing, checksum, and 0x3C/0x3D/0x3E byte escaping round-trip', () => {
  const tricky = new Uint8Array([0x3c, 0x3d, 0x3e, 0x00, 0xff, 0x3c, 0x3e]);
  const escaped = escapeBytes(tricky);
  assert.equal(toHex(escaped), '3D 2C 3D 2D 3D 2E 00 FF 3D 2C 3D 2E');
  assert.deepEqual(unescapeBytes(escaped), tricky);

  // Full wire round-trip with markers inside payload
  const { wire } = roundTripFrame(DataType.DATA_MDR, 1, tricky);
  assert.equal(wire[0], 0x3e);
  assert.equal(wire[wire.length - 1], 0x3c);
  // Inner bytes must not contain unescaped 0x3C or 0x3E
  for (let i = 1; i < wire.length - 1; i++) {
    assert.notEqual(wire[i], 0x3c);
    assert.notEqual(wire[i], 0x3e);
  }

  // ACK frame vector: > 01 01 00 00 00 00 02 <
  const ack = encodeAckFrame(1);
  assert.equal(toHex(ack), '3E 01 01 00 00 00 00 02 3C');

  // Verify checksum mismatch is caught
  const badWire = new Uint8Array(ack);
  badWire[badWire.length - 2] ^= 0xff;
  const decoded = [];
  new FrameDecoder((f) => decoded.push(f)).feed(badWire);
  assert.equal(decoded.length, 1);
  assert.equal(decoded[0].valid, false);
  assert.match(decoded[0].error, /Checksum mismatch/);
});

test('1. Device Info, Support Functions (T1 & T2), Battery & Codec', () => {
  // Protocol info request
  assert.equal(toHex(buildGetProtocolInfoPayload()), '00 00');

  // Model Name: "WF-1000XM5"
  assert.equal(toHex(buildGetDeviceInfoPayload(DeviceInfoType.MODEL_NAME)), '04 01');
  const modelPayload = fromHex('05 01 0A 57 46 2D 31 30 30 30 58 4D 35');
  const { frame: modelFrame } = roundTripFrame(DataType.DATA_MDR, 0, modelPayload);
  const modelInfo = parseDeviceInfoPayload(modelFrame.payload);
  assert.equal(modelInfo.modelName, 'WF-1000XM5');
  assert.match(describeFrame(modelFrame), /WF-1000XM5/);

  // Firmware Version: "3.2.1"
  const fwPayload = fromHex('05 02 05 33 2E 32 2E 31');
  const fwInfo = parseDeviceInfoPayload(fwPayload);
  assert.equal(fwInfo.fwVersion, '3.2.1');

  // Series & Color: Premium (0x30) / Black (0x01)
  const scPayload = fromHex('05 03 30 01');
  const scInfo = parseDeviceInfoPayload(scPayload);
  assert.equal(scInfo.series, 'Premium');
  assert.equal(scInfo.color, 'Black');

  // Support Function (Table 1 & Table 2) — 2-byte [type, priority] pairs
  assert.equal(toHex(buildGetSupportFunctionPayload()), '06 00');
  const supT1 = fromHex('07 00 04 12 00 21 00 50 00 6B 00');
  const parsedT1 = parseSupportFunctionPayload(supT1);
  assert.equal(parsedT1.count, 4);
  assert.deepEqual(
    parsedT1.functions.map((f) => f.type),
    [
      FunctionTypeTable1.CODEC_INDICATOR,
      FunctionTypeTable1.LEFT_RIGHT_BATTERY_LEVEL_INDICATOR,
      FunctionTypeTable1.PRESET_EQ,
      FunctionTypeTable1.NCASM_DUAL,
    ]
  );

  const supT2 = fromHex('07 00 03 31 00 32 00 45 00');
  const { frame: t2Frame } = roundTripFrame(DataType.DATA_MDR_NO2, 1, supT2);
  const parsedT2 = parseSupportFunctionPayload(t2Frame.payload);
  assert.deepEqual(
    parsedT2.functions.map((f) => f.type),
    [
      FunctionTypeTable2.SOURCE_SWITCH_CONTROL,
      FunctionTypeTable2.PAIRING_DEVICE_MANAGEMENT_WITH_COD_CLASSIC_BT,
      FunctionTypeTable2.VOICE_GUIDANCE_ONLY_ON_OFF,
    ]
  );
  assert.match(describeFrame(t2Frame), /\[T2\] \(3 functions\)/);

  // Audio Codec (COMMON_GET_STATUS 0x02 -> LDAC 0x10)
  assert.equal(toHex(buildGetCommonStatusPayload(CommonInquiredType.AUDIO_CODEC)), '12 02');
  const codecFrame = roundTripFrame(DataType.DATA_MDR, 0, fromHex('13 02 10')).frame;
  assert.deepEqual(parseCodecStatusPayload(codecFrame.payload), {
    codec: AudioCodec.LDAC,
    label: 'LDAC',
  });
  assert.match(describeFrame(codecFrame), /CODEC=LDAC/);

  // L/R Battery & Cradle Battery
  assert.equal(toHex(buildGetPowerStatusPayload(PowerInquiredType.LEFT_RIGHT_BATTERY)), '22 01');
  const lrBatt = parsePowerStatusPayload(fromHex('23 01 55 00 5A 01'));
  assert.deepEqual(lrBatt, {
    kind: 'lr',
    inquiredType: PowerInquiredType.LEFT_RIGHT_BATTERY,
    leftLevel: 85,
    leftCharging: BatteryChargingStatus.NOT_CHARGING,
    rightLevel: 90,
    rightCharging: BatteryChargingStatus.CHARGING,
  });

  const cradleBatt = parsePowerStatusPayload(fromHex('25 02 46 03'));
  assert.deepEqual(cradleBatt, {
    kind: 'cradle',
    inquiredType: PowerInquiredType.CRADLE_BATTERY,
    level: 70,
    charging: BatteryChargingStatus.CHARGED,
  });
});

test('2. NCASM existing protocol preservation (0x17, 0x19, 0x16)', () => {
  assert.equal(toHex(buildGetNcAsmParamPayload(NcAsmInquiredType.DUAL_SEAMLESS)), '66 17');

  const nc17 = buildSetNcAsmParamPayload({
    inquiredType: NcAsmInquiredType.DUAL_SEAMLESS,
    mode: 'asm',
    asmLevel: 15,
    voiceMode: true,
    underChanging: false,
  });
  assert.equal(toHex(nc17), '68 17 01 01 01 01 0F');
  const parsed17 = parseNcAsmParamPayload(nc17);
  assert.equal(parsed17.mode, 'asm');
  assert.equal(parsed17.asmLevel, 15);
  assert.equal(parsed17.voiceMode, true);

  const nc19 = buildSetNcAsmParamPayload({
    inquiredType: NcAsmInquiredType.DUAL_SEAMLESS_NA,
    mode: 'asm',
    asmLevel: 12,
    voiceMode: false,
    noiseAdaptive: true,
    noiseAdaptiveSensitivity: NoiseAdaptiveSensitivity.HIGH,
  });
  assert.equal(toHex(nc19), '68 19 01 01 01 00 0C 01 01');
  const parsed19 = parseNcAsmParamPayload(nc19);
  assert.equal(parsed19.noiseAdaptive, true);
  assert.equal(parsed19.noiseAdaptiveSensitivity, NoiseAdaptiveSensitivity.HIGH);
});

test('3. Equalizer (EQEBB_*) capability, extended info, and param round-trip', () => {
  assert.equal(toHex(buildGetEqCapabilityPayload()), '50 00 01');
  assert.equal(toHex(buildGetEqExtendedInfoPayload()), '5A 00');
  assert.equal(toHex(buildGetEqParamPayload()), '56 00');

  // Verify complete 59-entry EqPresetId enum extracted from apks/base.apk
  assert.equal(Object.keys(EqPresetId).length, 59);
  assert.equal(EqPresetId.GAMING_EQ, 0x20);
  assert.equal(EqPresetId.FPS_1, 0x21);
  assert.equal(EqPresetId.FPS_2, 0x22);
  assert.equal(EqPresetId.FPS_3, 0x23);
  assert.equal(EqPresetId.ARTIST_COLLAB1, 0xb0);
  assert.equal(EqPresetId.ARTIST_COLLAB12, 0xbb);
  assert.equal(EqPresetId.UNSPECIFIED, 0xff);
  assert.equal(EQ_PRESET_CATALOG.length, 30);

  // Label resolution matches EqResourceMap.d (fixed localized labels vs dynamic Creators' EQ)
  assert.equal(getEqPresetLabel(EqPresetId.OFF, ''), 'Off');
  assert.equal(getEqPresetLabel(EqPresetId.FPS_1, 'ignored'), 'FPS-1');
  assert.equal(getEqPresetLabel(EqPresetId.ARTIST_COLLAB1, 'Apache 207'), 'Apache 207');
  assert.equal(getEqPresetLabel(EqPresetId.ARTIST_COLLAB2, ''), "Creators' EQ 2");

  // Capability (kn0.z — PRESET_EQ 0x00): 6 bands, 21 steps (-10..+10), 4 presets (Off, FPS-1, Custom 1, ARTIST_COLLAB1 "Apache 207")
  // Note: byte 4 is presetCount, presets start at byte 5 (no displayLanguage byte in response!)
  const capPayload = fromHex(
    '51 00 06 15 04 ' +
      '00 00 ' +
      '21 00 ' +
      'A1 08 43 75 73 74 6F 6D 20 31 ' +
      'B0 0A 41 70 61 63 68 65 20 32 30 37'
  );
  const cap = parseEqCapabilityPayload(capPayload);
  assert.equal(cap.bandCount, 6);
  assert.equal(cap.levelSteps, 21);
  assert.deepEqual(cap.presets, [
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

  // Capability (kn0.a0 — PRESET_EQ_AND_ULT_MODE 0x03): byte 4 is ultModeSteps, byte 5 is presetCount, presets start at byte 6
  const ultCap = parseEqCapabilityPayload(fromHex('51 03 07 15 02 02 00 00 10 00'));
  assert.equal(ultCap.ultModeSteps, 2);
  assert.equal(ultCap.presets.length, 2);
  assert.equal(ultCap.presets[1].name, 'Bright');

  // Extended Info: Clear Bass (0x10 0x0001), 400Hz (0x01 0x0190), 1kHz (0x02 0x0001), 2.5kHz (0x02 0x0019), 6.3kHz (0x02 0x003F), 16kHz (0x02 0x0010)
  const extPayload = fromHex(
    '5B 00 06 10 00 01 01 01 90 02 00 01 02 00 64 02 00 3F 02 00 10'
  );
  const ext = parseEqExtendedInfoPayload(extPayload);
  assert.equal(ext.bandCount, 6);
  assert.equal(ext.bands[0].isClearBass, true);
  assert.equal(ext.bands[0].label, 'Clear Bass');
  assert.equal(ext.bands[1].label, '400 Hz');
  assert.equal(ext.bands[2].label, '1 kHz');
  assert.equal(ext.bands[3].label, '10 kHz');

  // Set & Parse Param
  const setEq = buildSetEqParamPayload({
    inquiredType: EqEbbInquiredType.PRESET_EQ,
    presetId: EqPresetId.CUSTOM,
    bandSteps: [12, 10, 11, 13, 14, 12],
  });
  assert.equal(toHex(setEq), '58 00 A0 06 0C 0A 0B 0D 0E 0C');
  const { frame: eqFrame } = roundTripFrame(DataType.DATA_MDR, 0, setEq);
  assert.deepEqual(parseEqParamPayload(eqFrame.payload).bandSteps, [12, 10, 11, 13, 14, 12]);
  assert.match(describeFrame(eqFrame), /preset=Manual/);
});

test('4. Assignable Touch / Button Controls (SYSTEM_*)', () => {
  assert.equal(toHex(buildGetSystemCapabilityPayload(SystemInquiredType.ASSIGNABLE_SETTINGS)), 'F0 03');
  assert.equal(toHex(buildGetSystemStatusPayload(SystemInquiredType.ASSIGNABLE_SETTINGS)), 'F2 03');
  assert.equal(toHex(buildGetSystemParamPayload(SystemInquiredType.ASSIGNABLE_SETTINGS)), 'F6 03');

  // Status: Left ENABLE (0x00), Right DISABLE (0x01)
  const assignStatus = parseAssignableStatusPayload(fromHex('F3 03 02 00 01'));
  assert.deepEqual(assignStatus.enabled, [true, false]);

  // Capability: 2 keys (Left=0x00, Right=0x01), Touch Sensor (0x00), 2 presets each
  const capPayload = fromHex(
    'F1 03 02 ' +
      '00 00 00 02 00 01 00 00 01 FF 00 00 ' +
      '01 00 20 02 20 01 00 00 10 FF 00 00'
  );
  const cap = parseAssignableCapabilityPayload(capPayload);
  assert.equal(cap.keys.length, 2);
  assert.equal(cap.keys[0].label, 'Left Earbud');
  assert.equal(cap.keys[1].label, 'Right Earbud');
  assert.equal(cap.keys[0].presets[0].label, 'Ambient Sound Control');
  assert.equal(cap.keys[1].presets[0].label, 'Playback Control');

  // Set & Parse Param: Left=Ambient Sound (0x00), Right=Volume Control (0x10)
  const setAssign = buildSetAssignableParamPayload([0x00, 0x10]);
  assert.equal(toHex(setAssign), 'F8 03 02 00 10');
  const { frame } = roundTripFrame(DataType.DATA_MDR, 1, setAssign);
  assert.deepEqual(parseAssignableParamPayload(frame.payload).presets, [0x00, 0x10]);
  assert.match(describeFrame(frame), /Ambient Sound Control, Volume Control/);

  // Voice Assistant Settings (0x04): Disable (0xFF) vs Voice Recognition (0x30)
  const disableVa = buildSetVoiceAssistantPayload(VoiceAssistant.NO_FUNCTION);
  assert.equal(toHex(disableVa), 'F8 04 FF');
  assert.equal(parseVoiceAssistantPayload(disableVa).enabled, false);
  const { frame: vaFrame } = roundTripFrame(
    DataType.DATA_MDR,
    0,
    buildSetVoiceAssistantPayload(VoiceAssistant.VOICE_RECOGNITION)
  );
  assert.equal(parseVoiceAssistantPayload(vaFrame.payload).enabled, true);
  assert.match(describeFrame(vaFrame), /VOICE_ASSISTANT=Voice Recognition/);
});

test('5. Device Switching & Multipoint (Table 2, DATA_MDR_NO2 = 0x0E)', () => {
  assert.equal(toHex(buildGetPeripheralStatusPayload()), '32 02');
  assert.equal(toHex(buildGetPeripheralParamPayload()), '36 02');

  // Multipoint ENABLE (0x00!) + INQUIRY_SCAN_MODE (0x01)
  const setStatus = buildSetPeripheralStatusPayload({
    inquiredType: PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD,
    bluetoothMode: PeripheralBluetoothMode.INQUIRY_SCAN_MODE,
    enabled: true,
  });
  assert.equal(toHex(setStatus), '34 02 01 00');
  const { frame: stFrame } = roundTripFrame(DataType.DATA_MDR_NO2, 0, setStatus);
  assert.deepEqual(parsePeripheralStatusPayload(stFrame.payload), {
    inquiredType: PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD,
    bluetoothMode: PeripheralBluetoothMode.INQUIRY_SCAN_MODE,
    pairingMode: true,
    enabled: true,
  });
  assert.match(describeFrame(stFrame), /multipoint=ON pairing=ON/);

  // Paired Devices with CoD (0x02): 1 device "Mac" (4D 61 63) at "AA:BB:CC:DD:EE:FF", connectedIndex=1, CoD=0x240404, activeIndex=1
  const macAscii = Array.from(new TextEncoder().encode('AA:BB:CC:DD:EE:FF'));
  const devPayload = new Uint8Array([
    CommandTable2.PERI_RET_PARAM,
    PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD,
    1,
    ...macAscii,
    1, // connectedIndex
    0x24,
    0x04,
    0x04, // CoD
    3,
    0x4d,
    0x61,
    0x63, // "Mac"
    1, // activeIndex
  ]);
  const { frame: devFrame } = roundTripFrame(DataType.DATA_MDR_NO2, 1, devPayload);
  const parsedDevs = parsePeripheralDevicesPayload(devFrame.payload);
  assert.equal(parsedDevs.devices.length, 1);
  assert.equal(parsedDevs.devices[0].mac, 'AA:BB:CC:DD:EE:FF');
  assert.equal(parsedDevs.devices[0].name, 'Mac');
  assert.equal(parsedDevs.devices[0].connected, true);
  assert.equal(parsedDevs.devices[0].cod, 0x240404);
  assert.equal(parsedDevs.activeIndex, 1);

  // Connect / Disconnect / Unpair action (0x3C) & Source Switch (0x3C 0x01)
  const connectCmd = buildPeripheralActionPayload({
    action: ConnectivityActionType.CONNECT,
    mac: 'AA:BB:CC:DD:EE:FF',
  });
  assert.equal(connectCmd.length, 20);
  assert.equal(connectCmd[0], CommandTable2.PERI_SET_EXTENDED_PARAM);
  assert.equal(connectCmd[2], ConnectivityActionType.CONNECT);

  const switchCmd = buildSourceSwitchPayload('AA:BB:CC:DD:EE:FF');
  assert.equal(switchCmd.length, 19);
  assert.equal(switchCmd[0], CommandTable2.PERI_SET_EXTENDED_PARAM);
  assert.equal(switchCmd[1], PeripheralInquiredType.SOURCE_SWITCH_CONTROL);
  // Note: 0x3C opcode itself must be escaped on the wire!
  const { wire: switchWire } = roundTripFrame(DataType.DATA_MDR_NO2, 0, switchCmd);
  assert.ok(toHex(switchWire).includes('3D 2C'), '0x3C opcode must be escaped as 3D 2C on wire');
});

test('6. Eartip Fit Test (WEARING_STATUS_DETECTOR = 0x06)', () => {
  assert.equal(toHex(buildSetEarpieceModePayload(true, 1)), 'F4 06 01 01');
  assert.equal(toHex(buildSetEarpieceModePayload(false, 1)), 'F4 06 00 01');

  const modeStatus = parseEarpieceModeStatusPayload(fromHex('F5 06 00 01 01 00'));
  assert.deepEqual(modeStatus, { enabled: true, modeIn: true, numSelected: 1, resultCode: 0 });

  const startOp = buildSetEarpieceOperationPayload({
    operation: EarpieceOperation.DETECTION_START,
    index: 0,
    series: EarpieceSeries.POLYURETHANE,
    size: EarpieceSize.NOT_DETERMINED,
  });
  assert.equal(toHex(startOp), 'F8 06 00 00 01 FF');

  const progress = parseEarpieceOperationStatusPayload(fromHex('F9 06 01 00'));
  assert.equal(progress.status, EarpieceOperationStatus.STARTED);
  assert.equal(progress.errorCode, 0);

  const resultFrame = roundTripFrame(DataType.DATA_MDR, 1, fromHex('FD 06 00 01')).frame;
  const result = parseEarpieceResultPayload(resultFrame.payload);
  assert.equal(result.left, EarpieceResult.GOOD);
  assert.equal(result.right, EarpieceResult.POOR);
  assert.equal(result.leftGood, true);
  assert.equal(result.rightGood, false);
  assert.match(describeFrame(resultFrame), /EARTIP L=GOOD R=POOR/);
});

test('7. Quick-Win Settings (Speak-to-Chat, DSEE, BT Quality, Wear, Auto Power Off, Power Off, Voice Guidance)', () => {
  // Speak-to-Chat Type 2 (OnOffSettingValue: ON=0x00, OFF=0x01)
  const stcOn = buildSetSpeakToChatParamPayload({
    inquiredType: SystemInquiredType.SMART_TALKING_MODE_TYPE2,
    enabled: true,
    preview: false,
  });
  assert.equal(toHex(stcOn), 'F8 0C 00 01');
  assert.equal(parseSpeakToChatParamPayload(stcOn).enabled, true);

  assert.equal(toHex(buildGetSystemExtParamPayload(SystemInquiredType.SMART_TALKING_MODE_TYPE2)), 'FA 0C');
  const stcExt = buildSetSpeakToChatExtParamPayload({
    inquiredType: SystemInquiredType.SMART_TALKING_MODE_TYPE2,
    sensitivity: DetectSensitivity.HIGH,
    modeOutTime: ModeOutTime.FAST,
  });
  assert.equal(toHex(stcExt), 'FC 0C 01 00');
  assert.deepEqual(parseSpeakToChatExtParamPayload(stcExt), {
    inquiredType: SystemInquiredType.SMART_TALKING_MODE_TYPE2,
    sensitivity: DetectSensitivity.HIGH,
    modeOutTime: ModeOutTime.FAST,
  });

  // Audio Quality: Connection Mode & DSEE
  assert.equal(toHex(buildGetAudioParamPayload(AudioInquiredType.CONNECTION_MODE)), 'E6 00');
  const connStable = buildSetConnectionModePayload(PriorMode.CONNECTION_QUALITY_PRIOR);
  assert.equal(toHex(connStable), 'E8 00 01');
  assert.equal(parseConnectionModePayload(connStable).priorMode, PriorMode.CONNECTION_QUALITY_PRIOR);

  const dseeAuto = buildSetUpscalingPayload(true);
  assert.equal(toHex(dseeAuto), 'E8 01 01');
  assert.equal(parseUpscalingPayload(dseeAuto).enabled, true);

  // Wear Detection (ON=0x00, OFF=0x01)
  const wearOn = buildSetWearDetectionPayload(true);
  assert.equal(toHex(wearOn), 'F8 01 00');
  assert.equal(parseWearDetectionPayload(wearOn).enabled, true);

  // Auto Power Off & Power Off
  assert.equal(toHex(buildGetPowerParamPayload(PowerInquiredType.AUTO_POWER_OFF_WEARING_DETECTION)), '26 05');
  const apo = buildSetAutoPowerOffPayload({
    inquiredType: PowerInquiredType.AUTO_POWER_OFF_WEARING_DETECTION,
    activeElement: AutoPowerOffElement.DISABLE,
    lastActiveElement: AutoPowerOffElement.WHEN_REMOVED,
  });
  assert.equal(toHex(apo), '28 05 11 10');
  assert.deepEqual(parseAutoPowerOffPayload(apo), {
    inquiredType: PowerInquiredType.AUTO_POWER_OFF_WEARING_DETECTION,
    activeElement: AutoPowerOffElement.DISABLE,
    lastActiveElement: AutoPowerOffElement.WHEN_REMOVED,
  });

  assert.equal(toHex(buildPowerOffPayload()), '28 03 01');

  // Voice Guidance (Table 2): On/Off + signed int8 volume (-2..+2)
  assert.equal(toHex(buildGetVoiceGuidanceParamPayload(VoiceGuidanceInquiredType.ONLY_ON_OFF)), '46 03');
  const vgOff = buildSetVoiceGuidanceOnOffPayload(false, VoiceGuidanceInquiredType.ONLY_ON_OFF);
  assert.equal(toHex(vgOff), '48 03 01');
  assert.equal(parseVoiceGuidanceOnOffPayload(vgOff).enabled, false);

  const vgVolNeg = buildSetVoiceGuidanceVolumePayload(-2, VoiceGuidanceInquiredType.VOLUME_5_STEPS);
  assert.equal(toHex(vgVolNeg), '48 21 FE');
  const { frame: vgFrame } = roundTripFrame(DataType.DATA_MDR_NO2, 1, vgVolNeg);
  assert.equal(parseVoiceGuidanceVolumePayload(vgFrame.payload).volume, -2);
  assert.match(describeFrame(vgFrame), /VOICE_GUIDANCE_VOL=-2/);
});
