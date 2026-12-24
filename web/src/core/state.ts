import type { FeatureCard, SavedDevicePreset } from './features.ts';

/**
 * Vendor-agnostic canonical device state, capability flags, and semantic command names.
 * UI components and DeviceController depend ONLY on these abstractions — never on
 * protocol-specific opcodes or wire enums.
 */

export const DeviceCommands = Object.freeze({
  SET_ANC: 'setAnc',
  SET_EQ_PRESET: 'setEqPreset',
  SET_EQ_BANDS: 'setEqBands',
  SET_DSEE: 'setDsee',
  SET_CONNECTION_QUALITY: 'setConnectionQuality',
  SET_MULTIPOINT: 'setMultipoint',
  SET_PAIRING_MODE: 'setPairingMode',
  REFRESH_PERIPHERALS: 'refreshPeripherals',
  PERIPHERAL_CONNECT: 'peripheralConnect',
  PERIPHERAL_DISCONNECT: 'peripheralDisconnect',
  PERIPHERAL_UNPAIR: 'peripheralUnpair',
  SWITCH_AUDIO_SOURCE: 'switchAudioSource',
  SET_TOUCH_CONTROLS: 'setTouchControls',
  DISABLE_VA_AND_APPLY_TOUCH: 'disableVoiceAssistantAndApplyTouch',
  START_EARTIP_FIT_TEST: 'startEartipFitTest',
  CANCEL_EARTIP_FIT_TEST: 'cancelEartipFitTest',
  SET_SPEAK_TO_CHAT: 'setSpeakToChat',
  SET_SPEAK_TO_CHAT_EXT: 'setSpeakToChatExt',
  SET_WEAR_DETECTION: 'setWearDetection',
  SET_AUTO_POWER_OFF: 'setAutoPowerOff',
  SET_VOICE_GUIDANCE: 'setVoiceGuidance',
  SET_VOICE_GUIDANCE_VOLUME: 'setVoiceGuidanceVolume',
  POWER_OFF: 'powerOff',
} as const);

export type DeviceCommand = (typeof DeviceCommands)[keyof typeof DeviceCommands];

export const ChargingStatus = Object.freeze({
  NOT_CHARGING: 'not_charging',
  CHARGING: 'charging',
  UNKNOWN: 'unknown',
  CHARGED: 'charged',
} as const);

export type ChargingStatusValue = (typeof ChargingStatus)[keyof typeof ChargingStatus];

export const ConnectionQualityMode = Object.freeze({
  SOUND_QUALITY: 'sound_quality',
  STABLE_CONNECTION: 'stable_connection',
  LOW_LATENCY: 'low_latency',
} as const);

export type ConnectionQualityModeValue =
  (typeof ConnectionQualityMode)[keyof typeof ConnectionQualityMode];

export const AutoAmbientSensitivity = Object.freeze({
  STANDARD: 'standard',
  HIGH: 'high',
  LOW: 'low',
} as const);

export type AutoAmbientSensitivityValue =
  (typeof AutoAmbientSensitivity)[keyof typeof AutoAmbientSensitivity];

export const SpeakToChatSensitivity = Object.freeze({
  AUTO: 'auto',
  HIGH: 'high',
  LOW: 'low',
} as const);

export type SpeakToChatSensitivityValue =
  (typeof SpeakToChatSensitivity)[keyof typeof SpeakToChatSensitivity];

export const SpeakToChatTimeout = Object.freeze({
  SHORT: 'short',
  STANDARD: 'standard',
  LONG: 'long',
  OFF: 'off',
} as const);

export type SpeakToChatTimeoutValue =
  (typeof SpeakToChatTimeout)[keyof typeof SpeakToChatTimeout];

export const AutoPowerOffMode = Object.freeze({
  WHEN_REMOVED: 'when_removed',
  MIN_5: '5m',
  MIN_15: '15m',
  MIN_30: '30m',
  MIN_60: '60m',
  MIN_180: '180m',
  DISABLE: 'disable',
} as const);

export type AutoPowerOffModeValue =
  (typeof AutoPowerOffMode)[keyof typeof AutoPowerOffMode];

export type AncMode = 'nc' | 'asm' | 'off';
export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';
export type EartipFitResult = 'good' | 'poor' | null;
export type LogDirection = 'TX' | 'RX' | 'SYS' | 'ERR';

export interface DeviceCapabilities {
  resolved: boolean;
  anc: boolean;
  ambientSound: boolean;
  autoAmbient: boolean;
  equalizer: boolean;
  dsee: boolean;
  connectionQuality: boolean;
  multipoint: boolean;
  sourceSwitch: boolean;
  touchControls: boolean;
  eartipFitTest: boolean;
  speakToChat: boolean;
  wearDetection: boolean;
  autoPowerOff: boolean;
  voiceGuidance: boolean;
  voiceGuidanceVolume: boolean;
  powerOff: boolean;
}

export interface DeviceInfoState {
  modelName: string;
  fwVersion: string | null;
  series: string | null;
  color: string | null;
  protocolBadge: string | null;
}

export interface BatteryLRState {
  leftLevel: number;
  leftCharging: ChargingStatusValue;
  rightLevel: number;
  rightCharging: ChargingStatusValue;
}

export interface BatterySingleState {
  level: number;
  charging: ChargingStatusValue;
}

export interface BatteryState {
  lr: BatteryLRState | null;
  cradle: BatterySingleState | null;
  single: BatterySingleState | null;
}

export interface CodecState {
  label: string;
}

