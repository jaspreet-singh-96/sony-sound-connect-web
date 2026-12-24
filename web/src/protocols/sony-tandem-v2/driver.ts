import { BaseDeviceAdapter } from '../../core/baseAdapter.ts';
import type { DeviceModelDefinition, FeatureCard, ProtocolInfo } from '../../core/features.ts';
import {
  AutoAmbientSensitivity,
  AutoPowerOffMode,
  ChargingStatus,
  ConnectionQualityMode,
  DeviceCommands,
  SpeakToChatSensitivity,
  SpeakToChatTimeout,
  type AncMode,
  type AutoAmbientSensitivityValue,
  type AutoPowerOffModeValue,
  type ChargingStatusValue,
  type ConnectionQualityModeValue,
  type SpeakToChatSensitivityValue,
  type SpeakToChatTimeoutValue,
} from '../../core/state.ts';
import type {
  DriverContext,
  ProtocolDescriptor,
  Transport,
} from '../../core/types.ts';
import {
  Command,
  CommandTable2,
  DataType,
  FunctionTypeTable1,
  FunctionTypeTable2,
  RFCOMM_UUID_V2,
  hexByte,
} from './constants.ts';
import { describeFrame } from './describe.ts';
import { buildSonyFeatureCards } from '../sony-tandem-common/featureCards.ts';
import type { DecodedFrame } from './framing.ts';
import { TandemSession, type TandemSessionOptions } from './session.ts';
import {
  CommonInquiredType,
  DeviceInfoType,
  buildGetCommonStatusPayload,
  buildGetDeviceInfoPayload,
  buildGetProtocolInfoPayload,
  buildGetSupportFunctionPayload,
  parseCodecStatusPayload,
  parseDeviceInfoPayload,
  parseSupportFunctionPayload,
} from './commands/connect.ts';
import {
  AutoPowerOffElement,
  BatteryChargingStatus,
  PowerInquiredType,
  buildGetPowerParamPayload,
  buildGetPowerStatusPayload,
  buildPowerOffPayload,
  buildSetAutoPowerOffPayload,
  parseAutoPowerOffPayload,
  parsePowerStatusPayload,
} from './commands/power.ts';
import {
  NcAsmInquiredType,
  NoiseAdaptiveSensitivity,
  buildGetNcAsmParamPayload,
  buildSetNcAsmParamPayload,
  parseNcAsmParamPayload,
} from './commands/ncasm.ts';
import {
  EqEbbInquiredType,
  EqPresetId,
  buildGetEqCapabilityPayload,
  buildGetEqExtendedInfoPayload,
  buildGetEqParamPayload,
  buildSetEqParamPayload,
  parseEqCapabilityPayload,
  parseEqExtendedInfoPayload,
  parseEqParamPayload,
} from './commands/eq.ts';
import {
  AudioInquiredType,
  PriorMode,
  buildGetAudioParamPayload,
  buildSetConnectionModePayload,
  buildSetUpscalingPayload,
  parseConnectionModePayload,
  parseUpscalingPayload,
} from './commands/audio.ts';
import {
  DetectSensitivity,
  EARPIECE_ERROR_MESSAGES,
  EarpieceModeResultCode,
  EarpieceOperation,
  EarpieceOperationStatus,
  EarpieceSeries,
  EarpieceSize,
  ModeOutTime,
  SystemInquiredType,
  VoiceAssistant,
  buildGetSystemCapabilityPayload,
  buildGetSystemExtParamPayload,
  buildGetSystemParamPayload,
  buildGetSystemStatusPayload,
  buildSetAssignableParamPayload,
  buildSetEarpieceModePayload,
  buildSetEarpieceOperationPayload,
  buildSetSpeakToChatExtParamPayload,
  buildSetSpeakToChatParamPayload,
  buildSetVoiceAssistantPayload,
  buildSetWearDetectionPayload,
  parseAssignableCapabilityPayload,
  parseAssignableParamPayload,
  parseAssignableStatusPayload,
  parseEarpieceModeStatusPayload,
  parseEarpieceOperationStatusPayload,
  parseEarpieceResultPayload,
  parseSpeakToChatExtParamPayload,
  parseSpeakToChatParamPayload,
  parseVoiceAssistantPayload,
  parseWearDetectionPayload,
} from './commands/system.ts';
import {
  ConnectivityActionType,
  PeripheralBluetoothMode,
  PeripheralInquiredType,
  buildGetPeripheralParamPayload,
  buildGetPeripheralStatusPayload,
  buildPeripheralActionPayload,
  buildSetPeripheralStatusPayload,
  buildSourceSwitchPayload,
  parsePeripheralDevicesPayload,
  parsePeripheralStatusPayload,
} from './commands/peripheral.ts';
import {
  VoiceGuidanceInquiredType,
  buildGetVoiceGuidanceParamPayload,
  buildSetVoiceGuidanceOnOffPayload,
  buildSetVoiceGuidanceVolumePayload,
  parseVoiceGuidanceOnOffPayload,
  parseVoiceGuidanceVolumePayload,
} from './commands/voiceGuidance.ts';

/* ── Wire Enum <-> Canonical Domain Mappers ───────────────────────────────── */

const PROBE_ORDER: readonly number[] = [
  NcAsmInquiredType.DUAL_SEAMLESS,
  NcAsmInquiredType.DUAL_SEAMLESS_NA,
  NcAsmInquiredType.DUAL_SINGLE_SEAMLESS,
];

const CHARGING_FROM_WIRE: Readonly<Record<number, ChargingStatusValue>> = Object.freeze({
  [BatteryChargingStatus.NOT_CHARGING]: ChargingStatus.NOT_CHARGING,
  [BatteryChargingStatus.CHARGING]: ChargingStatus.CHARGING,
  [BatteryChargingStatus.UNKNOWN]: ChargingStatus.UNKNOWN,
  [BatteryChargingStatus.CHARGED]: ChargingStatus.CHARGED,
});

const NA_SENS_FROM_WIRE: Readonly<Record<number, AutoAmbientSensitivityValue>> = Object.freeze({
  [NoiseAdaptiveSensitivity.STANDARD]: AutoAmbientSensitivity.STANDARD,
  [NoiseAdaptiveSensitivity.HIGH]: AutoAmbientSensitivity.HIGH,
  [NoiseAdaptiveSensitivity.LOW]: AutoAmbientSensitivity.LOW,
});

const NA_SENS_TO_WIRE: Readonly<Record<AutoAmbientSensitivityValue, number>> = Object.freeze({
  [AutoAmbientSensitivity.STANDARD]: NoiseAdaptiveSensitivity.STANDARD,
  [AutoAmbientSensitivity.HIGH]: NoiseAdaptiveSensitivity.HIGH,
  [AutoAmbientSensitivity.LOW]: NoiseAdaptiveSensitivity.LOW,
});

const CONN_QUALITY_FROM_WIRE: Readonly<Record<number, ConnectionQualityModeValue>> = Object.freeze({
  [PriorMode.SOUND_QUALITY_PRIOR]: ConnectionQualityMode.SOUND_QUALITY,
  [PriorMode.CONNECTION_QUALITY_PRIOR]: ConnectionQualityMode.STABLE_CONNECTION,
  [PriorMode.LOW_LATENCY_PRIOR_BETA]: ConnectionQualityMode.LOW_LATENCY,
});

const CONN_QUALITY_TO_WIRE: Readonly<Record<ConnectionQualityModeValue, number>> = Object.freeze({
  [ConnectionQualityMode.SOUND_QUALITY]: PriorMode.SOUND_QUALITY_PRIOR,
  [ConnectionQualityMode.STABLE_CONNECTION]: PriorMode.CONNECTION_QUALITY_PRIOR,
  [ConnectionQualityMode.LOW_LATENCY]: PriorMode.LOW_LATENCY_PRIOR_BETA,
});

const STC_SENS_FROM_WIRE: Readonly<Record<number, SpeakToChatSensitivityValue>> = Object.freeze({
  [DetectSensitivity.AUTO]: SpeakToChatSensitivity.AUTO,
  [DetectSensitivity.HIGH]: SpeakToChatSensitivity.HIGH,
  [DetectSensitivity.LOW]: SpeakToChatSensitivity.LOW,
});

const STC_SENS_TO_WIRE: Readonly<Record<SpeakToChatSensitivityValue, number>> = Object.freeze({
  [SpeakToChatSensitivity.AUTO]: DetectSensitivity.AUTO,
  [SpeakToChatSensitivity.HIGH]: DetectSensitivity.HIGH,
  [SpeakToChatSensitivity.LOW]: DetectSensitivity.LOW,
});

const STC_TIME_FROM_WIRE: Readonly<Record<number, SpeakToChatTimeoutValue>> = Object.freeze({
  [ModeOutTime.FAST]: SpeakToChatTimeout.SHORT,
  [ModeOutTime.MID]: SpeakToChatTimeout.STANDARD,
  [ModeOutTime.SLOW]: SpeakToChatTimeout.LONG,
  [ModeOutTime.NONE]: SpeakToChatTimeout.OFF,
});

