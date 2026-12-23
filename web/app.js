import {
  ACK_REQUIRED_TYPES,
  ALLOWED_SERVICE_CLASS_IDS,
  ASSIGNABLE_PRESET_LABELS,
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
  EARPIECE_ERROR_MESSAGES,
  EQ_PRESET_DESCRIPTIONS,
  EQ_PRESET_LABELS,
  EarpieceModeResultCode,
  EarpieceOperation,
  EarpieceOperationStatus,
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
  hexByte,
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
} from './protocol.js';

/* ── Constants ────────────────────────────────────────────────────────────── */

const ACK_TIMEOUT_MS = 750;
const MAX_RETRIES = 5;
const SLIDER_THROTTLE_MS = 90;
const MAX_LOG_ENTRIES = 300;
const AUTO_CONNECT_STORAGE_KEY = 'wf1000xm5.autoConnect';
const PROBE_ORDER = [
  NcAsmInquiredType.DUAL_SEAMLESS,
  NcAsmInquiredType.DUAL_SEAMLESS_NA,
  NcAsmInquiredType.DUAL_SINGLE_SEAMLESS,
];

/* ── DOM Elements ─────────────────────────────────────────────────────────── */

const dom = {
  compatBanner: document.getElementById('compat-banner'),
  compatTitle: document.getElementById('compat-title'),
  compatBody: document.getElementById('compat-body'),
  deviceName: document.getElementById('device-name'),
  fwBadge: document.getElementById('fw-badge'),
  seriesBadge: document.getElementById('series-badge'),
  statusPill: document.getElementById('status-pill'),
  statusText: document.getElementById('status-text'),
  protocolBadge: document.getElementById('protocol-badge'),
  connectBtn: document.getElementById('connect-btn'),

  // Telemetry
  telemetryBar: document.getElementById('telemetry-bar'),
  battLeft: document.getElementById('batt-left'),
  battRight: document.getElementById('batt-right'),
  battCradle: document.getElementById('batt-cradle'),
  battSingle: document.getElementById('batt-single'),
  codecPill: document.getElementById('codec-pill'),

  // Tabs
  tabButtons: Array.from(document.querySelectorAll('[role="tab"]')),
  tabPanels: {
    sound: document.getElementById('panel-sound'),
    devices: document.getElementById('panel-devices'),
    controls: document.getElementById('panel-controls'),
    system: document.getElementById('panel-system'),
  },

  controlsPanel: document.getElementById('controls-panel'),

  // ANC / ASM
  modeButtons: Array.from(document.querySelectorAll('[data-mode]')),
  asmControls: document.getElementById('asm-controls'),
  asmSlider: document.getElementById('asm-slider'),
  asmLevelValue: document.getElementById('asm-level-value'),
  voiceToggle: document.getElementById('voice-toggle'),
  naSection: document.getElementById('na-section'),
  naToggle: document.getElementById('na-toggle'),
  naSensitivityRow: document.getElementById('na-sensitivity-row'),
  naSensitivityButtons: Array.from(document.querySelectorAll('[data-sensitivity]')),

  // Equalizer
  eqSection: document.getElementById('eq-section'),
  eqPresetSelect: document.getElementById('eq-preset-select'),
  eqPresetChips: document.getElementById('eq-preset-chips'),
  eqPresetDesc: document.getElementById('eq-preset-desc'),
  eqClearBassRow: document.getElementById('eq-clear-bass-row'),
  eqClearBassSlider: document.getElementById('eq-clear-bass-slider'),
  eqClearBassValue: document.getElementById('eq-clear-bass-value'),
  eqBandsContainer: document.getElementById('eq-bands-container'),

  // Audio Quality
  audioQualitySection: document.getElementById('audio-quality-section'),
  dseeRow: document.getElementById('dsee-row'),
  dseeToggle: document.getElementById('dsee-toggle'),
  connModeDivider: document.getElementById('conn-mode-divider'),
  connModeRow: document.getElementById('conn-mode-row'),
  priorModeButtons: Array.from(document.querySelectorAll('[data-prior-mode]')),

  // Devices / Multipoint
  multipointSection: document.getElementById('multipoint-section'),
  multipointToggle: document.getElementById('multipoint-toggle'),
  pairingModeBtn: document.getElementById('pairing-mode-btn'),
  pairingModeSubtitle: document.getElementById('pairing-mode-subtitle'),
  refreshDevicesBtn: document.getElementById('refresh-devices-btn'),
  devicesListSection: document.getElementById('devices-list-section'),
  devicesList: document.getElementById('devices-list'),
  devicesUnsupported: document.getElementById('devices-unsupported'),

  // Controls (Assignable + Eartip)
  assignableSection: document.getElementById('assignable-section'),
  assignableKeysContainer: document.getElementById('assignable-keys-container'),
  assignableNotice: document.getElementById('assignable-notice'),
  assignableVaAction: document.getElementById('assignable-va-action'),
  assignableDisableVaBtn: document.getElementById('assignable-disable-va-btn'),
  eartipSection: document.getElementById('eartip-section'),
  eartipStartBtn: document.getElementById('eartip-start-btn'),
  eartipCancelBtn: document.getElementById('eartip-cancel-btn'),
  eartipStatus: document.getElementById('eartip-status'),
  eartipLeftResult: document.getElementById('eartip-left-result'),
  eartipRightResult: document.getElementById('eartip-right-result'),
  controlsUnsupported: document.getElementById('controls-unsupported'),

  // System
  speakToChatSection: document.getElementById('speak-to-chat-section'),
  stcToggle: document.getElementById('stc-toggle'),
  stcDetails: document.getElementById('stc-details'),
  stcSensButtons: Array.from(document.querySelectorAll('[data-stc-sens]')),
  stcTimeButtons: Array.from(document.querySelectorAll('[data-stc-time]')),
  wearPowerSection: document.getElementById('wear-power-section'),
  wearRow: document.getElementById('wear-row'),
  wearToggle: document.getElementById('wear-toggle'),
  apoDivider: document.getElementById('apo-divider'),
  apoRow: document.getElementById('apo-row'),
  autoPowerOffSelect: document.getElementById('auto-power-off-select'),
  voiceGuidanceSection: document.getElementById('voice-guidance-section'),
  vgOnOffRow: document.getElementById('vg-onoff-row'),
  vgToggle: document.getElementById('vg-toggle'),
  vgVolumeRow: document.getElementById('vg-volume-row'),
  vgVolumeSlider: document.getElementById('vg-volume-slider'),
  vgVolumeValue: document.getElementById('vg-volume-value'),
  powerOffSection: document.getElementById('power-off-section'),
  powerOffBtn: document.getElementById('power-off-btn'),

  // Debug & Log
  autoConnectToggle: document.getElementById('auto-connect-toggle'),
  inquiredTypeSelect: document.getElementById('inquired-type-select'),
  refreshStateBtn: document.getElementById('refresh-state-btn'),
  handshakeBtn: document.getElementById('handshake-btn'),
  statType: document.getElementById('stat-type'),
  statSeq: document.getElementById('stat-seq'),
  statUuid: document.getElementById('stat-uuid'),
  logCount: document.getElementById('log-count'),
  packetLogOutput: document.getElementById('packet-log-output'),
  copyLogBtn: document.getElementById('copy-log-btn'),
  clearLogBtn: document.getElementById('clear-log-btn'),
  installAppBtn: document.getElementById('install-app-btn'),
};

/* ── Application State ────────────────────────────────────────────────────── */

const state = {
  connection: 'disconnected', // 'disconnected' | 'connecting' | 'connected'
  activeTab: 'sound',
  detectedType: null,
  manualTypeOverride: null,
  mode: null, // 'nc' | 'asm' | 'off' | null
  asmLevel: 15,
  voiceMode: false,
  noiseAdaptive: false,
  noiseAdaptiveSensitivity: NoiseAdaptiveSensitivity.STANDARD,
  ncValue: 0x02,
  txSeq: 0,
  rxSeq: null,
  rfcommUuid: null,
  isDraggingSlider: false,
  isDraggingEq: false,
  autoConnect: true,
  manualDisconnect: false,
  logCount: 0,

  // Device info & support functions
  modelName: 'WF-1000XM5',
  fwVersion: null,
  series: null,
  color: null,
  supportedT1: new Set(),
  supportedT2: new Set(),
  hasT1SupportList: false,
  hasT2SupportList: false,

  // Battery & Codec
  battery: {
    lr: null, // { leftLevel, leftCharging, rightLevel, rightCharging }
    cradle: null, // { level, charging }
    single: null, // { level, charging }
  },
  codec: null, // { codec, label }

  // Equalizer
  eq: {
    inquiredType: EqEbbInquiredType.PRESET_EQ,
    levelSteps: 21,
    presets: [],
    bands: [],
    presetId: EqPresetId.OFF,
    bandSteps: [],
  },

  // Audio Quality
  audio: {
    dseeInquiredType: AudioInquiredType.UPSCALING,
    dseeEnabled: false,
    connInquiredType: AudioInquiredType.CONNECTION_MODE,
    priorMode: PriorMode.SOUND_QUALITY_PRIOR,
  },

  // Multipoint / Peripheral (Table 2)
  peripheral: {
    inquiredType: PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD,
    multipointEnabled: true,
    pairingMode: false,
    devices: [],
    activeIndex: 0,
  },

  // Assignable Settings (Touch / Buttons)
  assignable: {
    inquiredType: SystemInquiredType.ASSIGNABLE_SETTINGS,
    keys: [],
    presets: [],
    enabled: [],
    pendingPresets: null,
    rejectedPresets: null,
    notice: '',
  },

  // Voice Assistant (SYSTEM 0x04)
  voiceAssistant: null,

  // Eartip Fit Test
  eartip: {
    running: false,
    statusText: 'Idle — wear both earbuds and press Start Test.',
    left: null, // null | 'good' | 'poor'
    right: null, // null | 'good' | 'poor'
  },

  // Speak-to-Chat
  speakToChat: {
    inquiredType: SystemInquiredType.SMART_TALKING_MODE_TYPE2,
    enabled: false,
    preview: false,
    sensitivity: DetectSensitivity.AUTO,
    modeOutTime: ModeOutTime.MID,
    voiceFocus: false,
  },

  // Wear Detection & Auto Power Off
  wearDetection: false,
  autoPowerOff: {
    inquiredType: PowerInquiredType.AUTO_POWER_OFF_WEARING_DETECTION,
    activeElement: AutoPowerOffElement.WHEN_REMOVED,
    lastActiveElement: AutoPowerOffElement.WHEN_REMOVED,
  },

  // Voice Guidance (Table 2)
  voiceGuidance: {
    onOffInquiredType: VoiceGuidanceInquiredType.ONLY_ON_OFF,
    volumeInquiredType: VoiceGuidanceInquiredType.VOLUME,
    enabled: true,
    volume: 0,
    hasVolume: false,
  },
};

function getActiveInquiredType() {
  return state.manualTypeOverride ?? state.detectedType ?? NcAsmInquiredType.DUAL_SEAMLESS;
}

function supportsT1(...types) {
  if (!state.hasT1SupportList) return true;
  return types.some((t) => state.supportedT1.has(t));
}

function supportsT2(...types) {
  if (!state.hasT2SupportList) return true;
  return types.some((t) => state.supportedT2.has(t));
}

/* ── Compatibility Check ──────────────────────────────────────────────────── */

function checkCompatibility() {
  if (!window.isSecureContext) {
    dom.compatTitle.textContent = 'Secure Context Required';
    dom.compatBody.innerHTML =
      'Web Serial requires a secure context. Serve this folder via <code>./web/serve.sh</code> and open <code>http://localhost:8765</code> instead of opening the file directly.';
    dom.compatBanner.hidden = false;
    dom.connectBtn.disabled = true;
    return false;
  }

  if (!('serial' in navigator)) {
    dom.compatTitle.textContent = 'Chromium Browser Required';
    dom.compatBody.innerHTML =
      'Your browser does not support the Web Serial API (Bluetooth RFCOMM). Open <code>http://localhost:8765</code> in Chrome, Brave, Arc, or Edge.';
    dom.compatBanner.hidden = false;
    dom.connectBtn.disabled = true;
    return false;
  }

  dom.compatBanner.hidden = true;
  return true;
}

/* ── Packet Logger ────────────────────────────────────────────────────────── */

