import {
  ACK_REQUIRED_TYPES,
  ALLOWED_SERVICE_CLASS_IDS,
  Command,
  DataType,
  FrameDecoder,
  NcAsmInquiredType,
  NoiseAdaptiveSensitivity,
  buildGetNcAsmParamPayload,
  buildGetProtocolInfoPayload,
  buildGetSupportFunctionPayload,
  buildSetNcAsmParamPayload,
  describeFrame,
  encodeAckFrame,
  encodeFrame,
  hexByte,
  parseNcAsmParamPayload,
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
  statusPill: document.getElementById('status-pill'),
  statusText: document.getElementById('status-text'),
  protocolBadge: document.getElementById('protocol-badge'),
  connectBtn: document.getElementById('connect-btn'),
  controlsPanel: document.getElementById('controls-panel'),
  modeButtons: Array.from(document.querySelectorAll('[data-mode]')),
  asmControls: document.getElementById('asm-controls'),
  asmSlider: document.getElementById('asm-slider'),
  asmLevelValue: document.getElementById('asm-level-value'),
  voiceToggle: document.getElementById('voice-toggle'),
  naSection: document.getElementById('na-section'),
  naToggle: document.getElementById('na-toggle'),
  naSensitivityRow: document.getElementById('na-sensitivity-row'),
  naSensitivityButtons: Array.from(document.querySelectorAll('[data-sensitivity]')),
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
};

/* ── Application State ────────────────────────────────────────────────────── */

const state = {
  connection: 'disconnected', // 'disconnected' | 'connecting' | 'connected'
  detectedType: null, // 0x17 | 0x19 | 0x16 | null
  manualTypeOverride: null, // number | null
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
  autoConnect: true,
  manualDisconnect: false,
  logCount: 0,
};

function getActiveInquiredType() {
  return state.manualTypeOverride ?? state.detectedType ?? NcAsmInquiredType.DUAL_SEAMLESS;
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
    this.paramWaiters = [];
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
    this.paramWaiters = [];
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
    while (this.paramWaiters.length > 0) {
      const waiter = this.paramWaiters.shift();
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
   * Queue a DATA_MDR command with ACK & retry handling.
   * If coalesceKey is provided, any queued (not yet in-flight) item with the same key is replaced.
   */
  sendMdrCommand(payload, { coalesceKey = null } = {}) {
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
        dataType: DataType.DATA_MDR,
        payload,
        coalesceKey,
        retries: 0,
        resolve,
        reject,
      });

      this._pumpQueue();
    });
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

  waitForNcAsmParam(inquiredType, timeoutMs = 800) {
    return new Promise((resolve) => {
      const waiter = {
        inquiredType,
        resolve,
        timer: setTimeout(() => {
          const idx = this.paramWaiters.indexOf(waiter);
          if (idx !== -1) this.paramWaiters.splice(idx, 1);
          resolve(null);
        }, timeoutMs),
      };
      this.paramWaiters.push(waiter);
    });
  }

  _handleFrame(frame) {
    appendLog('RX', describeFrame(frame), frame.rawFrame);

    if (!frame.valid) {
      return;
    }

    // Incoming ACK for our outbound DATA_MDR packet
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

    if (frame.dataType !== DataType.DATA_MDR && frame.dataType !== DataType.SHOT_MDR) {
      return;
    }

    const payload = frame.payload;
    if (!payload || payload.length === 0) return;

    const opcode = payload[0];
    if (opcode === Command.NCASM_RET_PARAM || opcode === Command.NCASM_NTFY_PARAM) {
      const parsed = parseNcAsmParamPayload(payload);
      if (parsed) {
        // Resolve any active probe waiter
        for (let i = this.paramWaiters.length - 1; i >= 0; i--) {
          const w = this.paramWaiters[i];
          if (w.inquiredType == null || w.inquiredType === parsed.inquiredType) {
            clearTimeout(w.timer);
            this.paramWaiters.splice(i, 1);
            w.resolve(parsed);
          }
        }
        applyDeviceNcAsmState(parsed);
      }
    }
  }
}

const session = new SonyTandemSession();

/* ── Handshake & Auto-Detection ───────────────────────────────────────────── */

async function runHandshake() {
  if (!session.isConnected) return;

  appendLog('SYS', 'Starting handshake (PROTOCOL_INFO → SUPPORT_FUNCTION → NCASM probe)');

  try {
    await session.sendMdrCommand(buildGetProtocolInfoPayload());
  } catch (err) {
    appendLog('ERR', `CONNECT_GET_PROTOCOL_INFO failed: ${err.message}`);
  }

  try {
    await session.sendMdrCommand(buildGetSupportFunctionPayload());
  } catch (err) {
    appendLog('ERR', `CONNECT_GET_SUPPORT_FUNCTION failed: ${err.message}`);
  }

  if (state.manualTypeOverride != null) {
    await queryCurrentState(state.manualTypeOverride);
    return;
  }

  // Probe 0x17 -> 0x19 -> 0x16 until the earbuds reply with NCASM_RET_PARAM
  for (const candidate of PROBE_ORDER) {
    if (!session.isConnected) return;
    if (state.detectedType != null) break;

    const waitPromise = session.waitForNcAsmParam(candidate, 800);
    try {
      await session.sendMdrCommand(buildGetNcAsmParamPayload(candidate));
    } catch {
      continue;
    }
    const result = await waitPromise;
    if (result) {
      appendLog('SYS', `Auto-detected NcAsmInquiredType ${hexByte(result.inquiredType)}`);
      return;
    }
  }

  if (state.detectedType == null) {
    appendLog('SYS', 'Probe did not receive NCASM_RET_PARAM; defaulting to 0x17 (override in Debug panel if needed)');
    renderUI();
  }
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

  // Preserve last known Ambient Sound level & Voice mode when switching to NC/Off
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
    state.noiseAdaptiveSensitivity = parsed.noiseAdaptiveSensitivity ?? NoiseAdaptiveSensitivity.STANDARD;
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

/* ── UI Rendering ─────────────────────────────────────────────────────────── */

function syncSliderVars() {
  const slider = dom.asmSlider;
  slider.style.setProperty('--attr-min', slider.min || '1');
  slider.style.setProperty('--attr-max', slider.max || '20');
  slider.style.setProperty('--control-value', slider.value);
  slider.setAttribute('aria-valuetext', `Level ${slider.value} of 20`);
  dom.asmLevelValue.textContent = slider.value;
}

function renderDebugStats() {
  const activeType = state.manualTypeOverride ?? state.detectedType;
  dom.statType.textContent = activeType != null ? hexByte(activeType) : '—';
  dom.statSeq.textContent = `${state.txSeq} / ${state.rxSeq ?? '—'}`;
  dom.statUuid.textContent = state.rfcommUuid || '—';
}

function renderUI() {
  const connected = state.connection === 'connected';
  const connecting = state.connection === 'connecting';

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

  dom.controlsPanel.dataset.disabled = String(!connected);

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
  queryCurrentState();
});

dom.handshakeBtn.addEventListener('click', () => {
  if (!state.manualTypeOverride) {
    state.detectedType = null;
  }
  runHandshake();
});

dom.clearLogBtn.addEventListener('click', clearLog);

/* ── Boot ─────────────────────────────────────────────────────────────────── */

state.autoConnect = loadAutoConnectPref();
dom.autoConnectToggle.checked = state.autoConnect;
syncSliderVars();
const supported = checkCompatibility();
renderUI();
if (supported) {
  tryAutoConnect();
}