const STC_TIME_TO_WIRE: Readonly<Record<SpeakToChatTimeoutValue, number>> = Object.freeze({
  [SpeakToChatTimeout.SHORT]: ModeOutTime.FAST,
  [SpeakToChatTimeout.STANDARD]: ModeOutTime.MID,
  [SpeakToChatTimeout.LONG]: ModeOutTime.SLOW,
  [SpeakToChatTimeout.OFF]: ModeOutTime.NONE,
});

const APO_FROM_WIRE: Readonly<Record<number, AutoPowerOffModeValue>> = Object.freeze({
  [AutoPowerOffElement.WHEN_REMOVED]: AutoPowerOffMode.WHEN_REMOVED,
  [AutoPowerOffElement.MIN_5]: AutoPowerOffMode.MIN_5,
  [AutoPowerOffElement.MIN_15]: AutoPowerOffMode.MIN_15,
  [AutoPowerOffElement.MIN_30]: AutoPowerOffMode.MIN_30,
  [AutoPowerOffElement.MIN_60]: AutoPowerOffMode.MIN_60,
  [AutoPowerOffElement.MIN_180]: AutoPowerOffMode.MIN_180,
  [AutoPowerOffElement.DISABLE]: AutoPowerOffMode.DISABLE,
});

const APO_TO_WIRE: Readonly<Record<AutoPowerOffModeValue, number>> = Object.freeze({
  [AutoPowerOffMode.WHEN_REMOVED]: AutoPowerOffElement.WHEN_REMOVED,
  [AutoPowerOffMode.MIN_5]: AutoPowerOffElement.MIN_5,
  [AutoPowerOffMode.MIN_15]: AutoPowerOffElement.MIN_15,
  [AutoPowerOffMode.MIN_30]: AutoPowerOffElement.MIN_30,
  [AutoPowerOffMode.MIN_60]: AutoPowerOffElement.MIN_60,
  [AutoPowerOffMode.MIN_180]: AutoPowerOffElement.MIN_180,
  [AutoPowerOffMode.DISABLE]: AutoPowerOffElement.DISABLE,
});

function mapCharging(raw: number): ChargingStatusValue {
  return CHARGING_FROM_WIRE[raw] || ChargingStatus.UNKNOWN;
}

export interface SonyTandemV2DriverOptions {
  sessionOptions?: TandemSessionOptions;
  waitTimeoutMs?: number;
  probeTimeoutMs?: number;
}

interface InternalProtoState {
  rfcommUuid: string | null;
  detectedNcAsmType: number | null;
  manualNcAsmOverride: number | null;
  ncValue: number;
  supportedT1: Set<number>;
  supportedT2: Set<number>;
  hasT1SupportList: boolean;
  hasT2SupportList: boolean;
  eqInquiredType: number;
  dseeInquiredType: number;
  connInquiredType: number;
  periInquiredType: number;
  assignInquiredType: number;
  assignPendingPresets: number[] | null;
  assignRejectedPresets: number[] | null;
  voiceAssistant: number | null;
  stcInquiredType: number;
  stcVoiceFocus: boolean;
  apoInquiredType: number;
  apoLastActiveElement: number;
  vgOnOffInquiredType: number;
  vgVolumeInquiredType: number;
  vgHasVolume: boolean;
  isDraggingAnc: boolean;
  isDraggingEq: boolean;
}

type CommandHandler = (params: Record<string, unknown>) => Promise<void>;

/* ── SonyTandemV2Driver ───────────────────────────────────────────────────── */

export class SonyTandemV2Driver extends BaseDeviceAdapter {
  readonly id = 'sony-tandem-v2';
  readonly name = 'Sony Tandem V2';
  readonly protocol: ProtocolInfo = Object.freeze({
    id: 'sony-tandem-v2',
    name: 'Sony Tandem V2',
    vendor: 'Sony',
    version: 'v2',
    transportType: 'serial',
  });
  private readonly _sessionOptions: TandemSessionOptions;
  private readonly _waitTimeoutMs: number;
  private readonly _probeTimeoutMs: number;

  session: TandemSession | null = null;

  private _proto: InternalProtoState;
  private readonly _commandHandlers: Record<string, CommandHandler>;

  constructor(options: SonyTandemV2DriverOptions = {}) {
    super();
    this._sessionOptions = options.sessionOptions ?? {};
    this._waitTimeoutMs = options.waitTimeoutMs ?? 900;
    this._probeTimeoutMs = options.probeTimeoutMs ?? 800;

    this._proto = this._createInternalState();
    this._commandHandlers = this._createCommandHandlers();
  }

  getFeatures(): FeatureCard[] {
    if (!this.context) return [];
    return buildSonyFeatureCards(this.context.getState(), this.context.getCapabilities(), {
      dseeLabel: 'DSEE Extreme',
    });
  }

  private _createInternalState(): InternalProtoState {
    return {
      rfcommUuid: null,
      detectedNcAsmType: null,
      manualNcAsmOverride: null,
      ncValue: 0x02,
      supportedT1: new Set(),
      supportedT2: new Set(),
      hasT1SupportList: false,
      hasT2SupportList: false,
      eqInquiredType: EqEbbInquiredType.PRESET_EQ,
      dseeInquiredType: AudioInquiredType.UPSCALING,
      connInquiredType: AudioInquiredType.CONNECTION_MODE,
      periInquiredType: PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD,
      assignInquiredType: SystemInquiredType.ASSIGNABLE_SETTINGS,
      assignPendingPresets: null,
      assignRejectedPresets: null,
      voiceAssistant: null,
      stcInquiredType: SystemInquiredType.SMART_TALKING_MODE_TYPE2,
      stcVoiceFocus: false,
      apoInquiredType: PowerInquiredType.AUTO_POWER_OFF_WEARING_DETECTION,
      apoLastActiveElement: AutoPowerOffElement.WHEN_REMOVED,
      vgOnOffInquiredType: VoiceGuidanceInquiredType.ONLY_ON_OFF,
      vgVolumeInquiredType: VoiceGuidanceInquiredType.VOLUME,
      vgHasVolume: false,
      isDraggingAnc: false,
      isDraggingEq: false,
    };
  }

  protected override onAttach(transport: Transport, _context: DriverContext): void {
    this._proto = this._createInternalState();

    const meta = transport.getMetadata ? transport.getMetadata() : { transportType: 'serial' };
    this._proto.rfcommUuid = meta.bluetoothServiceClassId ?? null;

    this.session = new TandemSession(transport, {
      ...this._sessionOptions,
      describeFrame,
      onFrame: (frame) => this._handleIncomingFrame(frame),
      onLog: (dir, summary, raw) => this.context?.log(dir, summary, raw),
      onSeqChange: () => this._publishDebugState(),
    });

    this._publishDebugState();
    this._publishProtocolBadge();
  }

  protected override onDetach(): void {
    if (this.session) {
      this.session.detach('Disconnected');
      this.session = null;
    }
  }

  getActiveNcAsmType(): number {
    return (
      this._proto.manualNcAsmOverride ??
      this._proto.detectedNcAsmType ??
      NcAsmInquiredType.DUAL_SEAMLESS
    );
  }

  private _supportsT1(...types: number[]): boolean {
    if (!this._proto.hasT1SupportList) return true;
    return types.some((t) => this._proto.supportedT1.has(t));
  }

  private _supportsT2(...types: number[]): boolean {
    if (!this._proto.hasT2SupportList) return true;
    return types.some((t) => this._proto.supportedT2.has(t));
  }