export interface AncState {
  mode: AncMode | null;
  asmLevel: number;
  asmMin: number;
  asmMax: number;
  voiceMode: boolean;
  autoAmbient: boolean;
  autoAmbientSensitivity: AutoAmbientSensitivityValue;
}

export interface EqPreset {
  id: number;
  name: string;
  description?: string;
}

export interface EqBandInfo {
  label: string;
  isClearBass: boolean;
}

export interface EqState {
  levelSteps: number;
  presets: EqPreset[];
  bands: EqBandInfo[];
  presetId: number;
  bandSteps: number[];
}

export interface AudioState {
  dseeEnabled: boolean;
  connectionQuality: ConnectionQualityModeValue;
}

export interface PeripheralDevice {
  mac: string;
  name: string;
  connected: boolean;
  connectedIndex: number;
}

export interface PeripheralState {
  multipointEnabled: boolean;
  pairingMode: boolean;
  devices: PeripheralDevice[];
  activeIndex: number;
}

export interface AssignablePresetOption {
  preset: number;
  label: string;
}

export interface AssignableKeyDef {
  key: number;
  label: string;
  defaultPreset: number;
  presets: AssignablePresetOption[];
}

export interface AssignableState {
  keys: AssignableKeyDef[];
  presets: number[];
  enabled: boolean[];
  notice: string;
  canDisableVoiceAssistantToApply: boolean;
}

export interface EartipState {
  running: boolean;
  statusText: string;
  left: EartipFitResult;
  right: EartipFitResult;
}

export interface SpeakToChatState {
  enabled: boolean;
  sensitivity: SpeakToChatSensitivityValue;
  timeout: SpeakToChatTimeoutValue;
}

export interface AutoPowerOffState {
  mode: AutoPowerOffModeValue;
}

export interface VoiceGuidanceState {
  enabled: boolean;
  volume: number;
  minVolume: number;
  maxVolume: number;
}

export interface DebugOptionChoice {
  value: string;
  label: string;
}

export interface DebugOption {
  key: string;
  label: string;
  type: 'select';
  value: string;
  choices: DebugOptionChoice[];
}

export interface DebugStat {
  label: string;
  value: string;
}

export interface DebugState {
  options: DebugOption[];
  stats: DebugStat[];
}

export interface DeviceState {
  info: DeviceInfoState;
  battery: BatteryState;
  codec: CodecState | null;
  anc: AncState;
  eq: EqState;
  audio: AudioState;
  peripheral: PeripheralState;
  assignable: AssignableState;
  eartip: EartipState;
  speakToChat: SpeakToChatState;
  wearDetection: boolean;
  autoPowerOff: AutoPowerOffState;
  voiceGuidance: VoiceGuidanceState;
  features: FeatureCard[];
  debug: DebugState;
}

export interface ActiveProtocolInfo {
  id: string;
  name: string;
}

export type AutoConnectStatus = 'idle' | 'trying' | 'failed';

export interface AppState {
  connection: ConnectionStatus;
  autoConnect: boolean;
  autoConnectStatus: AutoConnectStatus;
  manualDisconnect: boolean;
  activeProtocol: ActiveProtocolInfo | null;
  activePresetId: string | null;
  savedDevices: SavedDevicePreset[];
  device: DeviceState;
  capabilities: DeviceCapabilities;
}

export interface LogMessage {
  dir: LogDirection;
  summary: string;
  rawBytes: Uint8Array | null;
}

export function createInitialCapabilities(): DeviceCapabilities {
  return {
    resolved: false,
    anc: true,
    ambientSound: true,
    autoAmbient: false,
    equalizer: true,
    dsee: true,
    connectionQuality: true,
    multipoint: true,
    sourceSwitch: false,
    touchControls: true,
    eartipFitTest: true,
    speakToChat: true,
    wearDetection: true,
    autoPowerOff: true,
    voiceGuidance: true,
    voiceGuidanceVolume: false,
    powerOff: true,
  };
}

export function createInitialDeviceState(): DeviceState {
  return {
    info: {
      modelName: 'Headphones',
      fwVersion: null,
      series: null,
      color: null,
      protocolBadge: null,
    },
    battery: {
      lr: null,
      cradle: null,
      single: null,
    },
    codec: null,
    anc: {
      mode: null,
      asmLevel: 15,
      asmMin: 1,
      asmMax: 20,
      voiceMode: false,
      autoAmbient: false,
      autoAmbientSensitivity: AutoAmbientSensitivity.STANDARD,
    },
    eq: {
      levelSteps: 21,
      presets: [],
      bands: [],
      presetId: 0,
      bandSteps: [],
    },
    audio: {
      dseeEnabled: false,
      connectionQuality: ConnectionQualityMode.SOUND_QUALITY,
    },
    peripheral: {
      multipointEnabled: true,
      pairingMode: false,
      devices: [],
      activeIndex: 0,
    },
    assignable: {
      keys: [],
      presets: [],
      enabled: [],
      notice: '',
      canDisableVoiceAssistantToApply: false,
    },
    eartip: {
      running: false,
      statusText: 'Idle — wear both earbuds and press Start Test.',
      left: null,
      right: null,
    },
    speakToChat: {
      enabled: false,
      sensitivity: SpeakToChatSensitivity.AUTO,
      timeout: SpeakToChatTimeout.STANDARD,
    },
    wearDetection: false,
    autoPowerOff: {
      mode: AutoPowerOffMode.WHEN_REMOVED,
    },
    voiceGuidance: {
      enabled: true,
      volume: 0,
      minVolume: -2,
      maxVolume: 2,
    },
    features: [],
    debug: {
      options: [],
      stats: [],
    },
  };
}
