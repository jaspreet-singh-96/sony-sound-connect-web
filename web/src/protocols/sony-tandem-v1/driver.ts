import { BaseDeviceAdapter } from '../../core/baseAdapter.ts';
import type { DeviceModelDefinition, FeatureCard, ProtocolInfo } from '../../core/features.ts';
import {
  AutoPowerOffMode,
  ChargingStatus,
  ConnectionQualityMode,
  DeviceCommands,
  type AncMode,
  type AutoPowerOffModeValue,
  type ChargingStatusValue,
  type ConnectionQualityModeValue,
} from '../../core/state.ts';
import type { DriverContext, ProtocolDescriptor, Transport } from '../../core/types.ts';
import {
  Command,
  DataType,
  FunctionTypeTable1,
  RFCOMM_UUID_V1,
  hexByte,
} from '../sony-tandem-common/constants.ts';
import { buildSonyFeatureCards } from '../sony-tandem-common/featureCards.ts';
import type { DecodedFrame } from '../sony-tandem-common/framing.ts';
import { TandemSession, type TandemSessionOptions } from '../sony-tandem-common/session.ts';
import {
  AudioInquiredType,
  PriorMode,
  buildGetAudioParamPayload,
  buildSetConnectionModePayload,
  buildSetUpscalingPayload,
  parseConnectionModePayload,
  parseUpscalingPayload,
} from '../sony-tandem-v2/commands/audio.ts';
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
} from '../sony-tandem-v2/commands/connect.ts';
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
} from '../sony-tandem-v2/commands/eq.ts';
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
} from '../sony-tandem-v2/commands/power.ts';
import {
  AsmSettingTypeV1,
  NcAsmInquiredTypeV1,
  NcSettingTypeV1,
  buildV1GetNcAsmParamPayload,
  buildV1SetNcAsmParamPayload,
  parseV1NcAsmParamPayload,
} from './ncasm.ts';