  private _publishCapabilities(): void {
    if (!this.context) return;
    const eqSupported = this._supportsT1(
      FunctionTypeTable1.PRESET_EQ,
      FunctionTypeTable1.PRESET_EQ_NON_CUSTOMIZABLE,
      FunctionTypeTable1.PRESET_EQ_AND_ULT_MODE,
      FunctionTypeTable1.PRESET_EQ_AND_ERRORCODE
    );
    const dseeSupported = this._supportsT1(
      FunctionTypeTable1.UPSCALING_AUTO_OFF,
      FunctionTypeTable1.UPSCALING_AUTO_OFF_WITH_DISABLE_REASON
    );
    const connModeSupported = this._supportsT1(
      FunctionTypeTable1.CONNECTION_MODE,
      FunctionTypeTable1.CONNECTION_MODE_WITH_LDAC_STATUS
    );
    const periSupported = this._supportsT2(
      FunctionTypeTable2.PAIRING_DEVICE_MANAGEMENT_CLASSIC_BT,
      FunctionTypeTable2.PAIRING_DEVICE_MANAGEMENT_WITH_COD_CLASSIC_BT,
      FunctionTypeTable2.PAIRING_DEVICE_MANAGEMENT_WITH_COD_CLASSIC_LE
    );
    const assignSupported = this._supportsT1(
      FunctionTypeTable1.ASSIGNABLE_SETTING,
      FunctionTypeTable1.ASSIGNABLE_SETTING_WITH_LIMITATION
    );
    const eartipSupported = this._supportsT1(
      FunctionTypeTable1.WEARING_STATUS_DETECTOR,
      FunctionTypeTable1.EARPIECE_SELECTION
    );
    const stcSupported = this._supportsT1(
      FunctionTypeTable1.SMART_TALKING_MODE_TYPE1,
      FunctionTypeTable1.SMART_TALKING_MODE_TYPE2
    );
    const wearSupported = this._supportsT1(FunctionTypeTable1.PLAYBACK_CONTROL_BY_WEARING);
    const apoSupported = this._supportsT1(
      FunctionTypeTable1.AUTO_POWER_OFF,
      FunctionTypeTable1.AUTO_POWER_OFF_WITH_WEARING_DETECTION
    );
    const vgSupported = this._supportsT2(
      FunctionTypeTable2.VOICE_GUIDANCE_ONLY_ON_OFF,
      FunctionTypeTable2.VOICE_GUIDANCE_LANG,
      FunctionTypeTable2.VOICE_GUIDANCE_MTK_NO_LANG,
      FunctionTypeTable2.VOICE_GUIDANCE_MTK_LANG,
      FunctionTypeTable2.VOICE_GUIDANCE_MTK_LANG_VOL,
      FunctionTypeTable2.VOICE_GUIDANCE_VOL_5_STEPS
    );

    this.context.updateCapabilities({
      resolved: this._proto.hasT1SupportList || this._proto.hasT2SupportList,
      anc: true,
      ambientSound: true,
      autoAmbient: this.getActiveNcAsmType() === NcAsmInquiredType.DUAL_SEAMLESS_NA,
      equalizer: eqSupported,
      dsee: dseeSupported,
      connectionQuality: connModeSupported,
      multipoint: periSupported,
      sourceSwitch: this._supportsT2(FunctionTypeTable2.SOURCE_SWITCH_CONTROL),
      touchControls: assignSupported,
      eartipFitTest: eartipSupported,
      speakToChat: stcSupported,
      wearDetection: wearSupported,
      autoPowerOff: apoSupported,
      voiceGuidance: vgSupported,
      voiceGuidanceVolume: this._proto.vgHasVolume,
      powerOff: this._supportsT1(FunctionTypeTable1.POWER_OFF),
    });
  }

  private _publishProtocolBadge(): void {
    if (!this.context) return;
    const badgeType = this._proto.manualNcAsmOverride ?? this._proto.detectedNcAsmType;
    const badge = badgeType != null ? `V2 · ${hexByte(badgeType)}` : 'V2 · Probing…';
    this.context.updateState((s) => {
      s.info.protocolBadge = badge;
    });
  }

  private _publishDebugState(): void {
    if (!this.context) return;
    const activeType = this._proto.manualNcAsmOverride ?? this._proto.detectedNcAsmType;
    const overrideValue =
      this._proto.manualNcAsmOverride == null
        ? 'auto'
        : `0x${this._proto.manualNcAsmOverride.toString(16)}`;

    this.context.updateDebug({
      options: [
        {
          key: 'ncAsmInquiredType',
          label: 'NcAsmInquiredType',
          type: 'select',
          value: overrideValue,
          choices: [
            { value: 'auto', label: 'Auto-detect' },
            { value: '0x17', label: '0x17 · Dual NC + ASM (7B)' },
            { value: '0x19', label: '0x19 · Dual NC + ASM + Auto (9B)' },
            { value: '0x16', label: '0x16 · Dual/Single + ASM (8B)' },
          ],
        },
      ],
      stats: [
        { label: 'Active Type', value: activeType != null ? hexByte(activeType) : '—' },
        {
          label: 'TX / RX Seq',
          value: `${this.session?.txSeq ?? 0} / ${this.session?.rxSeq ?? '—'}`,
        },
        { label: 'RFCOMM UUID', value: this._proto.rfcommUuid || '—' },
      ],
    });
  }

  async setDebugOption(key: string, value: string): Promise<void> {
    if (key !== 'ncAsmInquiredType') return;
    this._proto.manualNcAsmOverride = value === 'auto' ? null : Number(value);
    this.context?.log(
      'SYS',
      this._proto.manualNcAsmOverride == null
        ? 'NcAsmInquiredType set to Auto-detect'
        : `NcAsmInquiredType overridden to ${hexByte(this._proto.manualNcAsmOverride)}`
    );
    this._publishProtocolBadge();
    this._publishCapabilities();
    this._publishDebugState();
    if (this.session?.isConnected) {
      await this._queryNcAsmState();
    }
  }

  /* ── Handshake & Queries ────────────────────────────────────────────────── */

  private async _safeSend(payload: Uint8Array, dataType: number = DataType.DATA_MDR): Promise<void> {
    if (!this.session?.isConnected) return;
    try {
      await this.session.sendMdrCommand(payload, { dataType });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.context?.log('ERR', `Command failed: ${msg}`);
    }
  }

  async initialize(): Promise<void> {
    if (!this.session?.isConnected) return;

    this.context?.log(
      'SYS',
      'Starting V2 handshake (Device Info → Support Functions T1/T2 → Feature Queries)'
    );

    await this._safeSend(buildGetProtocolInfoPayload());
    await this._safeSend(buildGetDeviceInfoPayload(DeviceInfoType.MODEL_NAME));
    await this._safeSend(buildGetDeviceInfoPayload(DeviceInfoType.FW_VERSION));
    await this._safeSend(buildGetDeviceInfoPayload(DeviceInfoType.SERIES_AND_COLOR_INFO));

    const waitT1 = this.session.waitForFrame(
      (f) =>
        f.dataType === DataType.DATA_MDR &&
        f.payload?.[0] === Command.CONNECT_RET_SUPPORT_FUNCTION,
      this._waitTimeoutMs
    );
    await this._safeSend(buildGetSupportFunctionPayload(), DataType.DATA_MDR);
    await waitT1;

    const waitT2 = this.session.waitForFrame(
      (f) =>
        f.dataType === DataType.DATA_MDR_NO2 &&
        f.payload?.[0] === CommandTable2.CONNECT_RET_SUPPORT_FUNCTION,
      this._waitTimeoutMs
    );
    await this._safeSend(buildGetSupportFunctionPayload(), DataType.DATA_MDR_NO2);
    await waitT2;

    await this.refresh();
  }

  async rerunHandshake(): Promise<void> {
    if (!this._proto.manualNcAsmOverride) {
      this._proto.detectedNcAsmType = null;
      this._publishProtocolBadge();
      this._publishDebugState();
    }
    await this.initialize();
  }