function formatTimestamp() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const ms = String(now.getMilliseconds()).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${ms}`;
}

function appendLog(dir, summary, rawBytes = null) {
  const container = dom.packetLogOutput;
  const empty = container.querySelector('.log-empty');
  if (empty) empty.remove();

  const shouldStick =
    container.scrollHeight - container.scrollTop - container.clientHeight < 36;

  const entry = document.createElement('div');
  entry.className = 'log-entry';

  const meta = document.createElement('div');
  meta.className = 'log-meta';

  const timeEl = document.createElement('span');
  timeEl.className = 'log-time';
  timeEl.textContent = formatTimestamp();

  const dirEl = document.createElement('span');
  dirEl.className = `log-dir log-dir--${dir.toLowerCase()}`;
  dirEl.textContent = dir;

  const cmdEl = document.createElement('span');
  cmdEl.className = 'log-cmd';
  cmdEl.textContent = summary;

  meta.append(timeEl, dirEl, cmdEl);
  entry.append(meta);

  if (rawBytes && rawBytes.length > 0) {
    const hexEl = document.createElement('div');
    hexEl.className = 'log-hex';
    hexEl.textContent = toHex(rawBytes);
    entry.append(hexEl);
  }

  container.append(entry);

  while (container.children.length > MAX_LOG_ENTRIES) {
    container.firstElementChild.remove();
  }

  state.logCount += 1;
  dom.logCount.textContent = String(state.logCount);

  if (shouldStick) {
    container.scrollTop = container.scrollHeight;
  }
}

function clearLog() {
  state.logCount = 0;
  dom.logCount.textContent = '0';
  dom.packetLogOutput.innerHTML =
    '<div class="log-empty">Log cleared. Waiting for Tandem frames…</div>';
}

/* ── Copy Button (Modern Web Guidance: Invoker Commands + Fallback) ──────── */

const copyTimers = new WeakMap();
let lastCopyMessage = '';

function reportCopy(button, ok) {
  const tip = button.nextElementSibling;
  clearTimeout(copyTimers.get(button));
  button.removeAttribute('data-copied');
  button.removeAttribute('data-failed');

  let message = ok ? 'Copied' : 'Copy failed';
  if (message === lastCopyMessage) {
    message += '\u00A0';
  }
  lastCopyMessage = message;

  tip.textContent = '';
  void button.offsetWidth;
  button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
  requestAnimationFrame(() => {
    tip.textContent = message;
  });

  copyTimers.set(
    button,
    setTimeout(() => {
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      tip.textContent = '';
    }, 2000)
  );
}

async function copyTarget(button, target) {
  const text = target.innerText.trim();
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    reportCopy(button, true);
  } catch {
    reportCopy(button, false);
  }
}

if ('CommandEvent' in window) {
  document.addEventListener(
    'command',
    (event) => {
      if (event.command === '--copy') {
        copyTarget(event.source, event.target);
      }
    },
    true
  );
} else {
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented) return;
    const button = event.target.closest('button[command="--copy"]');
    if (!button) return;
    const target = document.getElementById(button.getAttribute('commandfor'));
    if (target) copyTarget(button, target);
  });
}

/* ── Web Serial Transport & Tandem Session ────────────────────────────────── */

class SonyTandemSession {
  constructor() {
    this.port = null;
    this.reader = null;
    this.writer = null;
    this.writeChain = Promise.resolve();
    this.decoder = new FrameDecoder((frame) => this._handleFrame(frame));

    this.txSeq = 0;
    this.rxSeq = null;
    this.queue = [];
    this.inflight = null;
    this.disconnecting = false;
    this.waiters = [];
  }

  get isConnected() {
    return Boolean(this.port && this.writer && !this.disconnecting);
  }

  async connect(existingPort = null) {
    this.disconnecting = false;
    this.txSeq = 0;
    this.rxSeq = null;
    this.queue = [];
    this.inflight = null;
    this.waiters = [];
    this.decoder.reset();

    const port =
      existingPort ??
      (await navigator.serial.requestPort({
        allowedBluetoothServiceClassIds: ALLOWED_SERVICE_CLASS_IDS,
        filters: ALLOWED_SERVICE_CLASS_IDS.map((id) => ({ bluetoothServiceClassId: id })),
      }));

    const info = typeof port.getInfo === 'function' ? port.getInfo() : {};
    state.rfcommUuid = info.bluetoothServiceClassId || null;

    await port.open({ baudRate: 115200 });
    this.port = port;
    this.writer = port.writable.getWriter();
    this.reader = port.readable.getReader();

    port.addEventListener('disconnect', this._onPortDisconnect);
    this._readLoop();
  }

  _onPortDisconnect = () => {
    if (!this.disconnecting) {
      appendLog('SYS', 'Bluetooth RFCOMM link disconnected by device');
      this.disconnect();
    }
  };

  async disconnect() {
    if (this.disconnecting && !this.port) return;
    this.disconnecting = true;

    this._clearPending('Disconnected');

    if (this.port) {
      this.port.removeEventListener('disconnect', this._onPortDisconnect);
    }

    try {
      if (this.reader) {
        await this.reader.cancel().catch(() => {});
        this.reader.releaseLock();
      }
    } catch {
      // ignore close races
    } finally {
      this.reader = null;
    }

    try {
      if (this.writer) {
        this.writer.releaseLock();
      }
    } catch {
      // ignore close races
    } finally {
      this.writer = null;
    }

    try {
      if (this.port) {
        await this.port.close().catch(() => {});
      }
    } finally {
      this.port = null;
      this.disconnecting = false;
      onDisconnected();
    }
  }

  _clearPending(reason) {
    if (this.inflight) {
      clearTimeout(this.inflight.timer);
      this.inflight.reject(new Error(reason));
      this.inflight = null;
    }
    while (this.queue.length > 0) {
      const item = this.queue.shift();
      item.reject(new Error(reason));
    }
    while (this.waiters.length > 0) {
      const waiter = this.waiters.shift();
      clearTimeout(waiter.timer);
      waiter.resolve(null);
    }
  }

  async _readLoop() {
    try {
      while (this.reader) {
        const { value, done } = await this.reader.read();
        if (done) break;
        if (value && value.length > 0) {
          this.decoder.feed(value);
        }
      }
    } catch (err) {
      if (!this.disconnecting) {
        appendLog('ERR', `Serial read error: ${err.message}`);
      }
    } finally {
      if (!this.disconnecting && this.port) {
        this.disconnect();
      }
    }
  }

  _writeRaw(bytes) {
    if (!this.writer) {
      return Promise.reject(new Error('Serial port is not writable'));
    }
    const writer = this.writer;
    const task = this.writeChain.then(() => writer.write(bytes));
    this.writeChain = task.catch(() => {});
    return task;
  }

  /**
   * Queue a DATA_MDR (Table 1, 0x0C) or DATA_MDR_NO2 (Table 2, 0x0E) command with ACK & retry handling.
   */
  sendMdrCommand(payload, { coalesceKey = null, dataType = DataType.DATA_MDR } = {}) {
    if (!this.isConnected) {
      return Promise.reject(new Error('Not connected'));
    }

    return new Promise((resolve, reject) => {
      if (coalesceKey) {
        const idx = this.queue.findIndex((item) => item.coalesceKey === coalesceKey);
        if (idx !== -1) {
          this.queue[idx].resolve(false);
          this.queue.splice(idx, 1);
        }
      }

      this.queue.push({
        dataType,
        payload,
        coalesceKey,
        retries: 0,
        resolve,
        reject,
      });

      this._pumpQueue();
    });
  }

  sendTable2Command(payload, { coalesceKey = null } = {}) {
    return this.sendMdrCommand(payload, { coalesceKey, dataType: DataType.DATA_MDR_NO2 });
  }

  _pumpQueue() {
    if (this.inflight || this.queue.length === 0 || !this.isConnected) {
      return;
    }

    const item = this.queue.shift();
    this.inflight = item;
    this._transmitInflight();
  }

  _transmitInflight() {
    const item = this.inflight;
    if (!item || !this.isConnected) return;

    const seq = this.txSeq;
    const frame = encodeFrame(item.dataType, seq, item.payload);
    const label = describeFrame({
      dataType: item.dataType,
      seqNo: seq,
      payload: item.payload,
      valid: true,
    });
    const retrySuffix = item.retries > 0 ? ` (retry ${item.retries}/${MAX_RETRIES})` : '';
    appendLog('TX', `${label}${retrySuffix}`, frame);

    this._writeRaw(frame).catch((err) => {
      appendLog('ERR', `Write failed: ${err.message}`);
    });

    item.timer = setTimeout(() => {
      if (this.inflight !== item) return;
      if (item.retries < MAX_RETRIES) {
        item.retries += 1;
        this._transmitInflight();
      } else {
        appendLog('ERR', `ACK timeout after ${MAX_RETRIES} retries for ${label}`);
        this.inflight = null;
        item.reject(new Error(`ACK timeout for ${label}`));
        this._pumpQueue();
      }
    }, ACK_TIMEOUT_MS);
  }

  _sendAck(nextExpectedSeq) {
    const ackFrame = encodeAckFrame(nextExpectedSeq);
    appendLog('TX', `ACK (nextSeq=${nextExpectedSeq})`, ackFrame);
    this._writeRaw(ackFrame).catch((err) => {
      appendLog('ERR', `ACK write failed: ${err.message}`);
    });
  }

  waitForFrame(predicate, timeoutMs = 800) {
    return new Promise((resolve) => {
      const waiter = {
        predicate,
        resolve,
        timer: setTimeout(() => {
          const idx = this.waiters.indexOf(waiter);
          if (idx !== -1) this.waiters.splice(idx, 1);
          resolve(null);
        }, timeoutMs),
      };
      this.waiters.push(waiter);
    });
  }

  _resolveWaiters(frame) {
    for (let i = this.waiters.length - 1; i >= 0; i--) {
      const w = this.waiters[i];
      if (w.predicate(frame)) {
        clearTimeout(w.timer);
        this.waiters.splice(i, 1);
        w.resolve(frame);
      }
    }
  }

  _handleFrame(frame) {
    appendLog('RX', describeFrame(frame), frame.rawFrame);

    if (!frame.valid) {
      return;
    }

    // Incoming ACK for our outbound packet
    if (frame.dataType === DataType.ACK) {
      const expectedNext = this.txSeq ^ 1;
      if (frame.seqNo === expectedNext) {
        this.txSeq = frame.seqNo;
        state.txSeq = this.txSeq;
        renderDebugStats();

        if (this.inflight) {
          const done = this.inflight;
          clearTimeout(done.timer);
          this.inflight = null;
          done.resolve(true);
          this._pumpQueue();
        }
      }
      return;
    }

    // Immediately ACK every incoming DATA_MDR / DATA_MDR_NO2 (and other ACK-required types)
    if (ACK_REQUIRED_TYPES.has(frame.dataType)) {
      const nextExpected = frame.seqNo ^ 1;
      this.rxSeq = frame.seqNo;
      state.rxSeq = this.rxSeq;
      renderDebugStats();
      this._sendAck(nextExpected);
    }

    const payload = frame.payload;
    if (!payload || payload.length === 0) return;

    this._resolveWaiters(frame);

    if (frame.dataType === DataType.DATA_MDR || frame.dataType === DataType.SHOT_MDR) {
      handleTable1Payload(payload);
    } else if (
      frame.dataType === DataType.DATA_MDR_NO2 ||
      frame.dataType === DataType.SHOT_MDR_NO2
    ) {
      handleTable2Payload(payload);
    }
  }
}

const session = new SonyTandemSession();

/* ── Incoming Payload Routers (Table 1 & Table 2) ─────────────────────────── */

function handleTable1Payload(payload) {
  const opcode = payload[0];

  // 1. Device Info
  if (opcode === Command.CONNECT_RET_DEVICE_INFO) {
    const info = parseDeviceInfoPayload(payload);
    if (!info) return;
    if (info.modelName) state.modelName = info.modelName;
    if (info.fwVersion) state.fwVersion = info.fwVersion;
    if (info.series) {
      state.series = info.series;
      state.color = info.color;
    }
    renderUI();
    return;
  }

  // 2. Support Functions (Table 1)
  if (opcode === Command.CONNECT_RET_SUPPORT_FUNCTION) {
    const sup = parseSupportFunctionPayload(payload);
    if (!sup) return;
    state.supportedT1 = new Set(sup.functions.map((f) => f.type));
    state.hasT1SupportList = true;
    renderUI();
    return;
  }

  // 3. Audio Codec
  if (opcode === Command.COMMON_RET_STATUS || opcode === Command.COMMON_NTFY_STATUS) {
    const codec = parseCodecStatusPayload(payload);
    if (codec) {
      state.codec = codec;
      renderUI();
    }
    return;
  }

  // 4. Battery
  if (opcode === Command.POWER_RET_STATUS || opcode === Command.POWER_NTFY_STATUS) {
    const batt = parsePowerStatusPayload(payload);
    if (!batt) return;
    if (batt.kind === 'lr') state.battery.lr = batt;
    else if (batt.kind === 'cradle') state.battery.cradle = batt;
    else if (batt.kind === 'single') state.battery.single = batt;
    renderUI();
    return;
  }

  // 5. Auto Power Off
  if (opcode === Command.POWER_RET_PARAM || opcode === Command.POWER_NTFY_PARAM) {
    const apo = parseAutoPowerOffPayload(payload);
    if (apo) {
      state.autoPowerOff = apo;
      renderUI();
    }
    return;
  }

  // 6. ANC / Ambient Sound
  if (opcode === Command.NCASM_RET_PARAM || opcode === Command.NCASM_NTFY_PARAM) {
    const parsed = parseNcAsmParamPayload(payload);
    if (parsed) {
      applyDeviceNcAsmState(parsed);
    }
    return;
  }

  // 7. Equalizer
  if (opcode === Command.EQEBB_RET_CAPABILITY) {
    const cap = parseEqCapabilityPayload(payload);
    if (cap) {
      state.eq.inquiredType = cap.inquiredType;
      state.eq.levelSteps = cap.levelSteps || 21;
      state.eq.presets = cap.presets;
      renderEqControls();
    }
    return;
  }

  if (opcode === Command.EQEBB_RET_EXTENDED_INFO) {
    const ext = parseEqExtendedInfoPayload(payload);
    if (ext) {
      state.eq.bands = ext.bands;
      renderEqControls();
    }
    return;
  }

  if (opcode === Command.EQEBB_RET_PARAM || opcode === Command.EQEBB_NTFY_PARAM) {
    const param = parseEqParamPayload(payload);
    if (param) {
      state.eq.inquiredType = param.inquiredType;
      state.eq.presetId = param.presetId;
      if (!state.isDraggingEq) {
        state.eq.bandSteps = param.bandSteps;
      }
      renderEqControls();
    }
    return;
  }

  // 8. Audio Quality (DSEE & Connection Mode)
  if (opcode === Command.AUDIO_RET_PARAM || opcode === Command.AUDIO_NTFY_PARAM) {
    const conn = parseConnectionModePayload(payload);
    if (conn) {
      state.audio.connInquiredType = conn.inquiredType;
      state.audio.priorMode = conn.priorMode;
      renderUI();
      return;
    }
    const dsee = parseUpscalingPayload(payload);
    if (dsee) {
      state.audio.dseeInquiredType = dsee.inquiredType;
      state.audio.dseeEnabled = dsee.enabled;
      renderUI();
    }
    return;
  }

  // 9. System Capability (Assignable Settings)
  if (opcode === Command.SYSTEM_RET_CAPABILITY) {
    const cap = parseAssignableCapabilityPayload(payload);
    if (cap) {
      state.assignable.inquiredType = cap.inquiredType;
      state.assignable.keys = cap.keys;
      renderAssignableControls();
    }
    return;
  }

  // 9b. System Status (Assignable Settings Enable/Disable & Eartip Fit Test Mode)
  if (opcode === Command.SYSTEM_RET_STATUS || opcode === Command.SYSTEM_NTFY_STATUS) {
    const assignStatus = parseAssignableStatusPayload(payload);
    if (assignStatus) {
      state.assignable.inquiredType = assignStatus.inquiredType;
      state.assignable.enabled = assignStatus.enabled;
      if (assignStatus.enabled.some((en) => !en)) {
        state.assignable.notice =
          'One or more touch sensors are currently locked by the headphones (make sure both earbuds are out of the case and connected).';
      } else if (state.assignable.notice.includes('locked')) {
        state.assignable.notice = '';
      }
      renderAssignableControls();
      return;
    }

    const earMode = parseEarpieceModeStatusPayload(payload);
    if (earMode) {
      if (earMode.resultCode !== EarpieceModeResultCode.NO_ERROR) {
        state.eartip.running = false;
        state.eartip.statusText =
          'Headphones exited fit test mode due to a general error. Make sure both earbuds are worn and idle.';
        renderUI();
      } else if (!earMode.modeIn && state.eartip.running) {
        state.eartip.running = false;
        state.eartip.statusText = 'Fit test mode exited by headphones.';
        renderUI();
      }
    }
    return;
  }

  // 10. System Param (Assignable, Wear Detection, Speak-to-Chat, Eartip Progress)
  if (opcode === Command.SYSTEM_RET_PARAM || opcode === Command.SYSTEM_NTFY_PARAM) {
    const assign = parseAssignableParamPayload(payload);
    if (assign) {
      state.assignable.inquiredType = assign.inquiredType;
      const pending = state.assignable.pendingPresets;
      if (pending && opcode === Command.SYSTEM_NTFY_PARAM) {
        const reverted =
          pending.length === assign.presets.length &&
          pending.some((p, i) => p !== assign.presets[i]);
        state.assignable.pendingPresets = null;
        if (reverted) {
          const vaBlocking =
            supportsT1(FunctionTypeTable1.VOICE_ASSISTANT_SETTINGS) &&
            state.voiceAssistant !== VoiceAssistant.NO_FUNCTION;
          state.assignable.rejectedPresets = vaBlocking ? pending.slice() : null;
          state.assignable.notice = vaBlocking
            ? 'Voice Assistant is enabled and requires Playback Control on at least one earbud. Disable Voice Assistant to assign both sides freely.'
            : 'Headphones rejected that touch assignment and restored the previous setting. Ensure both earbuds are out of the case and try a different preset.';
          appendLog(
            'SYS',
            `Assignable preset change rejected by device (reverted to [${assign.presets.map(hexByte).join(', ')}])`
          );
        } else {
          state.assignable.rejectedPresets = null;
          state.assignable.notice = '';
        }
      }
      state.assignable.presets = assign.presets;
      renderAssignableControls();
      return;
    }

    const va = parseVoiceAssistantPayload(payload);
    if (va) {
      state.voiceAssistant = va.voiceAssistant;
      if (!va.enabled && state.assignable.rejectedPresets) {
        state.assignable.rejectedPresets = null;
        state.assignable.notice = '';
        renderAssignableControls();
      }
      return;
    }

    const wear = parseWearDetectionPayload(payload);
    if (wear) {
      state.wearDetection = wear.enabled;
      renderUI();
      return;
    }

    const stc = parseSpeakToChatParamPayload(payload);
    if (stc) {
      state.speakToChat.inquiredType = stc.inquiredType;
      state.speakToChat.enabled = stc.enabled;
      state.speakToChat.preview = stc.preview;
      renderUI();
      return;
    }

    const earOp = parseEarpieceOperationStatusPayload(payload);
    if (earOp) {
      handleEarpieceStatusUpdate(earOp);
    }
    return;
  }

  // 11. System Extended Param (Speak-to-Chat Sensitivity/Timeout & Eartip Result)
  if (opcode === Command.SYSTEM_RET_EXT_PARAM || opcode === Command.SYSTEM_NTFY_EXT_PARAM) {
    const stcExt = parseSpeakToChatExtParamPayload(payload);
    if (stcExt) {
      state.speakToChat.inquiredType = stcExt.inquiredType;
      state.speakToChat.sensitivity = stcExt.sensitivity;
      state.speakToChat.modeOutTime = stcExt.modeOutTime;
      if (stcExt.voiceFocus != null) {
        state.speakToChat.voiceFocus = stcExt.voiceFocus;
      }
      renderUI();
      return;
    }

    const earRes = parseEarpieceResultPayload(payload);
    if (earRes) {
      state.eartip.left = earRes.leftGood ? 'good' : 'poor';
      state.eartip.right = earRes.rightGood ? 'good' : 'poor';
      state.eartip.running = false;
      state.eartip.statusText =
        earRes.leftGood && earRes.rightGood
          ? 'Test complete — both earbuds have an airtight seal.'
          : 'Test complete — adjust earbud fit or try a different tip size.';
      renderUI();
      // Gracefully exit earpiece selection mode
      session
        .sendMdrCommand(buildSetEarpieceModePayload(false, 1))
        .catch(() => {});
    }
  }
}

function handleTable2Payload(payload) {
  const opcode = payload[0];

  // 1. Support Functions (Table 2)
  if (opcode === CommandTable2.CONNECT_RET_SUPPORT_FUNCTION) {
    const sup = parseSupportFunctionPayload(payload);
    if (!sup) return;
    state.supportedT2 = new Set(sup.functions.map((f) => f.type));
    state.hasT2SupportList = true;
    renderUI();
    return;
  }

  // 2. Peripheral / Multipoint Status
  if (opcode === CommandTable2.PERI_RET_STATUS || opcode === CommandTable2.PERI_NTFY_STATUS) {
    const status = parsePeripheralStatusPayload(payload);
    if (status) {
      state.peripheral.inquiredType = status.inquiredType;
      state.peripheral.multipointEnabled = status.enabled;
      state.peripheral.pairingMode = status.pairingMode;
      renderUI();
    }
    return;
  }

  // 3. Peripheral Paired & Connected Devices
  if (opcode === CommandTable2.PERI_RET_PARAM || opcode === CommandTable2.PERI_NTFY_PARAM) {
    const list = parsePeripheralDevicesPayload(payload);
    if (list) {
      state.peripheral.inquiredType = list.inquiredType;
      state.peripheral.devices = list.devices;
      state.peripheral.activeIndex = list.activeIndex;
      renderDevicesList();
    }
    return;
  }

  // 4. Voice Guidance
  if (
    opcode === CommandTable2.VOICE_GUIDANCE_RET_PARAM ||
    opcode === CommandTable2.VOICE_GUIDANCE_NTFY_PARAM
  ) {
    const vgOnOff = parseVoiceGuidanceOnOffPayload(payload);
    if (vgOnOff) {
      state.voiceGuidance.onOffInquiredType = vgOnOff.inquiredType;
      state.voiceGuidance.enabled = vgOnOff.enabled;
      renderUI();
      return;
    }
    const vgVol = parseVoiceGuidanceVolumePayload(payload);
    if (vgVol) {
      state.voiceGuidance.volumeInquiredType = vgVol.inquiredType;
      state.voiceGuidance.volume = vgVol.volume;
      state.voiceGuidance.hasVolume = true;
      renderUI();
    }
  }
}

function handleEarpieceStatusUpdate({ status, errorCode }) {
  if (status === EarpieceOperationStatus.STARTED) {
    state.eartip.running = true;
    state.eartip.statusText = 'Measuring ear canal seal… please stay still and quiet.';
  } else if (status === EarpieceOperationStatus.COMPLETED_SUCCESSFULLY) {
    state.eartip.running = false;
    state.eartip.statusText = 'Measurement complete — waiting for seal results…';
  } else if (status === EarpieceOperationStatus.COMPLETED_UNSUCCESSFULLY) {
    state.eartip.running = false;
    const reason =
      EARPIECE_ERROR_MESSAGES[errorCode] ||
      `Ensure both earbuds are worn (code ${hexByte(errorCode)}).`;
    state.eartip.statusText = `Fit test could not complete: ${reason}`;
    session.sendMdrCommand(buildSetEarpieceModePayload(false, 1)).catch(() => {});
  } else if (status === EarpieceOperationStatus.NOT_STARTED) {
    state.eartip.running = false;
    state.eartip.statusText = 'Fit test cancelled.';
  }
  renderUI();
}

/* ── Handshake & Feature Discovery ────────────────────────────────────────── */

async function safeSend(payload, dataType = DataType.DATA_MDR) {
  if (!session.isConnected) return;
  try {
    await session.sendMdrCommand(payload, { dataType });
  } catch (err) {
    appendLog('ERR', `Command failed: ${err.message}`);
  }
}

async function runHandshake() {
  if (!session.isConnected) return;

  appendLog('SYS', 'Starting V2 handshake (Device Info → Support Functions T1/T2 → Feature Queries)');

  await safeSend(buildGetProtocolInfoPayload());
  await safeSend(buildGetDeviceInfoPayload(DeviceInfoType.MODEL_NAME));
  await safeSend(buildGetDeviceInfoPayload(DeviceInfoType.FW_VERSION));
  await safeSend(buildGetDeviceInfoPayload(DeviceInfoType.SERIES_AND_COLOR_INFO));

  // Query Table 1 & Table 2 Support Functions and wait briefly for replies so we can gate queries
  const waitT1 = session.waitForFrame(
    (f) => f.dataType === DataType.DATA_MDR && f.payload?.[0] === Command.CONNECT_RET_SUPPORT_FUNCTION,
    900
  );
  await safeSend(buildGetSupportFunctionPayload(), DataType.DATA_MDR);
  await waitT1;

  const waitT2 = session.waitForFrame(
    (f) =>
      f.dataType === DataType.DATA_MDR_NO2 &&
      f.payload?.[0] === CommandTable2.CONNECT_RET_SUPPORT_FUNCTION,
    900
  );
  await safeSend(buildGetSupportFunctionPayload(), DataType.DATA_MDR_NO2);
  await waitT2;

  await queryAllSupportedStates();
}

async function queryAllSupportedStates() {
  if (!session.isConnected) return;

  // 1. Battery & Codec
  if (supportsT1(FunctionTypeTable1.LR_BATTERY_LEVEL_WITH_THRESHOLD)) {
    await safeSend(buildGetPowerStatusPayload(PowerInquiredType.LR_BATTERY_WITH_THRESHOLD));
  } else if (supportsT1(FunctionTypeTable1.LEFT_RIGHT_BATTERY_LEVEL_INDICATOR)) {
    await safeSend(buildGetPowerStatusPayload(PowerInquiredType.LEFT_RIGHT_BATTERY));
  } else if (supportsT1(FunctionTypeTable1.BATTERY_LEVEL_WITH_THRESHOLD)) {
    await safeSend(buildGetPowerStatusPayload(PowerInquiredType.BATTERY_WITH_THRESHOLD));
  } else if (supportsT1(FunctionTypeTable1.BATTERY_LEVEL_INDICATOR)) {
    await safeSend(buildGetPowerStatusPayload(PowerInquiredType.BATTERY));
  }

  if (supportsT1(FunctionTypeTable1.CRADLE_BATTERY_LEVEL_WITH_THRESHOLD)) {
    await safeSend(buildGetPowerStatusPayload(PowerInquiredType.CRADLE_BATTERY_WITH_THRESHOLD));
  } else if (supportsT1(FunctionTypeTable1.CRADLE_BATTERY_LEVEL_INDICATOR)) {
    await safeSend(buildGetPowerStatusPayload(PowerInquiredType.CRADLE_BATTERY));
  }

  if (supportsT1(FunctionTypeTable1.CODEC_INDICATOR)) {
    await safeSend(buildGetCommonStatusPayload(CommonInquiredType.AUDIO_CODEC));
  }

  // 2. NCASM (prefer advertised function type before probing)
  if (state.manualTypeOverride != null) {
    await queryCurrentState(state.manualTypeOverride);
  } else {
    let preferredNcAsm = null;
    if (state.hasT1SupportList) {
      if (state.supportedT1.has(FunctionTypeTable1.NCASM_DUAL_NA)) {
        preferredNcAsm = NcAsmInquiredType.DUAL_SEAMLESS_NA;
      } else if (state.supportedT1.has(FunctionTypeTable1.NCASM_DUAL)) {
        preferredNcAsm = NcAsmInquiredType.DUAL_SEAMLESS;
      } else if (state.supportedT1.has(FunctionTypeTable1.NCASM_DUAL_SINGLE)) {
        preferredNcAsm = NcAsmInquiredType.DUAL_SINGLE_SEAMLESS;
      }
    }

    const candidates = preferredNcAsm
      ? [preferredNcAsm, ...PROBE_ORDER.filter((t) => t !== preferredNcAsm)]
      : PROBE_ORDER;

    for (const candidate of candidates) {
      if (!session.isConnected || state.detectedType != null) break;
      const waitNc = session.waitForFrame(
        (f) =>
          f.dataType === DataType.DATA_MDR &&
          f.payload?.[0] === Command.NCASM_RET_PARAM &&
          f.payload?.[1] === candidate,
        800
      );
      await safeSend(buildGetNcAsmParamPayload(candidate));
      const res = await waitNc;
      if (res) {
        appendLog('SYS', `Auto-detected NcAsmInquiredType ${hexByte(candidate)}`);
        break;
      }
    }
  }

  // 3. Equalizer
  if (
    supportsT1(
      FunctionTypeTable1.PRESET_EQ,
      FunctionTypeTable1.PRESET_EQ_NON_CUSTOMIZABLE,
      FunctionTypeTable1.PRESET_EQ_AND_ULT_MODE,
      FunctionTypeTable1.PRESET_EQ_AND_ERRORCODE
    )
  ) {
    const eqType = state.supportedT1.has(FunctionTypeTable1.PRESET_EQ_AND_ERRORCODE)
      ? EqEbbInquiredType.PRESET_EQ_AND_ERRORCODE
      : state.supportedT1.has(FunctionTypeTable1.PRESET_EQ_AND_ULT_MODE)
        ? EqEbbInquiredType.PRESET_EQ_AND_ULT_MODE
        : state.supportedT1.has(FunctionTypeTable1.PRESET_EQ_NON_CUSTOMIZABLE) &&
            !state.supportedT1.has(FunctionTypeTable1.PRESET_EQ)
          ? EqEbbInquiredType.PRESET_EQ_NONCUSTOMIZABLE
          : EqEbbInquiredType.PRESET_EQ;
    state.eq.inquiredType = eqType;
    await safeSend(buildGetEqCapabilityPayload(eqType));
    await safeSend(buildGetEqExtendedInfoPayload(eqType));
    await safeSend(buildGetEqParamPayload(eqType));
  }

  // 4. Audio Quality (DSEE & Connection Mode)
  if (
    supportsT1(
      FunctionTypeTable1.UPSCALING_AUTO_OFF,
      FunctionTypeTable1.UPSCALING_AUTO_OFF_WITH_DISABLE_REASON
    )
  ) {
    const dseeType = state.supportedT1.has(FunctionTypeTable1.UPSCALING_AUTO_OFF_WITH_DISABLE_REASON)
      ? AudioInquiredType.UPSCALING_AUTO_OFF_WITH_DISABLE_REASON
      : AudioInquiredType.UPSCALING;
    state.audio.dseeInquiredType = dseeType;
    await safeSend(buildGetAudioParamPayload(dseeType));
  }

  if (
    supportsT1(
      FunctionTypeTable1.CONNECTION_MODE,
      FunctionTypeTable1.CONNECTION_MODE_WITH_LDAC_STATUS
    )
  ) {
    const connType = state.supportedT1.has(FunctionTypeTable1.CONNECTION_MODE_WITH_LDAC_STATUS)
      ? AudioInquiredType.CONNECTION_MODE_WITH_LDAC_STATUS
      : AudioInquiredType.CONNECTION_MODE;
    state.audio.connInquiredType = connType;
    await safeSend(buildGetAudioParamPayload(connType));
  }

  // 5. Assignable Settings (Touch / Button)
  if (
    supportsT1(
      FunctionTypeTable1.ASSIGNABLE_SETTING,
      FunctionTypeTable1.ASSIGNABLE_SETTING_WITH_LIMITATION
    )
  ) {
    const assignType = state.supportedT1.has(FunctionTypeTable1.ASSIGNABLE_SETTING_WITH_LIMITATION)
      ? SystemInquiredType.ASSIGNABLE_SETTINGS_WITH_LIMITATION
      : SystemInquiredType.ASSIGNABLE_SETTINGS;
    state.assignable.inquiredType = assignType;
    await safeSend(buildGetSystemCapabilityPayload(assignType));
    await safeSend(buildGetSystemStatusPayload(assignType));
    await safeSend(buildGetSystemParamPayload(assignType));
  }

  if (supportsT1(FunctionTypeTable1.VOICE_ASSISTANT_SETTINGS)) {
    await safeSend(buildGetSystemParamPayload(SystemInquiredType.VOICE_ASSISTANT_SETTINGS));
  }

  // 6. Speak-to-Chat
  if (
    supportsT1(
      FunctionTypeTable1.SMART_TALKING_MODE_TYPE2,
      FunctionTypeTable1.SMART_TALKING_MODE_TYPE1
    )
  ) {
    const stcType = state.supportedT1.has(FunctionTypeTable1.SMART_TALKING_MODE_TYPE2)
      ? SystemInquiredType.SMART_TALKING_MODE_TYPE2
      : SystemInquiredType.SMART_TALKING_MODE_TYPE1;
    state.speakToChat.inquiredType = stcType;
    await safeSend(buildGetSystemParamPayload(stcType));
    await safeSend(buildGetSystemExtParamPayload(stcType));
  }

  // 7. Wear Detection & Auto Power Off
  if (supportsT1(FunctionTypeTable1.PLAYBACK_CONTROL_BY_WEARING)) {
    await safeSend(buildGetSystemParamPayload(SystemInquiredType.PLAYBACK_CONTROL_BY_WEARING));
  }

  if (
    supportsT1(
      FunctionTypeTable1.AUTO_POWER_OFF_WITH_WEARING_DETECTION,
      FunctionTypeTable1.AUTO_POWER_OFF
    )
  ) {
    const apoType = state.supportedT1.has(FunctionTypeTable1.AUTO_POWER_OFF_WITH_WEARING_DETECTION)
      ? PowerInquiredType.AUTO_POWER_OFF_WEARING_DETECTION
      : PowerInquiredType.AUTO_POWER_OFF;
    state.autoPowerOff.inquiredType = apoType;
    await safeSend(buildGetPowerParamPayload(apoType));
  }

  // 8. Table 2: Multipoint / Peripheral
  if (
    supportsT2(
      FunctionTypeTable2.PAIRING_DEVICE_MANAGEMENT_WITH_COD_CLASSIC_BT,
      FunctionTypeTable2.PAIRING_DEVICE_MANAGEMENT_WITH_COD_CLASSIC_LE,
      FunctionTypeTable2.PAIRING_DEVICE_MANAGEMENT_CLASSIC_BT
    )
  ) {
    const periType =
      state.supportedT2.has(FunctionTypeTable2.PAIRING_DEVICE_MANAGEMENT_WITH_COD_CLASSIC_BT) ||
      state.supportedT2.has(FunctionTypeTable2.PAIRING_DEVICE_MANAGEMENT_WITH_COD_CLASSIC_LE)
        ? PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD
        : PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_CLASSIC_BT;
    state.peripheral.inquiredType = periType;
    await safeSend(buildGetPeripheralStatusPayload(periType), DataType.DATA_MDR_NO2);
    await safeSend(buildGetPeripheralParamPayload(periType), DataType.DATA_MDR_NO2);
  }

  // 9. Table 2: Voice Guidance
  if (
    supportsT2(
      FunctionTypeTable2.VOICE_GUIDANCE_ONLY_ON_OFF,
      FunctionTypeTable2.VOICE_GUIDANCE_LANG,
      FunctionTypeTable2.VOICE_GUIDANCE_MTK_NO_LANG,
      FunctionTypeTable2.VOICE_GUIDANCE_MTK_LANG,
      FunctionTypeTable2.VOICE_GUIDANCE_MTK_LANG_VOL
    )
  ) {
    let vgType = VoiceGuidanceInquiredType.ONLY_ON_OFF;
    if (state.supportedT2.has(FunctionTypeTable2.VOICE_GUIDANCE_LANG)) {
      vgType = VoiceGuidanceInquiredType.SUPPORT_LANG;
    } else if (
      state.supportedT2.has(FunctionTypeTable2.VOICE_GUIDANCE_MTK_LANG) ||
      state.supportedT2.has(FunctionTypeTable2.VOICE_GUIDANCE_MTK_LANG_VOL)
    ) {
      vgType = VoiceGuidanceInquiredType.MTK_LANG;
    } else if (state.supportedT2.has(FunctionTypeTable2.VOICE_GUIDANCE_MTK_NO_LANG)) {
      vgType = VoiceGuidanceInquiredType.MTK_NO_LANG;
    }
    state.voiceGuidance.onOffInquiredType = vgType;
    await safeSend(buildGetVoiceGuidanceParamPayload(vgType), DataType.DATA_MDR_NO2);
  }

  if (
    supportsT2(
      FunctionTypeTable2.VOICE_GUIDANCE_VOL_5_STEPS,
      FunctionTypeTable2.VOICE_GUIDANCE_MTK_LANG_VOL
    )
  ) {
    const volType = state.supportedT2.has(FunctionTypeTable2.VOICE_GUIDANCE_VOL_5_STEPS)
      ? VoiceGuidanceInquiredType.VOLUME_5_STEPS
      : VoiceGuidanceInquiredType.VOLUME;
    state.voiceGuidance.volumeInquiredType = volType;
    state.voiceGuidance.hasVolume = true;
    await safeSend(buildGetVoiceGuidanceParamPayload(volType), DataType.DATA_MDR_NO2);
  }

  renderUI();
}

async function queryCurrentState(type = getActiveInquiredType()) {
  if (!session.isConnected) return;
  try {
    await session.sendMdrCommand(buildGetNcAsmParamPayload(type));
  } catch (err) {
    appendLog('ERR', `NCASM_GET_PARAM (${hexByte(type)}) failed: ${err.message}`);
  }
}

/* ── State Sync & Command Dispatch ────────────────────────────────────────── */

function applyDeviceNcAsmState(parsed) {
  if (!state.manualTypeOverride) {
    state.detectedType = parsed.inquiredType;
  }

  state.mode = parsed.mode;

  if (parsed.asmLevel >= 1 && parsed.asmLevel <= 20) {
    if (!state.isDraggingSlider) {
      state.asmLevel = parsed.asmLevel;
    }
    if (parsed.mode === 'asm') {
      state.voiceMode = parsed.voiceMode;
    }
  }

  if (parsed.mode === 'asm') {
    state.voiceMode = parsed.voiceMode;
  }

  if (parsed.inquiredType === NcAsmInquiredType.DUAL_SEAMLESS_NA) {
    state.noiseAdaptive = Boolean(parsed.noiseAdaptive);
    state.noiseAdaptiveSensitivity =
      parsed.noiseAdaptiveSensitivity ?? NoiseAdaptiveSensitivity.STANDARD;
  }

  if (parsed.inquiredType === NcAsmInquiredType.DUAL_SINGLE_SEAMLESS && parsed.ncValue != null) {
    if (parsed.ncValue !== 0x00) {
      state.ncValue = parsed.ncValue;
    }
  }

  renderUI();
}

function sendCurrentNcAsmState({ underChanging = false } = {}) {
  if (!session.isConnected) return;

  const payload = buildSetNcAsmParamPayload({
    inquiredType: getActiveInquiredType(),
    mode: state.mode || 'nc',
    asmLevel: state.asmLevel,
    voiceMode: state.voiceMode,
    underChanging,
    noiseAdaptive: state.noiseAdaptive,
    noiseAdaptiveSensitivity: state.noiseAdaptiveSensitivity,
    ncValue: state.ncValue,
  });

  session
    .sendMdrCommand(payload, { coalesceKey: underChanging ? 'asm-drag' : 'ncasm-set' })
    .catch((err) => {
      appendLog('ERR', `Failed to send NCASM_SET_PARAM: ${err.message}`);
    });
}

function sendCurrentEqState({ coalesceKey = 'eq-set' } = {}) {
  if (!session.isConnected) return;
  const payload = buildSetEqParamPayload({
    inquiredType: state.eq.inquiredType,
    presetId: state.eq.presetId,
    bandSteps: state.eq.bandSteps,
  });
  session.sendMdrCommand(payload, { coalesceKey }).catch((err) => {
    appendLog('ERR', `Failed to send EQEBB_SET_PARAM: ${err.message}`);
  });
}

/* ── Dynamic Section Renderers ────────────────────────────────────────────── */

function setRangeVars(slider) {
  slider.style.setProperty('--attr-min', slider.min || '0');
  slider.style.setProperty('--attr-max', slider.max || '20');
  slider.style.setProperty('--control-value', slider.value);
}

function syncSliderVars() {
  const slider = dom.asmSlider;
  setRangeVars(slider);
  slider.setAttribute('aria-valuetext', `Level ${slider.value} of 20`);
  dom.asmLevelValue.textContent = slider.value;
}

function formatEqDb(step, levelSteps) {
  const center = Math.floor(levelSteps / 2);
  const diff = step - center;
  return diff > 0 ? `+${diff}` : String(diff);
}

let eqThrottleTimer = null;
let lastEqSendAt = 0;

function onEqBandChange(bandIndex, rawStep, isFinal) {
  if (!session.isConnected) return;
  state.isDraggingEq = !isFinal;
  state.eq.bandSteps[bandIndex] = rawStep;
  if (state.eq.presetId === EqPresetId.OFF) {
    state.eq.presetId = EqPresetId.CUSTOM;
  }

  if (isFinal) {
    clearTimeout(eqThrottleTimer);
    eqThrottleTimer = null;
    sendCurrentEqState({ coalesceKey: 'eq-set' });
    renderEqControls();
    return;
  }

  const now = performance.now();
  const elapsed = now - lastEqSendAt;
  if (elapsed >= SLIDER_THROTTLE_MS) {
    lastEqSendAt = now;
    clearTimeout(eqThrottleTimer);
    eqThrottleTimer = null;
    sendCurrentEqState({ coalesceKey: 'eq-drag' });
  } else if (!eqThrottleTimer) {
    eqThrottleTimer = setTimeout(() => {
      eqThrottleTimer = null;
      lastEqSendAt = performance.now();
      if (state.isDraggingEq) {
        sendCurrentEqState({ coalesceKey: 'eq-drag' });
      }
    }, SLIDER_THROTTLE_MS - elapsed);
  }
}

function selectEqPreset(presetId) {
  if (!session.isConnected) return;
  state.eq.presetId = presetId;
  renderEqControls();
  // Send preset selection with empty band array (matches j20.h.e in Sony Sound Connect APK)
  const payload = buildSetEqParamPayload({
    inquiredType: state.eq.inquiredType,
    presetId: state.eq.presetId,
    bandSteps: [],
  });
  session
    .sendMdrCommand(payload, { coalesceKey: 'eq-preset' })
    .then(() => safeSend(buildGetEqParamPayload(state.eq.inquiredType)))
    .catch((err) => appendLog('ERR', `Failed to set EQ preset: ${err.message}`));
}

function renderEqControls() {
  const connected = state.connection === 'connected';
  const maxStep = Math.max(1, (state.eq.levelSteps || 21) - 1);

  // Preset dropdown & quick-select chips — show ONLY presets reported by the connected device
  const devicePresets = state.eq.presets;
  const hasDevicePresets = connected && devicePresets.length > 0;
  dom.eqPresetSelect.disabled = !hasDevicePresets;

  const presetSig = hasDevicePresets
    ? `dev:${devicePresets.map((p) => `${p.id}:${p.name}`).join('|')}`
    : `empty:${connected ? state.eq.presetId : 'disc'}`;

  if (dom.eqPresetSelect.dataset.sig !== presetSig) {
    dom.eqPresetSelect.innerHTML = '';
    if (hasDevicePresets) {
      for (const p of devicePresets) {
        const opt = document.createElement('option');
        opt.value = String(p.id);
        opt.textContent = p.name;
        dom.eqPresetSelect.append(opt);
      }
    } else {
      const opt = document.createElement('option');
      opt.value = String(state.eq.presetId);
      opt.textContent = connected
        ? EQ_PRESET_LABELS[state.eq.presetId] || 'Loading presets…'
        : 'Connect to load presets';
      dom.eqPresetSelect.append(opt);
    }
    dom.eqPresetSelect.dataset.sig = presetSig;
  }
  dom.eqPresetSelect.value = String(state.eq.presetId);

  // Quick-select preset chips (hidden until device reports its supported presets)
  if (dom.eqPresetChips) {
    dom.eqPresetChips.hidden = !hasDevicePresets;
    dom.eqPresetChips.innerHTML = '';
    if (hasDevicePresets) {
      for (const p of devicePresets) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'eq-preset-chip';
        chip.textContent = p.name;
        chip.setAttribute('aria-pressed', String(p.id === state.eq.presetId));
        if (p.description) {
          chip.title = p.description;
        }
        chip.addEventListener('click', () => selectEqPreset(p.id));
        dom.eqPresetChips.append(chip);
      }
    }
  }

  // Preset description caption
  if (dom.eqPresetDesc) {
    const activePreset = hasDevicePresets
      ? devicePresets.find((p) => p.id === state.eq.presetId)
      : null;
    const desc = hasDevicePresets
      ? activePreset?.description || EQ_PRESET_DESCRIPTIONS[state.eq.presetId] || ''
      : '';
    dom.eqPresetDesc.textContent = desc;
    dom.eqPresetDesc.hidden = !desc;
  }

  // Separate Clear Bass (if present) from frequency bands
  const bandCount = Math.max(state.eq.bandSteps.length, state.eq.bands.length);
  if (bandCount === 0) {
    dom.eqClearBassRow.hidden = true;
    dom.eqBandsContainer.innerHTML =
      '<div class="empty-hint">Connect to load equalizer bands and presets.</div>';
    return;
  }

  const clearBassIdx = state.eq.bands.findIndex((b) => b.isClearBass);
  if (clearBassIdx !== -1) {
    dom.eqClearBassRow.hidden = false;
    dom.eqClearBassSlider.min = '0';
    dom.eqClearBassSlider.max = String(maxStep);
    dom.eqClearBassSlider.disabled = !connected;
    const step = state.eq.bandSteps[clearBassIdx] ?? Math.floor((maxStep + 1) / 2);
    if (!state.isDraggingEq) {
      dom.eqClearBassSlider.value = String(step);
    }
    setRangeVars(dom.eqClearBassSlider);
    dom.eqClearBassValue.textContent = formatEqDb(Number(dom.eqClearBassSlider.value), maxStep + 1);
    dom.eqClearBassSlider.dataset.bandIndex = String(clearBassIdx);
  } else {
    dom.eqClearBassRow.hidden = true;
  }

  // Frequency band sliders
  dom.eqBandsContainer.innerHTML = '';
  for (let i = 0; i < bandCount; i++) {
    if (i === clearBassIdx) continue;
    const bandInfo = state.eq.bands[i];
    const label = bandInfo ? bandInfo.label : `Band ${i + 1}`;
    const step = state.eq.bandSteps[i] ?? Math.floor((maxStep + 1) / 2);

    const row = document.createElement('div');
    row.className = 'eq-band-row';

    const lbl = document.createElement('label');
    lbl.className = 'eq-band-label';
    lbl.textContent = label;
    lbl.htmlFor = `eq-band-${i}`;

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.id = `eq-band-${i}`;
    slider.className = 'range-slider';
    slider.min = '0';
    slider.max = String(maxStep);
    slider.step = '1';
    slider.value = String(step);
    slider.disabled = !connected;
    setRangeVars(slider);

    const val = document.createElement('span');
    val.className = 'eq-band-val';
    val.textContent = formatEqDb(step, maxStep + 1);

    slider.addEventListener('input', () => {
      setRangeVars(slider);
      const s = Number(slider.value);
      val.textContent = formatEqDb(s, maxStep + 1);
      onEqBandChange(i, s, false);
    });
    slider.addEventListener('change', () => {
      const s = Number(slider.value);
      val.textContent = formatEqDb(s, maxStep + 1);
      onEqBandChange(i, s, true);
    });

    row.append(lbl, slider, val);
    dom.eqBandsContainer.append(row);
  }
}

function renderAssignableControls() {
  const connected = state.connection === 'connected';
  const container = dom.assignableKeysContainer;

  if (state.assignable.keys.length === 0) {
    container.innerHTML =
      '<div class="empty-hint">Connect to load customizable touch/button presets.</div>';
    return;
  }

  container.innerHTML = '';
  state.assignable.keys.forEach((keyDef, idx) => {
    const row = document.createElement('div');
    row.className = 'assignable-row';

    const label = document.createElement('label');
    label.textContent = keyDef.label;
    label.htmlFor = `assign-key-${idx}`;

    const select = document.createElement('select');
    select.id = `assign-key-${idx}`;
    select.className = 'select-input';
    const keyEnabled = state.assignable.enabled[idx] !== false;
    select.disabled = !connected || !keyEnabled;

    const currentPreset = state.assignable.presets[idx] ?? keyDef.defaultPreset;
    const options =
      keyDef.presets.length > 0
        ? keyDef.presets
        : [{ preset: currentPreset, label: ASSIGNABLE_PRESET_LABELS[currentPreset] || hexByte(currentPreset) }];

    for (const optDef of options) {
      const opt = document.createElement('option');
      opt.value = String(optDef.preset);
      opt.textContent = optDef.label;
      select.append(opt);
    }
    select.value = String(currentPreset);

    select.addEventListener('change', () => {
      if (!session.isConnected) return;
      const nextPresets = state.assignable.keys.map((k, kIdx) =>
        kIdx === idx ? Number(select.value) : state.assignable.presets[kIdx] ?? k.defaultPreset
      );
      state.assignable.presets = nextPresets;
      state.assignable.pendingPresets = nextPresets.slice();
      state.assignable.rejectedPresets = null;
      state.assignable.notice = '';
      session
        .sendMdrCommand(buildSetAssignableParamPayload(nextPresets, state.assignable.inquiredType))
        .catch((err) => appendLog('ERR', `Failed to set touch control: ${err.message}`));
    });

    row.append(label, select);
    container.append(row);
  });

  if (dom.assignableNotice) {
    dom.assignableNotice.textContent = state.assignable.notice;
    dom.assignableNotice.hidden = !state.assignable.notice;
  }
  if (dom.assignableVaAction) {
    dom.assignableVaAction.hidden = !connected || !state.assignable.rejectedPresets;
  }
}

function renderDevicesList() {
  const connected = state.connection === 'connected';
  const container = dom.devicesList;
  const devices = state.peripheral.devices;

  if (!connected) {
    container.innerHTML =
      '<div class="empty-hint">Connect to view paired and connected Bluetooth devices.</div>';
    return;
  }

  if (devices.length === 0) {
    container.innerHTML = '<div class="empty-hint">No paired devices reported.</div>';
    return;
  }

  const canSwitchSource = supportsT2(FunctionTypeTable2.SOURCE_SWITCH_CONTROL);
  container.innerHTML = '';

  devices.forEach((dev) => {
    const isActive = dev.connected && dev.connectedIndex === state.peripheral.activeIndex && state.peripheral.activeIndex > 0;
    const card = document.createElement('div');
    card.className = 'device-card';
    card.dataset.active = String(isActive);

    const info = document.createElement('div');
    info.className = 'device-card__info';

    const name = document.createElement('div');
    name.className = 'device-card__name';
    name.textContent = dev.name;

    const sub = document.createElement('div');
    sub.className = 'device-card__sub';
    const macSpan = document.createElement('span');
    macSpan.textContent = dev.mac;

    const badge = document.createElement('span');
    badge.className = isActive
      ? 'device-badge device-badge--active'
      : dev.connected
        ? 'device-badge device-badge--connected'
        : 'device-badge';
    badge.textContent = isActive ? 'Active Audio' : dev.connected ? 'Connected' : 'Paired';

    sub.append(badge, macSpan);
    info.append(name, sub);

    const actions = document.createElement('div');
    actions.className = 'device-card__actions';

    if (dev.connected) {
      if (canSwitchSource && !isActive) {
        const switchBtn = document.createElement('button');
        switchBtn.type = 'button';
        switchBtn.className = 'btn btn-primary btn-sm';
        switchBtn.textContent = 'Play Here';
        switchBtn.addEventListener('click', () => {
          session
            .sendTable2Command(buildSourceSwitchPayload(dev.mac))
            .catch((err) => appendLog('ERR', `Source switch failed: ${err.message}`));
        });
        actions.append(switchBtn);
      }

      const discBtn = document.createElement('button');
      discBtn.type = 'button';
      discBtn.className = 'btn btn-secondary btn-sm';
      discBtn.textContent = 'Disconnect';
      discBtn.addEventListener('click', () => {
        session
          .sendTable2Command(
            buildPeripheralActionPayload({
              inquiredType: state.peripheral.inquiredType,
              action: ConnectivityActionType.DISCONNECT,
              mac: dev.mac,
            })
          )
          .catch((err) => appendLog('ERR', `Disconnect device failed: ${err.message}`));
      });
      actions.append(discBtn);
    } else {
      const connBtn = document.createElement('button');
      connBtn.type = 'button';
      connBtn.className = 'btn btn-primary btn-sm';
      connBtn.textContent = 'Connect';
      connBtn.addEventListener('click', () => {
        session
          .sendTable2Command(
            buildPeripheralActionPayload({
              inquiredType: state.peripheral.inquiredType,
              action: ConnectivityActionType.CONNECT,
              mac: dev.mac,
            })
          )
          .catch((err) => appendLog('ERR', `Connect device failed: ${err.message}`));
      });
      actions.append(connBtn);

      const unpairBtn = document.createElement('button');
      unpairBtn.type = 'button';
      unpairBtn.className = 'btn btn-danger btn-sm';
      unpairBtn.textContent = 'Unpair';
      unpairBtn.addEventListener('click', () => {
        if (!window.confirm(`Unpair "${dev.name}" (${dev.mac}) from your headphones?`)) return;
        session
          .sendTable2Command(
            buildPeripheralActionPayload({
              inquiredType: state.peripheral.inquiredType,
              action: ConnectivityActionType.UNPAIR,
              mac: dev.mac,
            })
          )
          .catch((err) => appendLog('ERR', `Unpair device failed: ${err.message}`));
      });
      actions.append(unpairBtn);
    }

    card.append(info, actions);
    container.append(card);
  });
}

function updateBatteryPill(el, level, charging) {
  if (level == null || level > 100) {
    el.hidden = true;
    return false;
  }
  const isCharging = charging === BatteryChargingStatus.CHARGING;
  el.hidden = false;
  el.dataset.charging = String(isCharging);
  el.dataset.low = String(!isCharging && level <= 20);
  const valEl = el.querySelector('.telemetry-value');
  valEl.textContent = `${level}%${isCharging ? ' ⚡' : ''}`;
  return true;
}

/* ── Main UI Render ───────────────────────────────────────────────────────── */

function renderDebugStats() {
  const activeType = state.manualTypeOverride ?? state.detectedType;
  dom.statType.textContent = activeType != null ? hexByte(activeType) : '—';
  dom.statSeq.textContent = `${state.txSeq} / ${state.rxSeq ?? '—'}`;
  dom.statUuid.textContent = state.rfcommUuid || '—';
}

function renderUI() {
  const connected = state.connection === 'connected';
  const connecting = state.connection === 'connecting';

  // Header
  dom.deviceName.textContent = state.modelName || 'WF-1000XM5';
  if (connected && state.fwVersion) {
    dom.fwBadge.hidden = false;
    dom.fwBadge.textContent = `FW ${state.fwVersion}`;
  } else {
    dom.fwBadge.hidden = true;
  }

  if (connected && state.series) {
    dom.seriesBadge.hidden = false;
    dom.seriesBadge.textContent = `${state.series} · ${state.color}`;
  } else {
    dom.seriesBadge.hidden = true;
  }

  dom.statusPill.dataset.state = state.connection;
  dom.statusText.textContent =
    state.connection === 'connected'
      ? 'Connected'
      : state.connection === 'connecting'
        ? 'Connecting…'
        : 'Disconnected';

  dom.connectBtn.textContent = connected
    ? 'Disconnect'
    : connecting
      ? 'Connecting…'
      : 'Connect';
  dom.connectBtn.disabled = connecting || dom.compatBanner.hidden === false;
  dom.connectBtn.classList.toggle('btn-primary', !connected);
  dom.connectBtn.classList.toggle('btn-disconnect', connected);

  const badgeType = state.manualTypeOverride ?? state.detectedType;
  if (connected && badgeType != null) {
    dom.protocolBadge.hidden = false;
    dom.protocolBadge.textContent = `V2 · ${hexByte(badgeType)}`;
  } else if (connected) {
    dom.protocolBadge.hidden = false;
    dom.protocolBadge.textContent = 'V2 · Probing…';
  } else {
    dom.protocolBadge.hidden = true;
  }

  // Telemetry Strip
  let anyTelemetry = false;
  if (connected) {
    if (state.battery.lr) {
      anyTelemetry =
        updateBatteryPill(dom.battLeft, state.battery.lr.leftLevel, state.battery.lr.leftCharging) ||
        anyTelemetry;
      anyTelemetry =
        updateBatteryPill(
          dom.battRight,
          state.battery.lr.rightLevel,
          state.battery.lr.rightCharging
        ) || anyTelemetry;
      dom.battSingle.hidden = true;
    } else {
      dom.battLeft.hidden = true;
      dom.battRight.hidden = true;
      if (state.battery.single) {
        anyTelemetry =
          updateBatteryPill(dom.battSingle, state.battery.single.level, state.battery.single.charging) ||
          anyTelemetry;
      } else {
        dom.battSingle.hidden = true;
      }
    }

    if (state.battery.cradle) {
      anyTelemetry =
        updateBatteryPill(
          dom.battCradle,
          state.battery.cradle.level,
          state.battery.cradle.charging
        ) || anyTelemetry;
    } else {
      dom.battCradle.hidden = true;
    }

    if (state.codec && state.codec.label && state.codec.label !== '—') {
      dom.codecPill.hidden = false;
      dom.codecPill.textContent = state.codec.label;
      anyTelemetry = true;
    } else {
      dom.codecPill.hidden = true;
    }
  }
  dom.telemetryBar.hidden = !connected || !anyTelemetry;

  // Tabs
  for (const btn of dom.tabButtons) {
    const isActive = btn.dataset.tab === state.activeTab;
    btn.setAttribute('aria-selected', String(isActive));
  }
  for (const [key, panel] of Object.entries(dom.tabPanels)) {
    panel.hidden = key !== state.activeTab;
  }

  dom.controlsPanel.dataset.disabled = String(!connected);

  // ── Sound Tab: ANC / ASM ──
  for (const btn of dom.modeButtons) {
    btn.disabled = !connected;
    btn.setAttribute('aria-checked', String(connected && btn.dataset.mode === state.mode));
  }

  const isAsm = connected && state.mode === 'asm';
  dom.asmControls.dataset.inactive = String(!isAsm);

  dom.asmSlider.disabled = !connected;
  if (!state.isDraggingSlider) {
    dom.asmSlider.value = String(state.asmLevel);
    syncSliderVars();
  }

  dom.voiceToggle.disabled = !connected;
  dom.voiceToggle.checked = state.voiceMode;

  const showNa = getActiveInquiredType() === NcAsmInquiredType.DUAL_SEAMLESS_NA;
  dom.naSection.hidden = !showNa;
  dom.naToggle.disabled = !connected;
  dom.naToggle.checked = state.noiseAdaptive;
  dom.naSensitivityRow.dataset.inactive = String(!connected || !state.noiseAdaptive);

  for (const btn of dom.naSensitivityButtons) {
    btn.disabled = !connected || !state.noiseAdaptive;
    btn.setAttribute(
      'aria-checked',
      String(Number(btn.dataset.sensitivity) === state.noiseAdaptiveSensitivity)
    );
  }

  // ── Sound Tab: EQ & Audio Quality ──
  const eqSupported = supportsT1(
    FunctionTypeTable1.PRESET_EQ,
    FunctionTypeTable1.PRESET_EQ_NON_CUSTOMIZABLE,
    FunctionTypeTable1.PRESET_EQ_AND_ULT_MODE,
    FunctionTypeTable1.PRESET_EQ_AND_ERRORCODE
  );
  dom.eqSection.hidden = connected && !eqSupported;
  renderEqControls();

  const dseeSupported = supportsT1(
    FunctionTypeTable1.UPSCALING_AUTO_OFF,
    FunctionTypeTable1.UPSCALING_AUTO_OFF_WITH_DISABLE_REASON
  );
  const connModeSupported = supportsT1(
    FunctionTypeTable1.CONNECTION_MODE,
    FunctionTypeTable1.CONNECTION_MODE_WITH_LDAC_STATUS
  );
  dom.audioQualitySection.hidden = connected && !dseeSupported && !connModeSupported;
  dom.dseeRow.hidden = connected && !dseeSupported;
  dom.connModeRow.hidden = connected && !connModeSupported;
  dom.connModeDivider.hidden = dom.dseeRow.hidden || dom.connModeRow.hidden;

  dom.dseeToggle.disabled = !connected;
  dom.dseeToggle.checked = state.audio.dseeEnabled;
  for (const btn of dom.priorModeButtons) {
    btn.disabled = !connected;
    btn.setAttribute('aria-checked', String(Number(btn.dataset.priorMode) === state.audio.priorMode));
  }

  // ── Devices Tab ──
  const periSupported = supportsT2(
    FunctionTypeTable2.PAIRING_DEVICE_MANAGEMENT_CLASSIC_BT,
    FunctionTypeTable2.PAIRING_DEVICE_MANAGEMENT_WITH_COD_CLASSIC_BT,
    FunctionTypeTable2.PAIRING_DEVICE_MANAGEMENT_WITH_COD_CLASSIC_LE
  );
  dom.multipointSection.hidden = connected && !periSupported;
  dom.devicesListSection.hidden = connected && !periSupported;
  dom.devicesUnsupported.hidden = !connected || periSupported;

  dom.multipointToggle.disabled = !connected;
  dom.multipointToggle.checked = state.peripheral.multipointEnabled;
  dom.pairingModeBtn.disabled = !connected;
  dom.pairingModeBtn.textContent = state.peripheral.pairingMode ? 'Exit Pairing' : 'Pair New';
  dom.pairingModeSubtitle.textContent = state.peripheral.pairingMode
    ? 'Headphones are currently discoverable for pairing'
    : 'Make headphones discoverable to pair a new device';
  dom.refreshDevicesBtn.disabled = !connected;
  renderDevicesList();

  // ── Controls Tab ──
  const assignSupported = supportsT1(
    FunctionTypeTable1.ASSIGNABLE_SETTING,
    FunctionTypeTable1.ASSIGNABLE_SETTING_WITH_LIMITATION
  );
  const eartipSupported = supportsT1(
    FunctionTypeTable1.WEARING_STATUS_DETECTOR,
    FunctionTypeTable1.EARPIECE_SELECTION
  );
  dom.assignableSection.hidden = connected && !assignSupported;
  dom.eartipSection.hidden = connected && !eartipSupported;
  dom.controlsUnsupported.hidden = !connected || assignSupported || eartipSupported;

  renderAssignableControls();

  dom.eartipStartBtn.disabled = !connected || state.eartip.running;
  dom.eartipCancelBtn.hidden = !state.eartip.running;
  dom.eartipCancelBtn.disabled = !connected;
  dom.eartipStatus.textContent = state.eartip.statusText;
  dom.eartipLeftResult.dataset.result = state.eartip.left || 'idle';
  dom.eartipLeftResult.textContent =
    state.eartip.left === 'good'
      ? 'Airtight'
      : state.eartip.left === 'poor'
        ? 'Air leak detected'
        : '—';
  dom.eartipRightResult.dataset.result = state.eartip.right || 'idle';
  dom.eartipRightResult.textContent =
    state.eartip.right === 'good'
      ? 'Airtight'
      : state.eartip.right === 'poor'
        ? 'Air leak detected'
        : '—';

  // ── System Tab ──
  const stcSupported = supportsT1(
    FunctionTypeTable1.SMART_TALKING_MODE_TYPE1,
    FunctionTypeTable1.SMART_TALKING_MODE_TYPE2
  );
  dom.speakToChatSection.hidden = connected && !stcSupported;
  dom.stcToggle.disabled = !connected;
  dom.stcToggle.checked = state.speakToChat.enabled;
  dom.stcDetails.dataset.inactive = String(!connected || !state.speakToChat.enabled);
  for (const btn of dom.stcSensButtons) {
    btn.disabled = !connected || !state.speakToChat.enabled;
    btn.setAttribute(
      'aria-checked',
      String(Number(btn.dataset.stcSens) === state.speakToChat.sensitivity)
    );
  }
  for (const btn of dom.stcTimeButtons) {
    btn.disabled = !connected || !state.speakToChat.enabled;
    btn.setAttribute(
      'aria-checked',
      String(Number(btn.dataset.stcTime) === state.speakToChat.modeOutTime)
    );
  }

  const wearSupported = supportsT1(FunctionTypeTable1.PLAYBACK_CONTROL_BY_WEARING);
  const apoSupported = supportsT1(
    FunctionTypeTable1.AUTO_POWER_OFF,
    FunctionTypeTable1.AUTO_POWER_OFF_WITH_WEARING_DETECTION
  );
  dom.wearPowerSection.hidden = connected && !wearSupported && !apoSupported;
  dom.wearRow.hidden = connected && !wearSupported;
  dom.apoRow.hidden = connected && !apoSupported;
  dom.apoDivider.hidden = dom.wearRow.hidden || dom.apoRow.hidden;
  dom.wearToggle.disabled = !connected;
  dom.wearToggle.checked = state.wearDetection;
  dom.autoPowerOffSelect.disabled = !connected;
  dom.autoPowerOffSelect.value = String(state.autoPowerOff.activeElement);

  const vgSupported = supportsT2(
    FunctionTypeTable2.VOICE_GUIDANCE_ONLY_ON_OFF,
    FunctionTypeTable2.VOICE_GUIDANCE_LANG,
    FunctionTypeTable2.VOICE_GUIDANCE_MTK_NO_LANG,
    FunctionTypeTable2.VOICE_GUIDANCE_MTK_LANG,
    FunctionTypeTable2.VOICE_GUIDANCE_MTK_LANG_VOL,
    FunctionTypeTable2.VOICE_GUIDANCE_VOL_5_STEPS
  );
  dom.voiceGuidanceSection.hidden = connected && !vgSupported;
  dom.vgToggle.disabled = !connected;
  dom.vgToggle.checked = state.voiceGuidance.enabled;
  dom.vgVolumeRow.hidden = !state.voiceGuidance.hasVolume;
  dom.vgVolumeSlider.disabled = !connected || !state.voiceGuidance.enabled;
  dom.vgVolumeSlider.value = String(state.voiceGuidance.volume);
  setRangeVars(dom.vgVolumeSlider);
  dom.vgVolumeValue.textContent =
    state.voiceGuidance.volume > 0
      ? `+${state.voiceGuidance.volume}`
      : String(state.voiceGuidance.volume);

  const powerOffSupported = supportsT1(FunctionTypeTable1.POWER_OFF);
  dom.powerOffSection.hidden = connected && !powerOffSupported;
  dom.powerOffBtn.disabled = !connected;

  // Debug buttons
  dom.refreshStateBtn.disabled = !connected;
  dom.handshakeBtn.disabled = !connected;

  renderDebugStats();
}

function onDisconnected() {
  state.connection = 'disconnected';
  state.detectedType = null;
  state.mode = null;
  state.txSeq = 0;
  state.rxSeq = null;
  state.rfcommUuid = null;
  state.isDraggingSlider = false;
  state.isDraggingEq = false;
  state.fwVersion = null;
  state.series = null;
  state.color = null;
  state.supportedT1.clear();
  state.supportedT2.clear();
  state.hasT1SupportList = false;
  state.hasT2SupportList = false;
  state.battery = { lr: null, cradle: null, single: null };
  state.codec = null;
  state.peripheral.devices = [];
  state.eartip.running = false;
  renderUI();
}

/* ── Event Listeners & Auto-Connect ───────────────────────────────────────── */

function loadAutoConnectPref() {
  try {
    const saved = localStorage.getItem(AUTO_CONNECT_STORAGE_KEY);
    return saved === null ? true : saved === 'true';
  } catch {
    return true;
  }
}

function saveAutoConnectPref(enabled) {
  try {
    localStorage.setItem(AUTO_CONNECT_STORAGE_KEY, String(enabled));
  } catch {
    // ignore storage errors
  }
}

function isMatchingSonyPort(port) {
  const info = typeof port?.getInfo === 'function' ? port.getInfo() : {};
  const uuid = info.bluetoothServiceClassId?.toLowerCase();
  if (!uuid) return true;
  return ALLOWED_SERVICE_CLASS_IDS.includes(uuid);
}

async function findAuthorizedSonyPort() {
  if (!('serial' in navigator)) return null;
  const ports = await navigator.serial.getPorts();
  if (!ports.length) return null;

  for (const targetUuid of ALLOWED_SERVICE_CLASS_IDS) {
    const match = ports.find(
      (p) => p.getInfo?.().bluetoothServiceClassId?.toLowerCase() === targetUuid
    );
    if (match) return match;
  }

  return ports[0];
}

async function connectToPort(existingPort = null, { silent = false } = {}) {
  if (state.connection !== 'disconnected') return;

  state.connection = 'connecting';
  renderUI();

  try {
    await session.connect(existingPort);
    state.connection = 'connected';
    state.manualDisconnect = false;
    appendLog('SYS', existingPort ? 'RFCOMM port opened (auto-connect)' : 'RFCOMM port opened');
    renderUI();
    await runHandshake();
  } catch (err) {
    state.connection = 'disconnected';
    if (silent) {
      appendLog('SYS', `Auto-connect unavailable: ${err.message}`);
    } else if (err.name !== 'NotFoundError') {
      appendLog('ERR', `Connect failed: ${err.message}`);
    }
    renderUI();
  }
}

async function tryAutoConnect() {
  if (!state.autoConnect || state.manualDisconnect || state.connection !== 'disconnected') {
    return;
  }
  if (!window.isSecureContext || !('serial' in navigator)) {
    return;
  }

  try {
    const port = await findAuthorizedSonyPort();
    if (port) {
      appendLog('SYS', 'Found previously authorized port; auto-connecting…');
      await connectToPort(port, { silent: true });
    }
  } catch (err) {
    appendLog('SYS', `Auto-connect check failed: ${err.message}`);
  }
}

// Tabs
for (const btn of dom.tabButtons) {
  btn.addEventListener('click', () => {
    state.activeTab = btn.dataset.tab;
    renderUI();
  });
}

// Connect / Disconnect
dom.connectBtn.addEventListener('click', async () => {
  if (state.connection === 'connected') {
    state.manualDisconnect = true;
    appendLog('SYS', 'Disconnecting…');
    await session.disconnect();
    return;
  }

  state.manualDisconnect = false;
  await connectToPort(null, { silent: false });
});

dom.autoConnectToggle.addEventListener('change', () => {
  state.autoConnect = dom.autoConnectToggle.checked;
  saveAutoConnectPref(state.autoConnect);
  appendLog('SYS', `Auto-connect ${state.autoConnect ? 'enabled' : 'disabled'}`);
  if (state.autoConnect && !state.manualDisconnect && state.connection === 'disconnected') {
    tryAutoConnect();
  }
});

if ('serial' in navigator) {
  navigator.serial.addEventListener('connect', (event) => {
    if (!state.autoConnect || state.manualDisconnect || state.connection !== 'disconnected') {
      return;
    }
    const port = event.target;
    if (port && isMatchingSonyPort(port)) {
      appendLog('SYS', 'Authorized Bluetooth port reconnected; auto-connecting…');
      connectToPort(port, { silent: true });
    }
  });
}

// ANC / ASM Listeners
for (const btn of dom.modeButtons) {
  btn.addEventListener('click', () => {
    if (!session.isConnected) return;
    state.mode = btn.dataset.mode;
    renderUI();
    sendCurrentNcAsmState({ underChanging: false });
  });
}

let sliderThrottleTimer = null;
let lastSliderSendAt = 0;

dom.asmSlider.addEventListener('input', () => {
  state.isDraggingSlider = true;
  state.asmLevel = Number(dom.asmSlider.value);
  if (state.mode !== 'asm') {
    state.mode = 'asm';
  }
  syncSliderVars();
  renderUI();

  const now = performance.now();
  const elapsed = now - lastSliderSendAt;
  if (elapsed >= SLIDER_THROTTLE_MS) {
    lastSliderSendAt = now;
    clearTimeout(sliderThrottleTimer);
    sliderThrottleTimer = null;
    sendCurrentNcAsmState({ underChanging: true });
  } else if (!sliderThrottleTimer) {
    sliderThrottleTimer = setTimeout(() => {
      sliderThrottleTimer = null;
      lastSliderSendAt = performance.now();
      if (state.isDraggingSlider) {
        sendCurrentNcAsmState({ underChanging: true });
      }
    }, SLIDER_THROTTLE_MS - elapsed);
  }
});

dom.asmSlider.addEventListener('change', () => {
  clearTimeout(sliderThrottleTimer);
  sliderThrottleTimer = null;
  state.isDraggingSlider = false;
  state.asmLevel = Number(dom.asmSlider.value);
  state.mode = 'asm';
  syncSliderVars();
  renderUI();
  sendCurrentNcAsmState({ underChanging: false });
});

dom.voiceToggle.addEventListener('change', () => {
  if (!session.isConnected) return;
  state.voiceMode = dom.voiceToggle.checked;
  if (state.mode !== 'asm') {
    state.mode = 'asm';
  }
  renderUI();
  sendCurrentNcAsmState({ underChanging: false });
});

dom.naToggle.addEventListener('change', () => {
  if (!session.isConnected) return;
  state.noiseAdaptive = dom.naToggle.checked;
  if (state.mode !== 'asm') {
    state.mode = 'asm';
  }
  renderUI();
  sendCurrentNcAsmState({ underChanging: false });
});

for (const btn of dom.naSensitivityButtons) {
  btn.addEventListener('click', () => {
    if (!session.isConnected) return;
    state.noiseAdaptiveSensitivity = Number(btn.dataset.sensitivity);
    renderUI();
    sendCurrentNcAsmState({ underChanging: false });
  });
}

// EQ Listeners
dom.eqPresetSelect.addEventListener('change', () => {
  selectEqPreset(Number(dom.eqPresetSelect.value));
});

dom.eqClearBassSlider.addEventListener('input', () => {
  const idx = Number(dom.eqClearBassSlider.dataset.bandIndex);
  if (Number.isNaN(idx)) return;
  setRangeVars(dom.eqClearBassSlider);
  const s = Number(dom.eqClearBassSlider.value);
  dom.eqClearBassValue.textContent = formatEqDb(s, state.eq.levelSteps || 21);
  onEqBandChange(idx, s, false);
});

dom.eqClearBassSlider.addEventListener('change', () => {
  const idx = Number(dom.eqClearBassSlider.dataset.bandIndex);
  if (Number.isNaN(idx)) return;
  onEqBandChange(idx, Number(dom.eqClearBassSlider.value), true);
});

// Audio Quality Listeners
dom.dseeToggle.addEventListener('change', () => {
  if (!session.isConnected) return;
  state.audio.dseeEnabled = dom.dseeToggle.checked;
  session
    .sendMdrCommand(buildSetUpscalingPayload(state.audio.dseeEnabled, state.audio.dseeInquiredType))
    .catch((err) => appendLog('ERR', `Failed to set DSEE: ${err.message}`));
});

for (const btn of dom.priorModeButtons) {
  btn.addEventListener('click', () => {
    if (!session.isConnected) return;
    state.audio.priorMode = Number(btn.dataset.priorMode);
    renderUI();
    session
      .sendMdrCommand(
        buildSetConnectionModePayload(state.audio.priorMode, state.audio.connInquiredType)
      )
      .catch((err) => appendLog('ERR', `Failed to set connection quality: ${err.message}`));
  });
}

// Multipoint / Peripheral Listeners
dom.multipointToggle.addEventListener('change', () => {
  if (!session.isConnected) return;
  state.peripheral.multipointEnabled = dom.multipointToggle.checked;
  session
    .sendTable2Command(
      buildSetPeripheralStatusPayload({
        inquiredType: state.peripheral.inquiredType,
        bluetoothMode: state.peripheral.pairingMode
          ? PeripheralBluetoothMode.INQUIRY_SCAN_MODE
          : PeripheralBluetoothMode.NORMAL_MODE,
        enabled: state.peripheral.multipointEnabled,
      })
    )
    .catch((err) => appendLog('ERR', `Failed to toggle multipoint: ${err.message}`));
});

dom.pairingModeBtn.addEventListener('click', () => {
  if (!session.isConnected) return;
  const nextPairing = !state.peripheral.pairingMode;
  state.peripheral.pairingMode = nextPairing;
  renderUI();
  session
    .sendTable2Command(
      buildSetPeripheralStatusPayload({
        inquiredType: state.peripheral.inquiredType,
        bluetoothMode: nextPairing
          ? PeripheralBluetoothMode.INQUIRY_SCAN_MODE
          : PeripheralBluetoothMode.NORMAL_MODE,
        enabled: state.peripheral.multipointEnabled,
      })
    )
    .catch((err) => appendLog('ERR', `Failed to toggle pairing mode: ${err.message}`));
});

dom.refreshDevicesBtn.addEventListener('click', async () => {
  if (!session.isConnected) return;
  await safeSend(
    buildGetPeripheralStatusPayload(state.peripheral.inquiredType),
    DataType.DATA_MDR_NO2
  );
  await safeSend(
    buildGetPeripheralParamPayload(state.peripheral.inquiredType),
    DataType.DATA_MDR_NO2
  );
});

// Assignable Settings: Disable Voice Assistant & Re-apply Listener
dom.assignableDisableVaBtn?.addEventListener('click', async () => {
  if (!session.isConnected || !state.assignable.rejectedPresets) return;
  const targetPresets = state.assignable.rejectedPresets.slice();
  state.assignable.rejectedPresets = null;
  state.assignable.notice = 'Disabling Voice Assistant and applying touch assignment…';
  renderAssignableControls();

  try {
    const waitVaOff = session.waitForFrame(
      (f) =>
        f.dataType === DataType.DATA_MDR &&
        f.payload?.[0] === Command.SYSTEM_NTFY_PARAM &&
        f.payload?.[1] === SystemInquiredType.VOICE_ASSISTANT_SETTINGS,
      700
    );
    await session.sendMdrCommand(buildSetVoiceAssistantPayload(VoiceAssistant.NO_FUNCTION));
    await waitVaOff;
    state.voiceAssistant = VoiceAssistant.NO_FUNCTION;
    state.assignable.presets = targetPresets;
    state.assignable.pendingPresets = targetPresets.slice();
    await session.sendMdrCommand(
      buildSetAssignableParamPayload(targetPresets, state.assignable.inquiredType)
    );
  } catch (err) {
    state.assignable.notice = `Failed to disable Voice Assistant: ${err.message}`;
    renderAssignableControls();
  }
});

// Eartip Fit Test Listeners
dom.eartipStartBtn.addEventListener('click', async () => {
  if (!session.isConnected) return;
  state.eartip.running = true;
  state.eartip.left = null;
  state.eartip.right = null;
  state.eartip.statusText = 'Entering fit test mode and starting acoustic measurement…';
  renderUI();

  try {
    const waitModeIn = session.waitForFrame(
      (f) =>
        f.dataType === DataType.DATA_MDR &&
        f.payload?.[0] === Command.SYSTEM_NTFY_STATUS &&
        f.payload?.[1] === SystemInquiredType.WEARING_STATUS_DETECTOR,
      1200
    );
    await session.sendMdrCommand(buildSetEarpieceModePayload(true, 1));
    const modeFrame = await waitModeIn;
    if (modeFrame) {
      const modeStatus = parseEarpieceModeStatusPayload(modeFrame.payload);
      if (modeStatus && (!modeStatus.modeIn || modeStatus.resultCode !== EarpieceModeResultCode.NO_ERROR)) {
        state.eartip.running = false;
        state.eartip.statusText =
          'Could not enter fit test mode. Ensure both earbuds are worn in your ears and no call is active.';
        renderUI();
        return;
      }
    }
    await session.sendMdrCommand(
      buildSetEarpieceOperationPayload({
        operation: EarpieceOperation.DETECTION_START,
        index: 0,
        series: EarpieceSeries.POLYURETHANE,
        size: EarpieceSize.NOT_DETERMINED,
      })
    );
  } catch (err) {
    state.eartip.running = false;
    state.eartip.statusText = `Failed to start fit test: ${err.message}`;
    renderUI();
  }
});

dom.eartipCancelBtn.addEventListener('click', async () => {
  if (!session.isConnected) return;
  state.eartip.running = false;
  state.eartip.statusText = 'Cancelling fit test…';
  renderUI();

  try {
    await session.sendMdrCommand(
      buildSetEarpieceOperationPayload({
        operation: EarpieceOperation.DETECTION_CANCEL,
        index: 0,
        series: EarpieceSeries.POLYURETHANE,
        size: EarpieceSize.NOT_DETERMINED,
      })
    );
    await session.sendMdrCommand(buildSetEarpieceModePayload(false, 1));
    state.eartip.statusText = 'Fit test cancelled.';
  } catch (err) {
    state.eartip.statusText = `Cancel error: ${err.message}`;
  }
  renderUI();
});

// Speak-to-Chat Listeners
dom.stcToggle.addEventListener('change', () => {
  if (!session.isConnected) return;
  state.speakToChat.enabled = dom.stcToggle.checked;
  renderUI();
  session
    .sendMdrCommand(
      buildSetSpeakToChatParamPayload({
        inquiredType: state.speakToChat.inquiredType,
        enabled: state.speakToChat.enabled,
        preview: false,
      })
    )
    .catch((err) => appendLog('ERR', `Failed to set Speak-to-Chat: ${err.message}`));
});

for (const btn of dom.stcSensButtons) {
  btn.addEventListener('click', () => {
    if (!session.isConnected) return;
    state.speakToChat.sensitivity = Number(btn.dataset.stcSens);
    renderUI();
    session
      .sendMdrCommand(
        buildSetSpeakToChatExtParamPayload({
          inquiredType: state.speakToChat.inquiredType,
          sensitivity: state.speakToChat.sensitivity,
          modeOutTime: state.speakToChat.modeOutTime,
          voiceFocus: state.speakToChat.voiceFocus,
        })
      )
      .catch((err) => appendLog('ERR', `Failed to set Speak-to-Chat sensitivity: ${err.message}`));
  });
}

for (const btn of dom.stcTimeButtons) {
  btn.addEventListener('click', () => {
    if (!session.isConnected) return;
    state.speakToChat.modeOutTime = Number(btn.dataset.stcTime);
    renderUI();
    session
      .sendMdrCommand(
        buildSetSpeakToChatExtParamPayload({
          inquiredType: state.speakToChat.inquiredType,
          sensitivity: state.speakToChat.sensitivity,
          modeOutTime: state.speakToChat.modeOutTime,
          voiceFocus: state.speakToChat.voiceFocus,
        })
      )
      .catch((err) => appendLog('ERR', `Failed to set Speak-to-Chat timeout: ${err.message}`));
  });
}

// Wear Detection & Auto Power Off Listeners
dom.wearToggle.addEventListener('change', () => {
  if (!session.isConnected) return;
  state.wearDetection = dom.wearToggle.checked;
  session
    .sendMdrCommand(buildSetWearDetectionPayload(state.wearDetection))
    .catch((err) => appendLog('ERR', `Failed to set wear detection: ${err.message}`));
});

dom.autoPowerOffSelect.addEventListener('change', () => {
  if (!session.isConnected) return;
  const activeElement = Number(dom.autoPowerOffSelect.value);
  if (activeElement !== AutoPowerOffElement.DISABLE) {
    state.autoPowerOff.lastActiveElement = activeElement;
  }
  state.autoPowerOff.activeElement = activeElement;
  session
    .sendMdrCommand(
      buildSetAutoPowerOffPayload({
        inquiredType: state.autoPowerOff.inquiredType,
        activeElement,
        lastActiveElement: state.autoPowerOff.lastActiveElement,
      })
    )
    .catch((err) => appendLog('ERR', `Failed to set Auto Power Off: ${err.message}`));
});

// Voice Guidance Listeners
dom.vgToggle.addEventListener('change', () => {
  if (!session.isConnected) return;
  state.voiceGuidance.enabled = dom.vgToggle.checked;
  renderUI();
  session
    .sendTable2Command(
      buildSetVoiceGuidanceOnOffPayload(
        state.voiceGuidance.enabled,
        state.voiceGuidance.onOffInquiredType
      )
    )
    .catch((err) => appendLog('ERR', `Failed to set Voice Guidance: ${err.message}`));
});

dom.vgVolumeSlider.addEventListener('input', () => {
  setRangeVars(dom.vgVolumeSlider);
  const v = Number(dom.vgVolumeSlider.value);
  dom.vgVolumeValue.textContent = v > 0 ? `+${v}` : String(v);
});

dom.vgVolumeSlider.addEventListener('change', () => {
  if (!session.isConnected) return;
  state.voiceGuidance.volume = Number(dom.vgVolumeSlider.value);
  renderUI();
  session
    .sendTable2Command(
      buildSetVoiceGuidanceVolumePayload(
        state.voiceGuidance.volume,
        state.voiceGuidance.volumeInquiredType
      )
    )
    .catch((err) => appendLog('ERR', `Failed to set Voice Guidance volume: ${err.message}`));
});

// Power Off Listener
dom.powerOffBtn.addEventListener('click', () => {
  if (!session.isConnected) return;
  if (!window.confirm('Power off the connected Sony headphones now?')) return;
  session
    .sendMdrCommand(buildPowerOffPayload())
    .catch((err) => appendLog('ERR', `Power Off command failed: ${err.message}`));
});

// Debug Listeners
dom.inquiredTypeSelect.addEventListener('change', () => {
  const val = dom.inquiredTypeSelect.value;
  state.manualTypeOverride = val === 'auto' ? null : Number(val);
  appendLog(
    'SYS',
    state.manualTypeOverride == null
      ? 'NcAsmInquiredType set to Auto-detect'
      : `NcAsmInquiredType overridden to ${hexByte(state.manualTypeOverride)}`
  );
  renderUI();
  if (session.isConnected) {
    queryCurrentState();
  }
});

dom.refreshStateBtn.addEventListener('click', () => {
  queryAllSupportedStates();
});

dom.handshakeBtn.addEventListener('click', () => {
  if (!state.manualTypeOverride) {
    state.detectedType = null;
  }
  runHandshake();
});

dom.clearLogBtn.addEventListener('click', clearLog);

/* ── PWA Registration & Install Prompt ────────────────────────────────────── */

let deferredInstallPrompt = null;

function initPwa() {
  if (window.isSecureContext && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
        // Ignore registration errors in restricted contexts
      });
    });
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    if (dom.installAppBtn) {
      dom.installAppBtn.hidden = false;
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    if (dom.installAppBtn) {
      dom.installAppBtn.hidden = true;
    }
  });

  dom.installAppBtn?.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    dom.installAppBtn.hidden = true;
    try {
      await promptEvent.prompt();
      await promptEvent.userChoice;
    } catch {
      // Ignore user dismissal / prompt errors
    }
  });
}

/* ── Boot ─────────────────────────────────────────────────────────────────── */

initPwa();
state.autoConnect = loadAutoConnectPref();
dom.autoConnectToggle.checked = state.autoConnect;
syncSliderVars();
const supported = checkCompatibility();
renderUI();
if (supported) {
  tryAutoConnect();
}