const CHARGING_FROM_WIRE: Readonly<Record<number, ChargingStatusValue>> = Object.freeze({
  [BatteryChargingStatus.NOT_CHARGING]: ChargingStatus.NOT_CHARGING,
  [BatteryChargingStatus.CHARGING]: ChargingStatus.CHARGING,
  [BatteryChargingStatus.UNKNOWN]: ChargingStatus.UNKNOWN,
  [BatteryChargingStatus.CHARGED]: ChargingStatus.CHARGED,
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
  return CHARGING_FROM_WIRE[raw] ?? ChargingStatus.UNKNOWN;
}

export interface SonyTandemV1DriverOptions {
  sessionOptions?: TandemSessionOptions;
  waitTimeoutMs?: number;
}

interface InternalV1State {
  rfcommUuid: string | null;
  supportedT1: Set<number>;
  hasT1SupportList: boolean;
  ncAsmInquiredType: number;
  ncSettingType: number;
  asmSettingType: number;
  ncAmount: number;
  eqInquiredType: number;
  dseeInquiredType: number;
  connInquiredType: number;
  apoInquiredType: number;
  apoLastActiveElement: number;
  isDraggingAnc: boolean;
  isDraggingEq: boolean;
}

type CommandHandler = (params: Record<string, unknown>) => Promise<void>;

/**
 * Sony Tandem V1 (TABLE_SET_1) adapter for older Sony models (WH-1000XM3, WF-1000XM3, WH-XB900N, etc.)
 * using RFCOMM Service Class UUID 96cc203e-5068-46ad-b32d-e316f5e069ba.
 */
export class SonyTandemV1Driver extends BaseDeviceAdapter {
  readonly id = 'sony-tandem-v1';
  readonly name = 'Sony Tandem V1';
  readonly protocol: ProtocolInfo = Object.freeze({
    id: 'sony-tandem-v1',
    name: 'Sony Tandem V1',
    vendor: 'Sony',
    version: 'v1',
    transportType: 'serial',
  });

  private readonly _sessionOptions: TandemSessionOptions;
  private readonly _waitTimeoutMs: number;
  session: TandemSession | null = null;
  private _proto: InternalV1State;
  private readonly _commandHandlers: Record<string, CommandHandler>;

  constructor(options: SonyTandemV1DriverOptions = {}) {
    super();
    this._sessionOptions = options.sessionOptions ?? {};
    this._waitTimeoutMs = options.waitTimeoutMs ?? 900;
    this._proto = this._createInternalState();
    this._commandHandlers = this._createCommandHandlers();
  }

  private _createInternalState(): InternalV1State {
    return {
      rfcommUuid: null,
      supportedT1: new Set(),
      hasT1SupportList: false,
      ncAsmInquiredType: NcAsmInquiredTypeV1.NOISE_CANCELLING_AND_AMBIENT_SOUND_MODE,
      ncSettingType: NcSettingTypeV1.DUAL_SINGLE_OFF,
      asmSettingType: AsmSettingTypeV1.LEVEL_ADJUSTMENT,
      ncAmount: 0x02,
      eqInquiredType: EqEbbInquiredType.PRESET_EQ,
      dseeInquiredType: AudioInquiredType.UPSCALING,
      connInquiredType: AudioInquiredType.CONNECTION_MODE,
      apoInquiredType: PowerInquiredType.AUTO_POWER_OFF,
      apoLastActiveElement: AutoPowerOffElement.MIN_15,
      isDraggingAnc: false,
      isDraggingEq: false,
    };
  }

  getFeatures(): FeatureCard[] {
    if (!this.context) return [];
    return buildSonyFeatureCards(this.context.getState(), this.context.getCapabilities(), {
      dseeLabel: 'DSEE HX',
    });
  }

  protected override onAttach(transport: Transport, _context: DriverContext): void {
    this._proto = this._createInternalState();
    const meta = transport.getMetadata ? transport.getMetadata() : { transportType: 'serial' };
    this._proto.rfcommUuid = meta.bluetoothServiceClassId ?? null;

    this.session = new TandemSession(transport, {
      ...this._sessionOptions,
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

  private _supportsT1(...types: number[]): boolean {
    if (!this._proto.hasT1SupportList) return true;
    return types.some((t) => this._proto.supportedT1.has(t));
  }

  private _publishCapabilities(): void {
    if (!this.context) return;
    const eqSupported = this._supportsT1(
      FunctionTypeTable1.PRESET_EQ,
      FunctionTypeTable1.PRESET_EQ_NON_CUSTOMIZABLE,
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
    const apoSupported = this._supportsT1(
      FunctionTypeTable1.AUTO_POWER_OFF,
      FunctionTypeTable1.AUTO_POWER_OFF_WITH_WEARING_DETECTION
    );
    const powerOffSupported = this._supportsT1(FunctionTypeTable1.POWER_OFF);

    this.context.updateCapabilities({
      resolved: true,
      anc: true,
      ambientSound: true,
      autoAmbient: false,
      equalizer: eqSupported,
      dsee: dseeSupported,
      connectionQuality: connModeSupported,
      multipoint: false,
      sourceSwitch: false,
      touchControls: false,
      eartipFitTest: false,
      speakToChat: false,
      wearDetection: false,
      autoPowerOff: apoSupported,
      voiceGuidance: false,
      voiceGuidanceVolume: false,
      powerOff: powerOffSupported,
    });
  }

  private _publishProtocolBadge(): void {
    this.context?.updateState((s) => {
      s.info.protocolBadge = `V1 · ${hexByte(this._proto.ncAsmInquiredType)}`;
    });
  }

  private _publishDebugState(): void {
    if (!this.context) return;
    const txSeq = this.session ? this.session.txSeq : 0;
    const rxSeq = this.session ? this.session.rxSeq : null;
    const uuidShort = this._proto.rfcommUuid ? `${this._proto.rfcommUuid.slice(0, 8)}…` : '—';
    this.context.updateDebug({
      options: [],
      stats: [
        { label: 'Protocol', value: 'Tandem V1 (Table Set 1)' },
        { label: 'TX Seq', value: String(txSeq) },
        { label: 'RX Seq', value: rxSeq === null ? '—' : String(rxSeq) },
        { label: 'UUID', value: uuidShort },
      ],
    });
  }

  private async _sendAndWait(
    payload: Uint8Array,
    replyOpcode: number,
    timeoutMs: number = this._waitTimeoutMs
  ): Promise<DecodedFrame | null> {
    if (!this.session || !this.session.isConnected) return null;
    const waiter = this.session.waitForFrame(
      (f) =>
        f.dataType === DataType.DATA_MDR &&
        Boolean(f.payload && f.payload.length > 0 && f.payload[0] === replyOpcode),
      timeoutMs
    );
    try {
      await this.session.sendMdrCommand(payload);
    } catch {
      return null;
    }
    return waiter;
  }

  async initialize(): Promise<void> {
    if (!this.session || !this.session.isConnected) return;
    this.context?.log('SYS', 'Running Sony Tandem V1 handshake…');

    await this._sendAndWait(buildGetProtocolInfoPayload(), Command.CONNECT_RET_PROTOCOL_INFO);
    await this._sendAndWait(
      buildGetDeviceInfoPayload(DeviceInfoType.MODEL_NAME),
      Command.CONNECT_RET_DEVICE_INFO
    );
    await this._sendAndWait(
      buildGetDeviceInfoPayload(DeviceInfoType.FW_VERSION),
      Command.CONNECT_RET_DEVICE_INFO
    );
    await this._sendAndWait(
      buildGetDeviceInfoPayload(DeviceInfoType.SERIES_AND_COLOR_INFO),
      Command.CONNECT_RET_DEVICE_INFO
    );
    await this._sendAndWait(
      buildGetSupportFunctionPayload(),
      Command.CONNECT_RET_SUPPORT_FUNCTION
    );

    this._publishCapabilities();
    this._publishProtocolBadge();
    await this.refresh();
  }

  async rerunHandshake(): Promise<void> {
    await this.initialize();
  }

  async refresh(): Promise<void> {
    if (!this.session || !this.session.isConnected) return;

    // NC / Ambient Sound
    await this._sendAndWait(
      buildV1GetNcAsmParamPayload(this._proto.ncAsmInquiredType),
      Command.NCASM_RET_PARAM
    );

    // Battery (single or L/R + cradle depending on advertised functions)
    if (
      this._supportsT1(
        FunctionTypeTable1.LEFT_RIGHT_BATTERY_LEVEL_INDICATOR,
        FunctionTypeTable1.LR_BATTERY_LEVEL_WITH_THRESHOLD
      )
    ) {
      await this._sendAndWait(
        buildGetPowerStatusPayload(PowerInquiredType.LEFT_RIGHT_BATTERY),
        Command.POWER_RET_STATUS
      );
    } else {
      await this._sendAndWait(
        buildGetPowerStatusPayload(PowerInquiredType.BATTERY),
        Command.POWER_RET_STATUS
      );
    }

    if (
      this._supportsT1(
        FunctionTypeTable1.CRADLE_BATTERY_LEVEL_INDICATOR,
        FunctionTypeTable1.CRADLE_BATTERY_LEVEL_WITH_THRESHOLD
      )
    ) {
      await this._sendAndWait(
        buildGetPowerStatusPayload(PowerInquiredType.CRADLE_BATTERY),
        Command.POWER_RET_STATUS
      );
    }

    // Active codec
    if (this._supportsT1(FunctionTypeTable1.CODEC_INDICATOR)) {
      await this._sendAndWait(
        buildGetCommonStatusPayload(CommonInquiredType.AUDIO_CODEC),
        Command.COMMON_RET_STATUS
      );
    }

    // Equalizer
    if (
      this._supportsT1(
        FunctionTypeTable1.PRESET_EQ,
        FunctionTypeTable1.PRESET_EQ_NON_CUSTOMIZABLE,
        FunctionTypeTable1.PRESET_EQ_AND_ERRORCODE
      )
    ) {
      await this._sendAndWait(
        buildGetEqCapabilityPayload(this._proto.eqInquiredType),
        Command.EQEBB_RET_CAPABILITY
      );
      await this._sendAndWait(
        buildGetEqExtendedInfoPayload(this._proto.eqInquiredType),
        Command.EQEBB_RET_EXTENDED_INFO
      );
      await this._sendAndWait(
        buildGetEqParamPayload(this._proto.eqInquiredType),
        Command.EQEBB_RET_PARAM
      );
    }

    // DSEE HX
    if (
      this._supportsT1(
        FunctionTypeTable1.UPSCALING_AUTO_OFF,
        FunctionTypeTable1.UPSCALING_AUTO_OFF_WITH_DISABLE_REASON
      )
    ) {
      await this._sendAndWait(
        buildGetAudioParamPayload(this._proto.dseeInquiredType),
        Command.AUDIO_RET_PARAM
      );
    }

    // Connection Quality
    if (
      this._supportsT1(
        FunctionTypeTable1.CONNECTION_MODE,
        FunctionTypeTable1.CONNECTION_MODE_WITH_LDAC_STATUS
      )
    ) {
      await this._sendAndWait(
        buildGetAudioParamPayload(this._proto.connInquiredType),
        Command.AUDIO_RET_PARAM
      );
    }

    // Auto Power Off
    if (
      this._supportsT1(
        FunctionTypeTable1.AUTO_POWER_OFF,
        FunctionTypeTable1.AUTO_POWER_OFF_WITH_WEARING_DETECTION
      )
    ) {
      await this._sendAndWait(
        buildGetPowerParamPayload(this._proto.apoInquiredType),
        Command.POWER_RET_PARAM
      );
    }
  }

  async execute(command: string, params: Record<string, unknown> = {}): Promise<void> {
    const handler = this._commandHandlers[command];
    if (!handler) {
      this.context?.log('SYS', `Command "${command}" is not supported by Sony Tandem V1`);
      return;
    }
    await handler(params);
  }

  private _createCommandHandlers(): Record<string, CommandHandler> {
    return {
      [DeviceCommands.SET_ANC]: async (params) => {
        if (!this.session || !this.context) return;
        const cur = this.context.getState().anc;
        const mode = (params.mode as AncMode | undefined) ?? cur.mode ?? 'nc';
        const asmLevel =
          typeof params.asmLevel === 'number' ? params.asmLevel : cur.asmLevel;
        const voiceMode =
          typeof params.voiceMode === 'boolean' ? params.voiceMode : cur.voiceMode;
        const underChanging = Boolean(params.underChanging);

        this._proto.isDraggingAnc = underChanging;
        this.context.updateState((s) => {
          s.anc.mode = mode;
          s.anc.asmLevel = asmLevel;
          s.anc.voiceMode = voiceMode;
        });

        const payload = buildV1SetNcAsmParamPayload({
          inquiredType: this._proto.ncAsmInquiredType,
          mode,
          asmLevel,
          voiceMode,
          underChanging,
          ncSettingType: this._proto.ncSettingType,
          asmSettingType: this._proto.asmSettingType,
          ncAmount: this._proto.ncAmount,
        });

        await this.session.sendMdrCommand(payload, {
          coalesceKey: underChanging ? 'v1-ncasm-drag' : null,
        });
      },

      [DeviceCommands.SET_EQ_PRESET]: async (params) => {
        if (!this.session || !this.context) return;
        const presetId = Number(params.presetId ?? EqPresetId.OFF);
        this.context.updateState((s) => {
          s.eq.presetId = presetId;
        });
        await this.session.sendMdrCommand(
          buildSetEqParamPayload({
            inquiredType: this._proto.eqInquiredType,
            presetId,
          })
        );
      },

      [DeviceCommands.SET_EQ_BANDS]: async (params) => {
        if (!this.session || !this.context) return;
        const cur = this.context.getState().eq;
        const bandSteps = Array.isArray(params.bandSteps)
          ? (params.bandSteps as number[])
          : cur.bandSteps;
        const presetId =
          typeof params.presetId === 'number' ? params.presetId : cur.presetId;
        const underChanging = Boolean(params.underChanging);

        this._proto.isDraggingEq = underChanging;
        this.context.updateState((s) => {
          s.eq.presetId = presetId;
          s.eq.bandSteps = bandSteps.slice();
        });

        await this.session.sendMdrCommand(
          buildSetEqParamPayload({
            inquiredType: this._proto.eqInquiredType,
            presetId,
            bandSteps,
          }),
          { coalesceKey: underChanging ? 'v1-eq-drag' : null }
        );
      },

      [DeviceCommands.SET_DSEE]: async (params) => {
        if (!this.session || !this.context) return;
        const enabled = Boolean(params.enabled);
        this.context.updateState((s) => {
          s.audio.dseeEnabled = enabled;
        });
        await this.session.sendMdrCommand(
          buildSetUpscalingPayload(enabled, this._proto.dseeInquiredType)
        );
      },

      [DeviceCommands.SET_CONNECTION_QUALITY]: async (params) => {
        if (!this.session || !this.context) return;
        const mode = params.mode as ConnectionQualityModeValue;
        const wire = CONN_QUALITY_TO_WIRE[mode] ?? PriorMode.SOUND_QUALITY_PRIOR;
        this.context.updateState((s) => {
          s.audio.connectionQuality = mode;
        });
        await this.session.sendMdrCommand(
          buildSetConnectionModePayload(wire, this._proto.connInquiredType)
        );
      },

      [DeviceCommands.SET_AUTO_POWER_OFF]: async (params) => {
        if (!this.session || !this.context) return;
        const mode = params.mode as AutoPowerOffModeValue;
        const activeElement = APO_TO_WIRE[mode] ?? AutoPowerOffElement.DISABLE;
        if (activeElement !== AutoPowerOffElement.DISABLE) {
          this._proto.apoLastActiveElement = activeElement;
        }
        this.context.updateState((s) => {
          s.autoPowerOff.mode = mode;
        });
        await this.session.sendMdrCommand(
          buildSetAutoPowerOffPayload({
            inquiredType: this._proto.apoInquiredType,
            activeElement,
            lastActiveElement: this._proto.apoLastActiveElement,
          })
        );
      },

      [DeviceCommands.POWER_OFF]: async () => {
        if (!this.session) return;
        await this.session.sendMdrCommand(buildPowerOffPayload());
      },
    };
  }

  private _handleIncomingFrame(frame: DecodedFrame): void {
    if (!this.context || !frame.payload || frame.payload.length === 0) return;
    if (frame.dataType !== DataType.DATA_MDR) return;

    const payload = frame.payload;
    const opcode = payload[0];

    if (opcode === Command.CONNECT_RET_DEVICE_INFO) {
      const info = parseDeviceInfoPayload(payload);
      if (!info) return;
      this.context.updateState((s) => {
        if (info.type === DeviceInfoType.MODEL_NAME && info.modelName) {
          s.info.modelName = info.modelName;
        } else if (info.type === DeviceInfoType.FW_VERSION && info.fwVersion) {
          s.info.fwVersion = info.fwVersion;
        } else if (info.type === DeviceInfoType.SERIES_AND_COLOR_INFO) {
          s.info.series = info.series ?? null;
          s.info.color = info.color ?? null;
        }
      });
      return;
    }

    if (opcode === Command.CONNECT_RET_SUPPORT_FUNCTION) {
      const parsed = parseSupportFunctionPayload(payload);
      if (!parsed) return;
      this._proto.supportedT1 = new Set(parsed.functions.map((f) => f.type));
      this._proto.hasT1SupportList = true;

      if (this._proto.supportedT1.has(FunctionTypeTable1.AUTO_POWER_OFF_WITH_WEARING_DETECTION)) {
        this._proto.apoInquiredType = PowerInquiredType.AUTO_POWER_OFF_WEARING_DETECTION;
      } else {
        this._proto.apoInquiredType = PowerInquiredType.AUTO_POWER_OFF;
      }

      if (this._proto.supportedT1.has(FunctionTypeTable1.PRESET_EQ_NON_CUSTOMIZABLE)) {
        this._proto.eqInquiredType = EqEbbInquiredType.PRESET_EQ_NONCUSTOMIZABLE;
      }

      this._publishCapabilities();
      return;
    }

    if (opcode === Command.NCASM_RET_PARAM || opcode === Command.NCASM_NTFY_PARAM) {
      const parsed = parseV1NcAsmParamPayload(payload);
      if (!parsed) return;
      this._proto.ncAsmInquiredType = parsed.inquiredType;
      this._proto.ncSettingType = parsed.ncSettingType;
      this._proto.asmSettingType = parsed.asmSettingType;
      if (parsed.ncAmount > 0) {
        this._proto.ncAmount = parsed.ncAmount;
      }
      if (this._proto.isDraggingAnc && opcode === Command.NCASM_NTFY_PARAM) {
        return;
      }
      this.context.updateState((s) => {
        s.anc.mode = parsed.mode;
        if (parsed.asmLevel > 0) {
          s.anc.asmLevel = parsed.asmLevel;
        }
        s.anc.voiceMode = parsed.voiceMode;
      });
      this._publishProtocolBadge();
      return;
    }

    if (opcode === Command.POWER_RET_STATUS || opcode === Command.POWER_NTFY_STATUS) {
      const pwr = parsePowerStatusPayload(payload);
      if (!pwr) return;
      this.context.updateState((s) => {
        if (pwr.kind === 'lr') {
          s.battery.lr = {
            leftLevel: pwr.leftLevel,
            leftCharging: mapCharging(pwr.leftCharging),
            rightLevel: pwr.rightLevel,
            rightCharging: mapCharging(pwr.rightCharging),
          };
          s.battery.single = null;
        } else if (pwr.kind === 'cradle') {
          s.battery.cradle = {
            level: pwr.level,
            charging: mapCharging(pwr.charging),
          };
        } else {
          s.battery.single = {
            level: pwr.level,
            charging: mapCharging(pwr.charging),
          };
        }
      });
      return;
    }

    if (opcode === Command.COMMON_RET_STATUS || opcode === Command.COMMON_NTFY_STATUS) {
      const codec = parseCodecStatusPayload(payload);
      if (!codec) return;
      this.context.updateState((s) => {
        s.codec = { label: codec.label };
      });
      return;
    }

    if (opcode === Command.EQEBB_RET_CAPABILITY) {
      const cap = parseEqCapabilityPayload(payload);
      if (!cap) return;
      this.context.updateState((s) => {
        s.eq.levelSteps = cap.levelSteps;
        s.eq.presets = cap.presets;
      });
      return;
    }

    if (opcode === Command.EQEBB_RET_EXTENDED_INFO) {
      const ext = parseEqExtendedInfoPayload(payload);
      if (!ext) return;
      this.context.updateState((s) => {
        s.eq.bands = ext.bands;
      });
      return;
    }

    if (opcode === Command.EQEBB_RET_PARAM || opcode === Command.EQEBB_NTFY_PARAM) {
      const eq = parseEqParamPayload(payload);
      if (!eq) return;
      if (this._proto.isDraggingEq && opcode === Command.EQEBB_NTFY_PARAM) {
        return;
      }
      this.context.updateState((s) => {
        s.eq.presetId = eq.presetId;
        if (eq.bandSteps.length > 0) {
          s.eq.bandSteps = eq.bandSteps;
        }
      });
      return;
    }

    if (opcode === Command.AUDIO_RET_PARAM || opcode === Command.AUDIO_NTFY_PARAM) {
      const up = parseUpscalingPayload(payload);
      if (up) {
        this.context.updateState((s) => {
          s.audio.dseeEnabled = up.enabled;
        });
        return;
      }
      const conn = parseConnectionModePayload(payload);
      if (conn) {
        this.context.updateState((s) => {
          s.audio.connectionQuality =
            CONN_QUALITY_FROM_WIRE[conn.priorMode] ?? ConnectionQualityMode.SOUND_QUALITY;
        });
      }
      return;
    }

    if (opcode === Command.POWER_RET_PARAM || opcode === Command.POWER_NTFY_PARAM) {
      const apo = parseAutoPowerOffPayload(payload);
      if (!apo) return;
      if (apo.activeElement !== AutoPowerOffElement.DISABLE) {
        this._proto.apoLastActiveElement = apo.activeElement;
      }
      this.context.updateState((s) => {
        s.autoPowerOff.mode = APO_FROM_WIRE[apo.activeElement] ?? AutoPowerOffMode.DISABLE;
      });
    }
  }
}

export const SONY_TANDEM_V1_MODELS: readonly DeviceModelDefinition[] = Object.freeze([
  {
    id: 'sony-wh-1000xm3',
    name: 'WH-1000XM3',
    vendor: 'Sony',
    protocolId: 'sony-tandem-v1',
    protocolLabel: 'Tandem V1',
    formFactor: 'headphones',
  },
  {
    id: 'sony-wf-1000xm3',
    name: 'WF-1000XM3',
    vendor: 'Sony',
    protocolId: 'sony-tandem-v1',
    protocolLabel: 'Tandem V1',
    formFactor: 'earbuds',
  },
  {
    id: 'sony-wh-xb900n',
    name: 'WH-XB900N',
    vendor: 'Sony',
    protocolId: 'sony-tandem-v1',
    protocolLabel: 'Tandem V1',
    formFactor: 'headphones',
  },
  {
    id: 'sony-other-v1',
    name: 'Other Sony (Tandem V1)',
    vendor: 'Sony',
    protocolId: 'sony-tandem-v1',
    protocolLabel: 'Tandem V1',
    formFactor: 'generic',
    description: 'Older 2018–2019 Sony headphones & earbuds',
  },
]);

export const sonyTandemV1Protocol: ProtocolDescriptor = Object.freeze({
  id: 'sony-tandem-v1',
  name: 'Sony Tandem V1',
  vendor: 'Sony',
  transportType: 'serial',
  priority: 90,
  serialServiceClassIds: [RFCOMM_UUID_V1],
  supportedModels: [...SONY_TANDEM_V1_MODELS],
  createDriver: () => new SonyTandemV1Driver(),
});