  async refresh(): Promise<void> {
    if (!this.session?.isConnected) return;

    // 1. Battery & Codec
    if (this._supportsT1(FunctionTypeTable1.LR_BATTERY_LEVEL_WITH_THRESHOLD)) {
      await this._safeSend(buildGetPowerStatusPayload(PowerInquiredType.LR_BATTERY_WITH_THRESHOLD));
    } else if (this._supportsT1(FunctionTypeTable1.LEFT_RIGHT_BATTERY_LEVEL_INDICATOR)) {
      await this._safeSend(buildGetPowerStatusPayload(PowerInquiredType.LEFT_RIGHT_BATTERY));
    } else if (this._supportsT1(FunctionTypeTable1.BATTERY_LEVEL_WITH_THRESHOLD)) {
      await this._safeSend(buildGetPowerStatusPayload(PowerInquiredType.BATTERY_WITH_THRESHOLD));
    } else if (this._supportsT1(FunctionTypeTable1.BATTERY_LEVEL_INDICATOR)) {
      await this._safeSend(buildGetPowerStatusPayload(PowerInquiredType.BATTERY));
    }

    if (this._supportsT1(FunctionTypeTable1.CRADLE_BATTERY_LEVEL_WITH_THRESHOLD)) {
      await this._safeSend(
        buildGetPowerStatusPayload(PowerInquiredType.CRADLE_BATTERY_WITH_THRESHOLD)
      );
    } else if (this._supportsT1(FunctionTypeTable1.CRADLE_BATTERY_LEVEL_INDICATOR)) {
      await this._safeSend(buildGetPowerStatusPayload(PowerInquiredType.CRADLE_BATTERY));
    }

    if (this._supportsT1(FunctionTypeTable1.CODEC_INDICATOR)) {
      await this._safeSend(buildGetCommonStatusPayload(CommonInquiredType.AUDIO_CODEC));
    }

    // 2. NCASM
    if (this._proto.manualNcAsmOverride != null) {
      await this._queryNcAsmState(this._proto.manualNcAsmOverride);
    } else {
      let preferredNcAsm: number | null = null;
      if (this._proto.hasT1SupportList) {
        if (this._proto.supportedT1.has(FunctionTypeTable1.NCASM_DUAL_NA)) {
          preferredNcAsm = NcAsmInquiredType.DUAL_SEAMLESS_NA;
        } else if (this._proto.supportedT1.has(FunctionTypeTable1.NCASM_DUAL)) {
          preferredNcAsm = NcAsmInquiredType.DUAL_SEAMLESS;
        } else if (this._proto.supportedT1.has(FunctionTypeTable1.NCASM_DUAL_SINGLE)) {
          preferredNcAsm = NcAsmInquiredType.DUAL_SINGLE_SEAMLESS;
        }
      }

      const candidates = preferredNcAsm
        ? [preferredNcAsm, ...PROBE_ORDER.filter((t) => t !== preferredNcAsm)]
        : PROBE_ORDER;

      for (const candidate of candidates) {
        if (!this.session?.isConnected || this._proto.detectedNcAsmType != null) break;
        const waitNc = this.session.waitForFrame(
          (f) =>
            f.dataType === DataType.DATA_MDR &&
            f.payload?.[0] === Command.NCASM_RET_PARAM &&
            f.payload?.[1] === candidate,
          this._probeTimeoutMs
        );
        await this._safeSend(buildGetNcAsmParamPayload(candidate));
        const res = await waitNc;
        if (res) {
          this.context?.log('SYS', `Auto-detected NcAsmInquiredType ${hexByte(candidate)}`);
          break;
        }
      }
    }

    // 3. Equalizer
    if (
      this._supportsT1(
        FunctionTypeTable1.PRESET_EQ,
        FunctionTypeTable1.PRESET_EQ_NON_CUSTOMIZABLE,
        FunctionTypeTable1.PRESET_EQ_AND_ULT_MODE,
        FunctionTypeTable1.PRESET_EQ_AND_ERRORCODE
      )
    ) {
      const eqType = this._proto.supportedT1.has(FunctionTypeTable1.PRESET_EQ_AND_ERRORCODE)
        ? EqEbbInquiredType.PRESET_EQ_AND_ERRORCODE
        : this._proto.supportedT1.has(FunctionTypeTable1.PRESET_EQ_AND_ULT_MODE)
          ? EqEbbInquiredType.PRESET_EQ_AND_ULT_MODE
          : this._proto.supportedT1.has(FunctionTypeTable1.PRESET_EQ_NON_CUSTOMIZABLE) &&
              !this._proto.supportedT1.has(FunctionTypeTable1.PRESET_EQ)
            ? EqEbbInquiredType.PRESET_EQ_NONCUSTOMIZABLE
            : EqEbbInquiredType.PRESET_EQ;
      this._proto.eqInquiredType = eqType;
      await this._safeSend(buildGetEqCapabilityPayload(eqType));
      await this._safeSend(buildGetEqExtendedInfoPayload(eqType));
      await this._safeSend(buildGetEqParamPayload(eqType));
    }

    // 4. Audio Quality (DSEE & Connection Mode)
    if (
      this._supportsT1(
        FunctionTypeTable1.UPSCALING_AUTO_OFF,
        FunctionTypeTable1.UPSCALING_AUTO_OFF_WITH_DISABLE_REASON
      )
    ) {
      const dseeType = this._proto.supportedT1.has(
        FunctionTypeTable1.UPSCALING_AUTO_OFF_WITH_DISABLE_REASON
      )
        ? AudioInquiredType.UPSCALING_AUTO_OFF_WITH_DISABLE_REASON
        : AudioInquiredType.UPSCALING;
      this._proto.dseeInquiredType = dseeType;
      await this._safeSend(buildGetAudioParamPayload(dseeType));
    }

    if (
      this._supportsT1(
        FunctionTypeTable1.CONNECTION_MODE,
        FunctionTypeTable1.CONNECTION_MODE_WITH_LDAC_STATUS
      )
    ) {
      const connType = this._proto.supportedT1.has(
        FunctionTypeTable1.CONNECTION_MODE_WITH_LDAC_STATUS
      )
        ? AudioInquiredType.CONNECTION_MODE_WITH_LDAC_STATUS
        : AudioInquiredType.CONNECTION_MODE;
      this._proto.connInquiredType = connType;
      await this._safeSend(buildGetAudioParamPayload(connType));
    }

    // 5. Assignable Settings (Touch / Button)
    if (
      this._supportsT1(
        FunctionTypeTable1.ASSIGNABLE_SETTING,
        FunctionTypeTable1.ASSIGNABLE_SETTING_WITH_LIMITATION
      )
    ) {
      const assignType = this._proto.supportedT1.has(
        FunctionTypeTable1.ASSIGNABLE_SETTING_WITH_LIMITATION
      )
        ? SystemInquiredType.ASSIGNABLE_SETTINGS_WITH_LIMITATION
        : SystemInquiredType.ASSIGNABLE_SETTINGS;
      this._proto.assignInquiredType = assignType;
      await this._safeSend(buildGetSystemCapabilityPayload(assignType));
      await this._safeSend(buildGetSystemStatusPayload(assignType));
      await this._safeSend(buildGetSystemParamPayload(assignType));
    }

    if (this._supportsT1(FunctionTypeTable1.VOICE_ASSISTANT_SETTINGS)) {
      await this._safeSend(buildGetSystemParamPayload(SystemInquiredType.VOICE_ASSISTANT_SETTINGS));
    }

    // 6. Speak-to-Chat
    if (
      this._supportsT1(
        FunctionTypeTable1.SMART_TALKING_MODE_TYPE2,
        FunctionTypeTable1.SMART_TALKING_MODE_TYPE1
      )
    ) {
      const stcType = this._proto.supportedT1.has(FunctionTypeTable1.SMART_TALKING_MODE_TYPE2)
        ? SystemInquiredType.SMART_TALKING_MODE_TYPE2
        : SystemInquiredType.SMART_TALKING_MODE_TYPE1;
      this._proto.stcInquiredType = stcType;
      await this._safeSend(buildGetSystemParamPayload(stcType));
      await this._safeSend(buildGetSystemExtParamPayload(stcType));
    }

    // 7. Wear Detection & Auto Power Off
    if (this._supportsT1(FunctionTypeTable1.PLAYBACK_CONTROL_BY_WEARING)) {
      await this._safeSend(
        buildGetSystemParamPayload(SystemInquiredType.PLAYBACK_CONTROL_BY_WEARING)
      );
    }

    if (
      this._supportsT1(
        FunctionTypeTable1.AUTO_POWER_OFF_WITH_WEARING_DETECTION,
        FunctionTypeTable1.AUTO_POWER_OFF
      )
    ) {
      const apoType = this._proto.supportedT1.has(
        FunctionTypeTable1.AUTO_POWER_OFF_WITH_WEARING_DETECTION
      )
        ? PowerInquiredType.AUTO_POWER_OFF_WEARING_DETECTION
        : PowerInquiredType.AUTO_POWER_OFF;
      this._proto.apoInquiredType = apoType;
      await this._safeSend(buildGetPowerParamPayload(apoType));
    }

    // 8. Table 2: Multipoint / Peripheral
    if (
      this._supportsT2(
        FunctionTypeTable2.PAIRING_DEVICE_MANAGEMENT_WITH_COD_CLASSIC_BT,
        FunctionTypeTable2.PAIRING_DEVICE_MANAGEMENT_WITH_COD_CLASSIC_LE,
        FunctionTypeTable2.PAIRING_DEVICE_MANAGEMENT_CLASSIC_BT
      )
    ) {
      const periType =
        this._proto.supportedT2.has(
          FunctionTypeTable2.PAIRING_DEVICE_MANAGEMENT_WITH_COD_CLASSIC_BT
        ) ||
        this._proto.supportedT2.has(
          FunctionTypeTable2.PAIRING_DEVICE_MANAGEMENT_WITH_COD_CLASSIC_LE
        )
          ? PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD
          : PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_CLASSIC_BT;
      this._proto.periInquiredType = periType;
      await this._safeSend(buildGetPeripheralStatusPayload(periType), DataType.DATA_MDR_NO2);
      await this._safeSend(buildGetPeripheralParamPayload(periType), DataType.DATA_MDR_NO2);
    }

    // 9. Table 2: Voice Guidance
    if (
      this._supportsT2(
        FunctionTypeTable2.VOICE_GUIDANCE_ONLY_ON_OFF,
        FunctionTypeTable2.VOICE_GUIDANCE_LANG,
        FunctionTypeTable2.VOICE_GUIDANCE_MTK_NO_LANG,
        FunctionTypeTable2.VOICE_GUIDANCE_MTK_LANG,
        FunctionTypeTable2.VOICE_GUIDANCE_MTK_LANG_VOL
      )
    ) {
      let vgType: number = VoiceGuidanceInquiredType.ONLY_ON_OFF;
      if (this._proto.supportedT2.has(FunctionTypeTable2.VOICE_GUIDANCE_LANG)) {
        vgType = VoiceGuidanceInquiredType.SUPPORT_LANG;
      } else if (
        this._proto.supportedT2.has(FunctionTypeTable2.VOICE_GUIDANCE_MTK_LANG) ||
        this._proto.supportedT2.has(FunctionTypeTable2.VOICE_GUIDANCE_MTK_LANG_VOL)
      ) {
        vgType = VoiceGuidanceInquiredType.MTK_LANG;
      } else if (this._proto.supportedT2.has(FunctionTypeTable2.VOICE_GUIDANCE_MTK_NO_LANG)) {
        vgType = VoiceGuidanceInquiredType.MTK_NO_LANG;
      }
      this._proto.vgOnOffInquiredType = vgType;
      await this._safeSend(buildGetVoiceGuidanceParamPayload(vgType), DataType.DATA_MDR_NO2);
    }

    if (
      this._supportsT2(
        FunctionTypeTable2.VOICE_GUIDANCE_VOL_5_STEPS,
        FunctionTypeTable2.VOICE_GUIDANCE_MTK_LANG_VOL
      )
    ) {
      const volType = this._proto.supportedT2.has(FunctionTypeTable2.VOICE_GUIDANCE_VOL_5_STEPS)
        ? VoiceGuidanceInquiredType.VOLUME_5_STEPS
        : VoiceGuidanceInquiredType.VOLUME;
      this._proto.vgVolumeInquiredType = volType;
      this._proto.vgHasVolume = true;
      await this._safeSend(buildGetVoiceGuidanceParamPayload(volType), DataType.DATA_MDR_NO2);
    }

    this._publishCapabilities();
  }

  private async _queryNcAsmState(type: number = this.getActiveNcAsmType()): Promise<void> {
    if (!this.session?.isConnected) return;
    try {
      await this.session.sendMdrCommand(buildGetNcAsmParamPayload(type));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.context?.log('ERR', `NCASM_GET_PARAM (${hexByte(type)}) failed: ${msg}`);
    }
  }

  /* ── Outgoing Semantic Command Execution ────────────────────────────────── */

  async execute(command: string, params: Record<string, unknown> = {}): Promise<void> {
    const handler = this._commandHandlers[command];
    if (!handler) {
      this.context?.log('SYS', `Command "${command}" is not supported by ${this.name}`);
      return;
    }
    return handler(params);
  }

  private _createCommandHandlers(): Record<string, CommandHandler> {
    return {
      [DeviceCommands.SET_ANC]: async (params) => {
        if (!this.context || !this.session) return;
        const cur = this.context.getState().anc;
        const underChanging = Boolean(params.underChanging);
        this._proto.isDraggingAnc = underChanging;

        const nextMode = (params.mode as AncMode | undefined) ?? cur.mode ?? 'nc';
        const nextLevel = (params.asmLevel as number | undefined) ?? cur.asmLevel;
        const nextVoice = (params.voiceMode as boolean | undefined) ?? cur.voiceMode;
        const nextAuto = (params.autoAmbient as boolean | undefined) ?? cur.autoAmbient;
        const nextSens =
          (params.autoAmbientSensitivity as AutoAmbientSensitivityValue | undefined) ??
          cur.autoAmbientSensitivity;

        this.context.updateState((s) => {
          s.anc.mode = nextMode;
          s.anc.asmLevel = nextLevel;
          s.anc.voiceMode = nextVoice;
          s.anc.autoAmbient = nextAuto;
          s.anc.autoAmbientSensitivity = nextSens;
        });

        const payload = buildSetNcAsmParamPayload({
          inquiredType: this.getActiveNcAsmType(),
          mode: nextMode,
          asmLevel: nextLevel,
          voiceMode: nextVoice,
          underChanging,
          noiseAdaptive: nextAuto,
          noiseAdaptiveSensitivity:
            NA_SENS_TO_WIRE[nextSens] ?? NoiseAdaptiveSensitivity.STANDARD,
          ncValue: this._proto.ncValue,
        });

        await this.session.sendMdrCommand(payload, {
          coalesceKey: underChanging ? 'asm-drag' : 'ncasm-set',
        });
      },

      [DeviceCommands.SET_EQ_PRESET]: async (params) => {
        if (!this.context || !this.session) return;
        const presetId = Number(params.presetId);
        this.context.updateState((s) => {
          s.eq.presetId = presetId;
        });
        const payload = buildSetEqParamPayload({
          inquiredType: this._proto.eqInquiredType,
          presetId,
          bandSteps: [],
        });
        await this.session.sendMdrCommand(payload, { coalesceKey: 'eq-preset' });
        await this._safeSend(buildGetEqParamPayload(this._proto.eqInquiredType));
      },

      [DeviceCommands.SET_EQ_BANDS]: async (params) => {
        if (!this.context || !this.session) return;
        const bandSteps = params.bandSteps as number[];
        const isFinal = params.isFinal === undefined ? true : Boolean(params.isFinal);
        this._proto.isDraggingEq = !isFinal;
        const curEq = this.context.getState().eq;
        const nextPresetId =
          curEq.presetId === EqPresetId.OFF ? EqPresetId.CUSTOM : curEq.presetId;

        this.context.updateState((s) => {
          s.eq.presetId = nextPresetId;
          s.eq.bandSteps = bandSteps.slice();
        });

        const payload = buildSetEqParamPayload({
          inquiredType: this._proto.eqInquiredType,
          presetId: nextPresetId,
          bandSteps,
        });
        await this.session.sendMdrCommand(payload, {
          coalesceKey: isFinal ? 'eq-set' : 'eq-drag',
        });
      },

      [DeviceCommands.SET_DSEE]: async (params) => {
        if (!this.context || !this.session) return;
        const enabled = Boolean(params.enabled);
        this.context.updateState((s) => {
          s.audio.dseeEnabled = enabled;
        });
        await this.session.sendMdrCommand(
          buildSetUpscalingPayload(enabled, this._proto.dseeInquiredType)
        );
      },

      [DeviceCommands.SET_CONNECTION_QUALITY]: async (params) => {
        if (!this.context || !this.session) return;
        const mode = params.mode as ConnectionQualityModeValue;
        this.context.updateState((s) => {
          s.audio.connectionQuality = mode;
        });
        const wireMode = CONN_QUALITY_TO_WIRE[mode] ?? PriorMode.SOUND_QUALITY_PRIOR;
        await this.session.sendMdrCommand(
          buildSetConnectionModePayload(wireMode, this._proto.connInquiredType)
        );
      },

      [DeviceCommands.SET_MULTIPOINT]: async (params) => {
        if (!this.context || !this.session) return;
        const enabled = Boolean(params.enabled);
        const pairingMode = this.context.getState().peripheral.pairingMode;
        this.context.updateState((s) => {
          s.peripheral.multipointEnabled = enabled;
        });
        await this.session.sendTable2Command(
          buildSetPeripheralStatusPayload({
            inquiredType: this._proto.periInquiredType,
            bluetoothMode: pairingMode
              ? PeripheralBluetoothMode.INQUIRY_SCAN_MODE
              : PeripheralBluetoothMode.NORMAL_MODE,
            enabled,
          })
        );
      },

      [DeviceCommands.SET_PAIRING_MODE]: async (params) => {
        if (!this.context || !this.session) return;
        const enabled = Boolean(params.enabled);
        const multipointEnabled = this.context.getState().peripheral.multipointEnabled;
        this.context.updateState((s) => {
          s.peripheral.pairingMode = enabled;
        });
        await this.session.sendTable2Command(
          buildSetPeripheralStatusPayload({
            inquiredType: this._proto.periInquiredType,
            bluetoothMode: enabled
              ? PeripheralBluetoothMode.INQUIRY_SCAN_MODE
              : PeripheralBluetoothMode.NORMAL_MODE,
            enabled: multipointEnabled,
          })
        );
      },

      [DeviceCommands.REFRESH_PERIPHERALS]: async () => {
        await this._safeSend(
          buildGetPeripheralStatusPayload(this._proto.periInquiredType),
          DataType.DATA_MDR_NO2
        );
        await this._safeSend(
          buildGetPeripheralParamPayload(this._proto.periInquiredType),
          DataType.DATA_MDR_NO2
        );
      },

      [DeviceCommands.PERIPHERAL_CONNECT]: async (params) => {
        if (!this.session) return;
        await this.session.sendTable2Command(
          buildPeripheralActionPayload({
            inquiredType: this._proto.periInquiredType,
            action: ConnectivityActionType.CONNECT,
            mac: String(params.mac),
          })
        );
      },

      [DeviceCommands.PERIPHERAL_DISCONNECT]: async (params) => {
        if (!this.session) return;
        await this.session.sendTable2Command(
          buildPeripheralActionPayload({
            inquiredType: this._proto.periInquiredType,
            action: ConnectivityActionType.DISCONNECT,
            mac: String(params.mac),
          })
        );
      },

      [DeviceCommands.PERIPHERAL_UNPAIR]: async (params) => {
        if (!this.session) return;
        await this.session.sendTable2Command(
          buildPeripheralActionPayload({
            inquiredType: this._proto.periInquiredType,
            action: ConnectivityActionType.UNPAIR,
            mac: String(params.mac),
          })
        );
      },

      [DeviceCommands.SWITCH_AUDIO_SOURCE]: async (params) => {
        if (!this.session) return;
        await this.session.sendTable2Command(buildSourceSwitchPayload(String(params.mac)));
      },

      [DeviceCommands.SET_TOUCH_CONTROLS]: async (params) => {
        if (!this.context || !this.session) return;
        const presets = params.presets as number[];
        this._proto.assignPendingPresets = presets.slice();
        this._proto.assignRejectedPresets = null;
        this.context.updateState((s) => {
          s.assignable.presets = presets.slice();
          s.assignable.notice = '';
          s.assignable.canDisableVoiceAssistantToApply = false;
        });
        await this.session.sendMdrCommand(
          buildSetAssignableParamPayload(presets, this._proto.assignInquiredType)
        );
      },

      [DeviceCommands.DISABLE_VA_AND_APPLY_TOUCH]: async () => {
        if (!this.context || !this.session || !this._proto.assignRejectedPresets) return;
        const targetPresets = this._proto.assignRejectedPresets.slice();
        this._proto.assignRejectedPresets = null;
        this.context.updateState((s) => {
          s.assignable.notice = 'Disabling Voice Assistant and applying touch assignment…';
          s.assignable.canDisableVoiceAssistantToApply = false;
        });

        try {
          const waitVaOff = this.session.waitForFrame(
            (f) =>
              f.dataType === DataType.DATA_MDR &&
              f.payload?.[0] === Command.SYSTEM_NTFY_PARAM &&
              f.payload?.[1] === SystemInquiredType.VOICE_ASSISTANT_SETTINGS,
            700
          );
          await this.session.sendMdrCommand(
            buildSetVoiceAssistantPayload(VoiceAssistant.NO_FUNCTION)
          );
          await waitVaOff;
          this._proto.voiceAssistant = VoiceAssistant.NO_FUNCTION;
          this._proto.assignPendingPresets = targetPresets.slice();
          this.context.updateState((s) => {
            s.assignable.presets = targetPresets.slice();
          });
          await this.session.sendMdrCommand(
            buildSetAssignableParamPayload(targetPresets, this._proto.assignInquiredType)
          );
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          this.context.updateState((s) => {
            s.assignable.notice = `Failed to disable Voice Assistant: ${msg}`;
          });
        }
      },

      [DeviceCommands.START_EARTIP_FIT_TEST]: async () => {
        if (!this.context || !this.session) return;
        this.context.updateState((s) => {
          s.eartip.running = true;
          s.eartip.left = null;
          s.eartip.right = null;
          s.eartip.statusText = 'Entering fit test mode and starting acoustic measurement…';
        });

        try {
          const waitModeIn = this.session.waitForFrame(
            (f) =>
              f.dataType === DataType.DATA_MDR &&
              f.payload?.[0] === Command.SYSTEM_NTFY_STATUS &&
              f.payload?.[1] === SystemInquiredType.WEARING_STATUS_DETECTOR,
            1200
          );
          await this.session.sendMdrCommand(buildSetEarpieceModePayload(true, 1));
          const modeFrame = await waitModeIn;
          if (modeFrame) {
            const modeStatus = parseEarpieceModeStatusPayload(modeFrame.payload);
            if (
              modeStatus &&
              (!modeStatus.modeIn || modeStatus.resultCode !== EarpieceModeResultCode.NO_ERROR)
            ) {
              this.context.updateState((s) => {
                s.eartip.running = false;
                s.eartip.statusText =
                  'Could not enter fit test mode. Ensure both earbuds are worn in your ears and no call is active.';
              });
              return;
            }
          }
          await this.session.sendMdrCommand(
            buildSetEarpieceOperationPayload({
              operation: EarpieceOperation.DETECTION_START,
              index: 0,
              series: EarpieceSeries.POLYURETHANE,
              size: EarpieceSize.NOT_DETERMINED,
            })
          );
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          this.context.updateState((s) => {
            s.eartip.running = false;
            s.eartip.statusText = `Failed to start fit test: ${msg}`;
          });
        }
      },

      [DeviceCommands.CANCEL_EARTIP_FIT_TEST]: async () => {
        if (!this.context || !this.session) return;
        this.context.updateState((s) => {
          s.eartip.running = false;
          s.eartip.statusText = 'Cancelling fit test…';
        });
        try {
          await this.session.sendMdrCommand(
            buildSetEarpieceOperationPayload({
              operation: EarpieceOperation.DETECTION_CANCEL,
              index: 0,
              series: EarpieceSeries.POLYURETHANE,
              size: EarpieceSize.NOT_DETERMINED,
            })
          );
          await this.session.sendMdrCommand(buildSetEarpieceModePayload(false, 1));
          this.context.updateState((s) => {
            s.eartip.statusText = 'Fit test cancelled.';
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          this.context.updateState((s) => {
            s.eartip.statusText = `Cancel error: ${msg}`;
          });
        }
      },

      [DeviceCommands.SET_SPEAK_TO_CHAT]: async (params) => {
        if (!this.context || !this.session) return;
        const enabled = Boolean(params.enabled);
        this.context.updateState((s) => {
          s.speakToChat.enabled = enabled;
        });
        await this.session.sendMdrCommand(
          buildSetSpeakToChatParamPayload({
            inquiredType: this._proto.stcInquiredType,
            enabled,
            preview: false,
          })
        );
      },

      [DeviceCommands.SET_SPEAK_TO_CHAT_EXT]: async (params) => {
        if (!this.context || !this.session) return;
        const cur = this.context.getState().speakToChat;
        const nextSens =
          (params.sensitivity as SpeakToChatSensitivityValue | undefined) ?? cur.sensitivity;
        const nextTime =
          (params.timeout as SpeakToChatTimeoutValue | undefined) ?? cur.timeout;

        this.context.updateState((s) => {
          s.speakToChat.sensitivity = nextSens;
          s.speakToChat.timeout = nextTime;
        });

        await this.session.sendMdrCommand(
          buildSetSpeakToChatExtParamPayload({
            inquiredType: this._proto.stcInquiredType,
            sensitivity: STC_SENS_TO_WIRE[nextSens] ?? DetectSensitivity.AUTO,
            modeOutTime: STC_TIME_TO_WIRE[nextTime] ?? ModeOutTime.MID,
            voiceFocus: this._proto.stcVoiceFocus,
          })
        );
      },

      [DeviceCommands.SET_WEAR_DETECTION]: async (params) => {
        if (!this.context || !this.session) return;
        const enabled = Boolean(params.enabled);
        this.context.updateState((s) => {
          s.wearDetection = enabled;
        });
        await this.session.sendMdrCommand(buildSetWearDetectionPayload(enabled));
      },

      [DeviceCommands.SET_AUTO_POWER_OFF]: async (params) => {
        if (!this.context || !this.session) return;
        const mode = params.mode as AutoPowerOffModeValue;
        const wireElement = APO_TO_WIRE[mode] ?? AutoPowerOffElement.WHEN_REMOVED;
        if (wireElement !== AutoPowerOffElement.DISABLE) {
          this._proto.apoLastActiveElement = wireElement;
        }
        this.context.updateState((s) => {
          s.autoPowerOff.mode = mode;
        });
        await this.session.sendMdrCommand(
          buildSetAutoPowerOffPayload({
            inquiredType: this._proto.apoInquiredType,
            activeElement: wireElement,
            lastActiveElement: this._proto.apoLastActiveElement,
          })
        );
      },

      [DeviceCommands.SET_VOICE_GUIDANCE]: async (params) => {
        if (!this.context || !this.session) return;
        const enabled = Boolean(params.enabled);
        this.context.updateState((s) => {
          s.voiceGuidance.enabled = enabled;
        });
        await this.session.sendTable2Command(
          buildSetVoiceGuidanceOnOffPayload(enabled, this._proto.vgOnOffInquiredType)
        );
      },

      [DeviceCommands.SET_VOICE_GUIDANCE_VOLUME]: async (params) => {
        if (!this.context || !this.session) return;
        const volume = Number(params.volume);
        this.context.updateState((s) => {
          s.voiceGuidance.volume = volume;
        });
        await this.session.sendTable2Command(
          buildSetVoiceGuidanceVolumePayload(volume, this._proto.vgVolumeInquiredType)
        );
      },

      [DeviceCommands.POWER_OFF]: async () => {
        if (!this.session) return;
        await this.session.sendMdrCommand(buildPowerOffPayload());
      },
    };
  }

  /* ── Incoming Frame Routing ─────────────────────────────────────────────── */

  private _handleIncomingFrame(frame: DecodedFrame): void {
    const payload = frame.payload;
    if (!payload || payload.length === 0) return;

    if (frame.dataType === DataType.DATA_MDR || frame.dataType === DataType.SHOT_MDR) {
      this._handleTable1Payload(payload);
    } else if (
      frame.dataType === DataType.DATA_MDR_NO2 ||
      frame.dataType === DataType.SHOT_MDR_NO2
    ) {
      this._handleTable2Payload(payload);
    }
  }

  private _handleTable1Payload(payload: Uint8Array): void {
    if (!this.context) return;
    const opcode = payload[0];

    // 1. Device Info
    if (opcode === Command.CONNECT_RET_DEVICE_INFO) {
      const info = parseDeviceInfoPayload(payload);
      if (!info) return;
      this.context.updateState((s) => {
        if (info.modelName) s.info.modelName = info.modelName;
        if (info.fwVersion) s.info.fwVersion = info.fwVersion;
        if (info.series) {
          s.info.series = info.series;
          s.info.color = info.color ?? null;
        }
      });
      return;
    }

    // 2. Support Functions (Table 1)
    if (opcode === Command.CONNECT_RET_SUPPORT_FUNCTION) {
      const sup = parseSupportFunctionPayload(payload);
      if (!sup) return;
      this._proto.supportedT1 = new Set(sup.functions.map((f) => f.type));
      this._proto.hasT1SupportList = true;
      this._publishCapabilities();
      return;
    }

    // 3. Audio Codec
    if (opcode === Command.COMMON_RET_STATUS || opcode === Command.COMMON_NTFY_STATUS) {
      const codec = parseCodecStatusPayload(payload);
      if (codec) {
        this.context.updateState((s) => {
          s.codec = { label: codec.label };
        });
      }
      return;
    }

    // 4. Battery
    if (opcode === Command.POWER_RET_STATUS || opcode === Command.POWER_NTFY_STATUS) {
      const batt = parsePowerStatusPayload(payload);
      if (!batt) return;
      this.context.updateState((s) => {
        if (batt.kind === 'lr') {
          s.battery.lr = {
            leftLevel: batt.leftLevel,
            leftCharging: mapCharging(batt.leftCharging),
            rightLevel: batt.rightLevel,
            rightCharging: mapCharging(batt.rightCharging),
          };
        } else if (batt.kind === 'cradle') {
          s.battery.cradle = {
            level: batt.level,
            charging: mapCharging(batt.charging),
          };
        } else if (batt.kind === 'single') {
          s.battery.single = {
            level: batt.level,
            charging: mapCharging(batt.charging),
          };
        }
      });
      return;
    }

    // 5. Auto Power Off
    if (opcode === Command.POWER_RET_PARAM || opcode === Command.POWER_NTFY_PARAM) {
      const apo = parseAutoPowerOffPayload(payload);
      if (apo) {
        this._proto.apoInquiredType = apo.inquiredType;
        this._proto.apoLastActiveElement = apo.lastActiveElement;
        this.context.updateState((s) => {
          s.autoPowerOff.mode = APO_FROM_WIRE[apo.activeElement] || AutoPowerOffMode.WHEN_REMOVED;
        });
      }
      return;
    }

    // 6. ANC / Ambient Sound
    if (opcode === Command.NCASM_RET_PARAM || opcode === Command.NCASM_NTFY_PARAM) {
      const parsed = parseNcAsmParamPayload(payload);
      if (!parsed) return;

      if (!this._proto.manualNcAsmOverride) {
        this._proto.detectedNcAsmType = parsed.inquiredType;
      }
      if (
        parsed.inquiredType === NcAsmInquiredType.DUAL_SINGLE_SEAMLESS &&
        parsed.ncValue != null &&
        parsed.ncValue !== 0x00
      ) {
        this._proto.ncValue = parsed.ncValue;
      }

      this.context.updateState((s) => {
        s.anc.mode = parsed.mode;
        if (parsed.asmLevel >= 1 && parsed.asmLevel <= 20) {
          if (!this._proto.isDraggingAnc) {
            s.anc.asmLevel = parsed.asmLevel;
          }
          if (parsed.mode === 'asm') {
            s.anc.voiceMode = parsed.voiceMode;
          }
        }
        if (parsed.mode === 'asm') {
          s.anc.voiceMode = parsed.voiceMode;
        }
        if (parsed.inquiredType === NcAsmInquiredType.DUAL_SEAMLESS_NA) {
          s.anc.autoAmbient = Boolean(parsed.noiseAdaptive);
          s.anc.autoAmbientSensitivity =
            (parsed.noiseAdaptiveSensitivity !== undefined
              ? NA_SENS_FROM_WIRE[parsed.noiseAdaptiveSensitivity]
              : undefined) || AutoAmbientSensitivity.STANDARD;
        }
      });

      this._publishProtocolBadge();
      this._publishCapabilities();
      this._publishDebugState();
      return;
    }

    // 7. Equalizer
    if (opcode === Command.EQEBB_RET_CAPABILITY) {
      const cap = parseEqCapabilityPayload(payload);
      if (cap) {
        this._proto.eqInquiredType = cap.inquiredType;
        this.context.updateState((s) => {
          s.eq.levelSteps = cap.levelSteps || 21;
          s.eq.presets = cap.presets.map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
          }));
        });
      }
      return;
    }

    if (opcode === Command.EQEBB_RET_EXTENDED_INFO) {
      const ext = parseEqExtendedInfoPayload(payload);
      if (ext) {
        this.context.updateState((s) => {
          s.eq.bands = ext.bands.map((b) => ({
            label: b.label,
            isClearBass: b.isClearBass,
          }));
        });
      }
      return;
    }

    if (opcode === Command.EQEBB_RET_PARAM || opcode === Command.EQEBB_NTFY_PARAM) {
      const param = parseEqParamPayload(payload);
      if (param) {
        this._proto.eqInquiredType = param.inquiredType;
        this.context.updateState((s) => {
          s.eq.presetId = param.presetId;
          if (!this._proto.isDraggingEq) {
            s.eq.bandSteps = param.bandSteps;
          }
        });
      }
      return;
    }

    // 8. Audio Quality (DSEE & Connection Mode)
    if (opcode === Command.AUDIO_RET_PARAM || opcode === Command.AUDIO_NTFY_PARAM) {
      const conn = parseConnectionModePayload(payload);
      if (conn) {
        this._proto.connInquiredType = conn.inquiredType;
        this.context.updateState((s) => {
          s.audio.connectionQuality =
            CONN_QUALITY_FROM_WIRE[conn.priorMode] || ConnectionQualityMode.SOUND_QUALITY;
        });
        return;
      }
      const dsee = parseUpscalingPayload(payload);
      if (dsee) {
        this._proto.dseeInquiredType = dsee.inquiredType;
        this.context.updateState((s) => {
          s.audio.dseeEnabled = dsee.enabled;
        });
      }
      return;
    }

    // 9. System Capability (Assignable Settings)
    if (opcode === Command.SYSTEM_RET_CAPABILITY) {
      const cap = parseAssignableCapabilityPayload(payload);
      if (cap) {
        this._proto.assignInquiredType = cap.inquiredType;
        this.context.updateState((s) => {
          s.assignable.keys = cap.keys.map((k) => ({
            key: k.key,
            label: k.label,
            defaultPreset: k.defaultPreset,
            presets: k.presets.map((p) => ({ preset: p.preset, label: p.label })),
          }));
        });
      }
      return;
    }

    // 9b. System Status (Assignable Settings & Eartip Mode)
    if (opcode === Command.SYSTEM_RET_STATUS || opcode === Command.SYSTEM_NTFY_STATUS) {
      const assignStatus = parseAssignableStatusPayload(payload);
      if (assignStatus) {
        this._proto.assignInquiredType = assignStatus.inquiredType;
        this.context.updateState((s) => {
          s.assignable.enabled = assignStatus.enabled;
          if (assignStatus.enabled.some((en) => !en)) {
            s.assignable.notice =
              'One or more touch sensors are currently locked by the headphones (make sure both earbuds are out of the case and connected).';
          } else if (s.assignable.notice.includes('locked')) {
            s.assignable.notice = '';
          }
        });
        return;
      }

      const earMode = parseEarpieceModeStatusPayload(payload);
      if (earMode) {
        if (earMode.resultCode !== EarpieceModeResultCode.NO_ERROR) {
          this.context.updateState((s) => {
            s.eartip.running = false;
            s.eartip.statusText =
              'Headphones exited fit test mode due to a general error. Make sure both earbuds are worn and idle.';
          });
        } else if (!earMode.modeIn && this.context.getState().eartip.running) {
          this.context.updateState((s) => {
            s.eartip.running = false;
            s.eartip.statusText = 'Fit test mode exited by headphones.';
          });
        }
      }
      return;
    }

    // 10. System Param (Assignable, Voice Assistant, Wear Detection, Speak-to-Chat, Eartip)
    if (opcode === Command.SYSTEM_RET_PARAM || opcode === Command.SYSTEM_NTFY_PARAM) {
      const assign = parseAssignableParamPayload(payload);
      if (assign) {
        this._proto.assignInquiredType = assign.inquiredType;
        const pending = this._proto.assignPendingPresets;
        let nextNotice = this.context.getState().assignable.notice;
        let canDisableVa = this.context.getState().assignable.canDisableVoiceAssistantToApply;

        if (pending && opcode === Command.SYSTEM_NTFY_PARAM) {
          const reverted =
            pending.length === assign.presets.length &&
            pending.some((p, i) => p !== assign.presets[i]);
          this._proto.assignPendingPresets = null;
          if (reverted) {
            const vaBlocking =
              this._supportsT1(FunctionTypeTable1.VOICE_ASSISTANT_SETTINGS) &&
              this._proto.voiceAssistant !== VoiceAssistant.NO_FUNCTION;
            this._proto.assignRejectedPresets = vaBlocking ? pending.slice() : null;
            canDisableVa = Boolean(vaBlocking);
            nextNotice = vaBlocking
              ? 'Voice Assistant is enabled and requires Playback Control on at least one earbud. Disable Voice Assistant to assign both sides freely.'
              : 'Headphones rejected that touch assignment and restored the previous setting. Ensure both earbuds are out of the case and try a different preset.';
            this.context.log(
              'SYS',
              `Assignable preset change rejected by device (reverted to [${assign.presets.map(hexByte).join(', ')}])`
            );
          } else {
            this._proto.assignRejectedPresets = null;
            canDisableVa = false;
            nextNotice = '';
          }
        }

        this.context.updateState((s) => {
          s.assignable.presets = assign.presets;
          s.assignable.notice = nextNotice;
          s.assignable.canDisableVoiceAssistantToApply = canDisableVa;
        });
        return;
      }

      const va = parseVoiceAssistantPayload(payload);
      if (va) {
        this._proto.voiceAssistant = va.voiceAssistant;
        if (!va.enabled && this._proto.assignRejectedPresets) {
          this._proto.assignRejectedPresets = null;
          this.context.updateState((s) => {
            s.assignable.notice = '';
            s.assignable.canDisableVoiceAssistantToApply = false;
          });
        }
        return;
      }

      const wear = parseWearDetectionPayload(payload);
      if (wear) {
        this.context.updateState((s) => {
          s.wearDetection = wear.enabled;
        });
        return;
      }

      const stc = parseSpeakToChatParamPayload(payload);
      if (stc) {
        this._proto.stcInquiredType = stc.inquiredType;
        this.context.updateState((s) => {
          s.speakToChat.enabled = stc.enabled;
        });
        return;
      }

      const earOp = parseEarpieceOperationStatusPayload(payload);
      if (earOp) {
        this._handleEarpieceStatusUpdate(earOp);
      }
      return;
    }

    // 11. System Extended Param (Speak-to-Chat Ext & Eartip Result)
    if (opcode === Command.SYSTEM_RET_EXT_PARAM || opcode === Command.SYSTEM_NTFY_EXT_PARAM) {
      const stcExt = parseSpeakToChatExtParamPayload(payload);
      if (stcExt) {
        this._proto.stcInquiredType = stcExt.inquiredType;
        if (stcExt.voiceFocus != null) {
          this._proto.stcVoiceFocus = stcExt.voiceFocus;
        }
        this.context.updateState((s) => {
          s.speakToChat.sensitivity =
            STC_SENS_FROM_WIRE[stcExt.sensitivity] || SpeakToChatSensitivity.AUTO;
          s.speakToChat.timeout =
            STC_TIME_FROM_WIRE[stcExt.modeOutTime] || SpeakToChatTimeout.STANDARD;
        });
        return;
      }

      const earRes = parseEarpieceResultPayload(payload);
      if (earRes) {
        this.context.updateState((s) => {
          s.eartip.left = earRes.leftGood ? 'good' : 'poor';
          s.eartip.right = earRes.rightGood ? 'good' : 'poor';
          s.eartip.running = false;
          s.eartip.statusText =
            earRes.leftGood && earRes.rightGood
              ? 'Test complete — both earbuds have an airtight seal.'
              : 'Test complete — adjust earbud fit or try a different tip size.';
        });
        this.session?.sendMdrCommand(buildSetEarpieceModePayload(false, 1)).catch(() => {});
      }
    }
  }

  private _handleTable2Payload(payload: Uint8Array): void {
    if (!this.context) return;
    const opcode = payload[0];

    if (opcode === CommandTable2.CONNECT_RET_SUPPORT_FUNCTION) {
      const sup = parseSupportFunctionPayload(payload);
      if (!sup) return;
      this._proto.supportedT2 = new Set(sup.functions.map((f) => f.type));
      this._proto.hasT2SupportList = true;
      this._publishCapabilities();
      return;
    }

    if (opcode === CommandTable2.PERI_RET_STATUS || opcode === CommandTable2.PERI_NTFY_STATUS) {
      const status = parsePeripheralStatusPayload(payload);
      if (status) {
        this._proto.periInquiredType = status.inquiredType;
        this.context.updateState((s) => {
          s.peripheral.multipointEnabled = status.enabled;
          s.peripheral.pairingMode = status.pairingMode;
        });
      }
      return;
    }

    if (opcode === CommandTable2.PERI_RET_PARAM || opcode === CommandTable2.PERI_NTFY_PARAM) {
      const list = parsePeripheralDevicesPayload(payload);
      if (list) {
        this._proto.periInquiredType = list.inquiredType;
        this.context.updateState((s) => {
          s.peripheral.devices = list.devices;
          s.peripheral.activeIndex = list.activeIndex;
        });
      }
      return;
    }

    if (
      opcode === CommandTable2.VOICE_GUIDANCE_RET_PARAM ||
      opcode === CommandTable2.VOICE_GUIDANCE_NTFY_PARAM
    ) {
      const vgOnOff = parseVoiceGuidanceOnOffPayload(payload);
      if (vgOnOff) {
        this._proto.vgOnOffInquiredType = vgOnOff.inquiredType;
        this.context.updateState((s) => {
          s.voiceGuidance.enabled = vgOnOff.enabled;
        });
        return;
      }
      const vgVol = parseVoiceGuidanceVolumePayload(payload);
      if (vgVol) {
        this._proto.vgVolumeInquiredType = vgVol.inquiredType;
        this._proto.vgHasVolume = true;
        this.context.updateState((s) => {
          s.voiceGuidance.volume = vgVol.volume;
        });
        this._publishCapabilities();
      }
    }
  }

  private _handleEarpieceStatusUpdate({
    status,
    errorCode,
  }: {
    status: number;
    errorCode: number;
  }): void {
    if (!this.context) return;
    if (status === EarpieceOperationStatus.STARTED) {
      this.context.updateState((s) => {
        s.eartip.running = true;
        s.eartip.statusText = 'Measuring ear canal seal… please stay still and quiet.';
      });
    } else if (status === EarpieceOperationStatus.COMPLETED_SUCCESSFULLY) {
      this.context.updateState((s) => {
        s.eartip.running = false;
        s.eartip.statusText = 'Measurement complete — waiting for seal results…';
      });
    } else if (status === EarpieceOperationStatus.COMPLETED_UNSUCCESSFULLY) {
      const reason =
        EARPIECE_ERROR_MESSAGES[errorCode] ||
        `Ensure both earbuds are worn (code ${hexByte(errorCode)}).`;
      this.context.updateState((s) => {
        s.eartip.running = false;
        s.eartip.statusText = `Fit test could not complete: ${reason}`;
      });
      this.session?.sendMdrCommand(buildSetEarpieceModePayload(false, 1)).catch(() => {});
    } else if (status === EarpieceOperationStatus.NOT_STARTED) {
      this.context.updateState((s) => {
        s.eartip.running = false;
        s.eartip.statusText = 'Fit test cancelled.';
      });
    }
  }
}

export const SONY_TANDEM_V2_MODELS: readonly DeviceModelDefinition[] = Object.freeze([
  {
    id: 'sony-wf-1000xm5',
    name: 'WF-1000XM5',
    vendor: 'Sony',
    protocolId: 'sony-tandem-v2',
    protocolLabel: 'Tandem V2',
    formFactor: 'earbuds',
    badge: 'Verified',
  },
  {
    id: 'sony-wh-1000xm5',
    name: 'WH-1000XM5',
    vendor: 'Sony',
    protocolId: 'sony-tandem-v2',
    protocolLabel: 'Tandem V2',
    formFactor: 'headphones',
  },
  {
    id: 'sony-wf-1000xm4',
    name: 'WF-1000XM4',
    vendor: 'Sony',
    protocolId: 'sony-tandem-v2',
    protocolLabel: 'Tandem V2',
    formFactor: 'earbuds',
  },
  {
    id: 'sony-wh-1000xm4',
    name: 'WH-1000XM4',
    vendor: 'Sony',
    protocolId: 'sony-tandem-v2',
    protocolLabel: 'Tandem V2',
    formFactor: 'headphones',
  },
  {
    id: 'sony-linkbuds-s',
    name: 'LinkBuds S',
    vendor: 'Sony',
    protocolId: 'sony-tandem-v2',
    protocolLabel: 'Tandem V2',
    formFactor: 'earbuds',
  },
  {
    id: 'sony-other-v2',
    name: 'Other Sony (Tandem V2)',
    vendor: 'Sony',
    protocolId: 'sony-tandem-v2',
    protocolLabel: 'Tandem V2',
    formFactor: 'generic',
    description: 'Other 2020+ Sony headphones & earbuds',
  },
]);

export const sonyTandemV2Protocol: ProtocolDescriptor = Object.freeze({
  id: 'sony-tandem-v2',
  name: 'Sony Tandem V2',
  vendor: 'Sony',
  transportType: 'serial',
  priority: 100,
  serialServiceClassIds: [RFCOMM_UUID_V2],
  supportedModels: [...SONY_TANDEM_V2_MODELS],
  createDriver: () => new SonyTandemV2Driver(),
});
