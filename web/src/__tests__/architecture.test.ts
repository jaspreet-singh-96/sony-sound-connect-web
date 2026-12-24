import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';

import { EventEmitter } from '../core/events.ts';
import {
  AutoAmbientSensitivity,
  AutoPowerOffMode,
  ChargingStatus,
  ConnectionQualityMode,
  DeviceCommands,
  SpeakToChatSensitivity,
  SpeakToChatTimeout,
} from '../core/state.ts';
import type { DeviceDriver, DriverContext, Transport, TransportMetadata } from '../core/types.ts';
import { ProtocolRegistry } from '../core/protocolRegistry.ts';
import { DeviceController } from '../core/deviceController.ts';
import { registerDefaultProtocols } from '../protocols/index.ts';
import {
  Command,
  CommandTable2,
  DataType,
  FrameDecoder,
  RFCOMM_UUID_V1,
  RFCOMM_UUID_V2,
  SonyTandemV2Driver,
  TandemSession,
  encodeAckFrame,
  encodeFrame,
  toHex,
  type DecodedFrame,
} from '../protocols/sony-tandem-v2/index.ts';
import { SonyTandemV1Driver } from '../protocols/sony-tandem-v1/index.ts';
import type { StorageLike } from '../core/devicePresetStore.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_ROOT = path.resolve(__dirname, '..');

function fromHex(hex: string): Uint8Array {
  const clean = hex.replace(/\s+/g, '');
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

interface MockTransportEvents {
  data: [Uint8Array];
  disconnect: [];
  error: [unknown];
}

class MockTransport extends EventEmitter<MockTransportEvents> implements Transport {
  private _metadata: TransportMetadata;
  _onWrite: ((chunk: Uint8Array, transport: MockTransport) => void) | null;
  isConnected = false;
  writtenChunks: Uint8Array[] = [];
  authorizedDevices: Array<{ id: string; serviceClassId: string }> = [];
  lastConnectOptions: { existingDevice?: unknown; serviceClassIds?: string[] } | null = null;

  constructor({
    bluetoothServiceClassId = RFCOMM_UUID_V2,
    onWrite = null,
    authorizedDevices = [],
  }: {
    bluetoothServiceClassId?: string;
    onWrite?: ((chunk: Uint8Array, transport: MockTransport) => void) | null;
    authorizedDevices?: Array<{ id: string; serviceClassId: string }>;
  } = {}) {
    super();
    this._metadata = {
      transportType: 'serial',
      bluetoothServiceClassId,
      portInfo: { bluetoothServiceClassId },
    };
    this._onWrite = onWrite;
    this.authorizedDevices = authorizedDevices;
  }

  isSupported(): boolean {
    return true;
  }

  getMetadata(): TransportMetadata {
    return { ...this._metadata };
  }

  async findAuthorizedDevice(serviceClassIds: string[] = []): Promise<unknown | null> {
    if (this.authorizedDevices.length === 0) return null;
    for (const target of serviceClassIds) {
      const match = this.authorizedDevices.find(
        (d) => d.serviceClassId.toLowerCase() === target.toLowerCase()
      );
      if (match) return match;
    }
    return null;
  }

  async connect(options?: { existingDevice?: unknown; serviceClassIds?: string[] }): Promise<void> {
    this.lastConnectOptions = options ?? null;
    if (options?.existingDevice && typeof options.existingDevice === 'object') {
      const dev = options.existingDevice as { serviceClassId?: string };
      if (dev.serviceClassId) {
        this._metadata = {
          transportType: 'serial',
          bluetoothServiceClassId: dev.serviceClassId,
          portInfo: { bluetoothServiceClassId: dev.serviceClassId },
        };
      }
    } else if (options?.serviceClassIds && options.serviceClassIds.length === 1) {
      this._metadata = {
        transportType: 'serial',
        bluetoothServiceClassId: options.serviceClassIds[0],
        portInfo: { bluetoothServiceClassId: options.serviceClassIds[0] },
      };
    }
    this.isConnected = true;
  }

  async disconnect(): Promise<void> {
    if (!this.isConnected) return;
    this.isConnected = false;
    this.emit('disconnect');
  }

  async write(bytes: Uint8Array | ArrayLike<number>): Promise<void> {
    if (!this.isConnected) throw new Error('MockTransport not connected');
    const copy = new Uint8Array(bytes);
    this.writtenChunks.push(copy);
    if (this._onWrite) {
      this._onWrite(copy, this);
    }
  }

  receive(bytes: Uint8Array | ArrayLike<number>): void {
    this.emit('data', bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
  }
}

function createMockSonyDevice(
  transport: MockTransport,
  responder: (frame: DecodedFrame) => Array<{ dataType?: number; payload: Uint8Array }>
) {
  let deviceTxSeq = 0;
  const receivedFrames: DecodedFrame[] = [];
  const decoder = new FrameDecoder((frame) => {
    if (!frame.valid || frame.dataType === undefined || frame.seqNo === undefined) return;
    receivedFrames.push(frame);

    if (frame.dataType === DataType.ACK) {
      return;
    }

    const ack = encodeAckFrame(frame.seqNo ^ 1);
    queueMicrotask(() => {
      if (!transport.isConnected) return;
      transport.receive(ack);

      const replies = responder(frame) || [];
      for (const reply of replies) {
        const dt = reply.dataType ?? frame.dataType!;
        const wire = encodeFrame(dt, deviceTxSeq, reply.payload);
        deviceTxSeq ^= 1;
        transport.receive(wire);
      }
    });
  });

  transport._onWrite = (chunk) => decoder.feed(chunk);
  return { receivedFrames };
}

function collectTsFiles(dir: string): Array<{ file: string; content: string }> {
  const results: Array<{ file: string; content: string }> = [];
  if (!fs.existsSync(dir)) return results;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      results.push({
        file: path.relative(SRC_ROOT, full),
        content: fs.readFileSync(full, 'utf8'),
      });
    }
  }
  return results;
}

describe('Layered architecture & integration', () => {
  test('TandemSession handles ACK sequence toggling and coalescing over MockTransport', async () => {
    const sentPayloads: Array<{ seq: number; hex: string }> = [];
    const transport = new MockTransport();
    await transport.connect();

    const decoder = new FrameDecoder((frame) => {
      if (
        frame.valid &&
        frame.dataType === DataType.DATA_MDR &&
        frame.seqNo !== undefined &&
        frame.payload
      ) {
        sentPayloads.push({ seq: frame.seqNo, hex: toHex(frame.payload) });
        const seq = frame.seqNo;
        setTimeout(() => {
          if (transport.isConnected) {
            transport.receive(encodeAckFrame(seq ^ 1));
          }
        }, 15);
      }
    });
    transport._onWrite = (chunk) => decoder.feed(chunk);

    const session = new TandemSession(transport, { ackTimeoutMs: 200, maxRetries: 2 });

    const p1 = session.sendMdrCommand(fromHex('68 17 00 01 01 00 05'), { coalesceKey: 'drag' });
    const p2 = session.sendMdrCommand(fromHex('68 17 00 01 01 00 0A'), { coalesceKey: 'drag' });
    const p3 = session.sendMdrCommand(fromHex('68 17 00 01 01 00 0F'), { coalesceKey: 'drag' });

    const [r1, r2, r3] = await Promise.all([p1, p2, p3]);
    expect(r1).toBe(true);
    expect(r2).toBe(false);
    expect(r3).toBe(true);

    expect(sentPayloads).toEqual([
      { seq: 0, hex: '68 17 00 01 01 00 05' },
      { seq: 1, hex: '68 17 00 01 01 00 0F' },
    ]);

    session.detach();
  });

  test('SonyTandemV2Driver + DeviceController end-to-end handshake, canonical state, immutable snapshots, and commands', async () => {
    const transport = new MockTransport({ bluetoothServiceClassId: RFCOMM_UUID_V2 });
    const macAscii = Array.from(new TextEncoder().encode('AA:BB:CC:DD:EE:FF'));

    const mockDevice = createMockSonyDevice(transport, (frame) => {
      const p = frame.payload;
      if (!p || p.length === 0) return [];

      if (frame.dataType === DataType.DATA_MDR) {
        if (p[0] === Command.CONNECT_GET_DEVICE_INFO && p[1] === 0x01) {
          return [{ payload: fromHex('05 01 0A 57 46 2D 31 30 30 30 58 4D 35') }];
        }
        if (p[0] === Command.CONNECT_GET_DEVICE_INFO && p[1] === 0x02) {
          return [{ payload: fromHex('05 02 05 36 2E 31 2E 30') }];
        }
        if (p[0] === Command.CONNECT_GET_DEVICE_INFO && p[1] === 0x03) {
          return [{ payload: fromHex('05 03 30 01') }];
        }
        if (p[0] === Command.CONNECT_GET_SUPPORT_FUNCTION) {
          return [
            {
              payload: fromHex(
                '07 00 0B 12 00 21 00 22 00 23 00 25 00 50 00 6D 00 E1 00 E2 00 F1 00 FC 00'
              ),
            },
          ];
        }
        if (p[0] === Command.POWER_GET_STATUS && p[1] === 0x01) {
          return [{ payload: fromHex('23 01 55 00 5A 01') }];
        }
        if (p[0] === Command.POWER_GET_STATUS && p[1] === 0x02) {
          return [{ payload: fromHex('23 02 46 03') }];
        }
        if (p[0] === Command.COMMON_GET_STATUS && p[1] === 0x02) {
          return [{ payload: fromHex('13 02 10') }];
        }
        if (p[0] === Command.NCASM_GET_PARAM && p[1] === 0x19) {
          return [{ payload: fromHex('67 19 01 01 01 01 0C 01 01') }];
        }
        if (p[0] === Command.EQEBB_GET_CAPABILITY) {
          return [{ payload: fromHex('51 00 06 15 02 00 00 10 00') }];
        }
        if (p[0] === Command.EQEBB_GET_EXTENDED_INFO) {
          return [{ payload: fromHex('5B 00 02 10 00 01 01 01 90') }];
        }
        if (p[0] === Command.EQEBB_GET_PARAM) {
          return [{ payload: fromHex('57 00 10 02 0A 0C') }];
        }
        if (p[0] === Command.AUDIO_GET_PARAM && p[1] === 0x01) {
          return [{ payload: fromHex('E7 01 01') }];
        }
        if (p[0] === Command.AUDIO_GET_PARAM && p[1] === 0x00) {
          return [{ payload: fromHex('E7 00 00') }];
        }
        if (p[0] === Command.SYSTEM_GET_PARAM && p[1] === 0x0c) {
          return [{ payload: fromHex('F7 0C 00 01') }];
        }
        if (p[0] === Command.SYSTEM_GET_EXT_PARAM && p[1] === 0x0c) {
          return [{ payload: fromHex('FB 0C 01 00') }];
        }
        if (p[0] === Command.SYSTEM_GET_PARAM && p[1] === 0x01) {
          return [{ payload: fromHex('F7 01 00') }];
        }
        if (p[0] === Command.POWER_GET_PARAM && p[1] === 0x05) {
          return [{ payload: fromHex('27 05 10 10') }];
        }
      }

      if (frame.dataType === DataType.DATA_MDR_NO2) {
        if (p[0] === CommandTable2.CONNECT_GET_SUPPORT_FUNCTION) {
          return [{ payload: fromHex('07 00 03 31 00 32 00 43 00') }];
        }
        if (p[0] === CommandTable2.PERI_GET_STATUS) {
          return [{ payload: fromHex('33 02 00 00') }];
        }
        if (p[0] === CommandTable2.PERI_GET_PARAM) {
          return [
            {
              payload: new Uint8Array([
                CommandTable2.PERI_RET_PARAM,
                0x02,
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
              ]),
            },
          ];
        }
        if (p[0] === CommandTable2.VOICE_GUIDANCE_GET_PARAM && p[1] === 0x21) {
          return [{ payload: fromHex('47 21 FE') }];
        }
      }

      return [];
    });

    const registry = new ProtocolRegistry();
    registry.register({
      id: 'sony-tandem-v2',
      name: 'Sony Tandem V2',
      transportType: 'serial',
      priority: 100,
      serialServiceClassIds: [RFCOMM_UUID_V2],
      createDriver: () => new SonyTandemV2Driver({ waitTimeoutMs: 100, probeTimeoutMs: 100 }),
    });

    const controller = new DeviceController({ transport, registry });
    const initialSnap = controller.getSnapshot();
    const ok = await controller.connect();
    expect(ok).toBe(true);

    const connectedSnap = controller.getSnapshot();
    expect(connectedSnap).not.toBe(initialSnap);

    const { device, capabilities } = connectedSnap;

    expect(device.info.modelName).toBe('WF-1000XM5');
    expect(device.info.fwVersion).toBe('6.1.0');
    expect(device.info.series).toBe('Premium');
    expect(device.info.color).toBe('Black');
    expect(device.info.protocolBadge).toBe('V2 · 0x19');
    expect(device.codec?.label).toBe('LDAC');
    expect(device.battery.lr?.leftLevel).toBe(85);
    expect(device.battery.lr?.leftCharging).toBe(ChargingStatus.NOT_CHARGING);
    expect(device.battery.lr?.rightCharging).toBe(ChargingStatus.CHARGING);
    expect(device.battery.cradle?.charging).toBe(ChargingStatus.CHARGED);

    expect(device.anc.mode).toBe('asm');
    expect(device.anc.asmLevel).toBe(12);
    expect(device.anc.voiceMode).toBe(true);
    expect(device.anc.autoAmbient).toBe(true);
    expect(device.anc.autoAmbientSensitivity).toBe(AutoAmbientSensitivity.HIGH);

    expect(device.eq.presets).toHaveLength(2);
    expect(device.eq.bands[0].isClearBass).toBe(true);
    expect(device.audio.dseeEnabled).toBe(true);
    expect(device.audio.connectionQuality).toBe(ConnectionQualityMode.SOUND_QUALITY);
    expect(device.speakToChat.enabled).toBe(true);
    expect(device.speakToChat.sensitivity).toBe(SpeakToChatSensitivity.HIGH);
    expect(device.speakToChat.timeout).toBe(SpeakToChatTimeout.SHORT);
    expect(device.wearDetection).toBe(true);
    expect(device.autoPowerOff.mode).toBe(AutoPowerOffMode.WHEN_REMOVED);
    expect(device.peripheral.devices).toHaveLength(1);
    expect(device.peripheral.devices[0].name).toBe('Mac');
    expect(device.voiceGuidance.volume).toBe(-2);

    expect(capabilities.autoAmbient).toBe(true);
    expect(capabilities.equalizer).toBe(true);
    expect(capabilities.multipoint).toBe(true);
    expect(capabilities.sourceSwitch).toBe(true);
    expect(capabilities.voiceGuidanceVolume).toBe(true);
    expect(capabilities.touchControls).toBe(false);

    mockDevice.receivedFrames.length = 0;

    await controller.execute(DeviceCommands.SET_CONNECTION_QUALITY, {
      mode: ConnectionQualityMode.STABLE_CONNECTION,
    });
    await controller.execute(DeviceCommands.SET_AUTO_POWER_OFF, {
      mode: AutoPowerOffMode.MIN_30,
    });
    await controller.execute(DeviceCommands.SET_VOICE_GUIDANCE_VOLUME, { volume: 1 });

    const dataPayloads = mockDevice.receivedFrames
      .filter((f) => f.dataType !== DataType.ACK && f.payload)
      .map((f) => ({ dt: f.dataType, hex: toHex(f.payload!) }));

    expect(dataPayloads).toEqual([
      { dt: DataType.DATA_MDR, hex: 'E8 00 01' },
      { dt: DataType.DATA_MDR, hex: '28 05 01 01' },
      { dt: DataType.DATA_MDR_NO2, hex: '48 21 01' },
    ]);

    await controller.setDebugOption('ncAsmInquiredType', '0x17');
    expect(controller.getSnapshot().capabilities.autoAmbient).toBe(false);
    expect(controller.getSnapshot().device.info.protocolBadge).toBe('V2 · 0x17');

    await controller.disconnect();
    expect(controller.getSnapshot().connection).toBe('disconnected');
    expect(controller.getSnapshot().device.info.modelName).toBe('Headphones');
  });

  test('Multi-protocol extensibility: registering a second device protocol works without modifying core or Sony driver', async () => {
    const ACME_UUID = '11111111-2222-3333-4444-555555555555';

    class AcmeAudioDriver implements DeviceDriver {
      private transport: Transport | null = null;
      private context: DriverContext | null = null;
      private _unsub: (() => void) | null = null;

      attach(transport: Transport, context: DriverContext): void {
        this.transport = transport;
        this.context = context;
        this._unsub = transport.on('data', (chunk) => {
          if (chunk[0] === 0xa1) {
            context.updateState((s) => {
              s.info.modelName = 'Acme Studio Pro';
              s.info.protocolBadge = 'ACME v1';
              s.anc.mode = chunk[1] === 1 ? 'nc' : 'off';
            });
          }
        });
      }

      detach(): void {
        this._unsub?.();
      }

      async initialize(): Promise<void> {
        this.context?.updateCapabilities({
          resolved: true,
          anc: true,
          ambientSound: false,
          equalizer: false,
          multipoint: false,
        });
        await this.transport?.write(new Uint8Array([0xa0, 0x00]));
      }

      async execute(command: string, params: Record<string, unknown> = {}): Promise<void> {
        if (command === DeviceCommands.SET_ANC) {
          const mode = params.mode as 'nc' | 'asm' | 'off';
          const byte = mode === 'nc' ? 0x01 : 0x00;
          this.context?.updateState((s) => {
            s.anc.mode = mode;
          });
          await this.transport?.write(new Uint8Array([0xa2, byte]));
        }
      }
    }

    const registry = registerDefaultProtocols(new ProtocolRegistry());
    registry.register({
      id: 'acme-audio-v1',
      name: 'Acme Audio v1',
      transportType: 'serial',
      priority: 50,
      serialServiceClassIds: [ACME_UUID],
      createDriver: () => new AcmeAudioDriver(),
    });

    const allUuids = registry.getSerialServiceClassIds();
    expect(allUuids).toContain(RFCOMM_UUID_V2);
    expect(allUuids).toContain(ACME_UUID);

    const transport = new MockTransport({
      bluetoothServiceClassId: ACME_UUID,
      onWrite: (chunk, t) => {
        if (chunk[0] === 0xa0) {
          t.receive(new Uint8Array([0xa1, 0x01]));
        }
      },
    });

    const controller = new DeviceController({ transport, registry });
    const connected = await controller.connect();
    expect(connected).toBe(true);
    expect(controller.getSnapshot().activeProtocol?.id).toBe('acme-audio-v1');
    expect(controller.getSnapshot().device.info.modelName).toBe('Acme Studio Pro');
    expect(controller.getSnapshot().device.anc.mode).toBe('nc');
    expect(controller.getSnapshot().capabilities.equalizer).toBe(false);

    await controller.execute(DeviceCommands.SET_ANC, { mode: 'off' });
    expect(Array.from(transport.writtenChunks[transport.writtenChunks.length - 1])).toEqual([
      0xa2, 0x00,
    ]);

    await controller.disconnect();
  });

  test('SonyTandemV1Driver handshake, 8-byte V1 NCASM, and schema-driven features', async () => {
    const transport = new MockTransport({ bluetoothServiceClassId: RFCOMM_UUID_V1 });

    const mockDevice = createMockSonyDevice(transport, (frame) => {
      const p = frame.payload;
      if (!p || p.length === 0 || frame.dataType !== DataType.DATA_MDR) return [];

      if (p[0] === Command.CONNECT_GET_DEVICE_INFO && p[1] === 0x01) {
        // "WH-1000XM3"
        const nameBytes = Array.from(new TextEncoder().encode('WH-1000XM3'));
        return [{ payload: new Uint8Array([0x05, 0x01, nameBytes.length, ...nameBytes]) }];
      }
      if (p[0] === Command.CONNECT_GET_DEVICE_INFO && p[1] === 0x02) {
        const fwBytes = Array.from(new TextEncoder().encode('4.5.2'));
        return [{ payload: new Uint8Array([0x05, 0x02, fwBytes.length, ...fwBytes]) }];
      }
      if (p[0] === Command.CONNECT_GET_SUPPORT_FUNCTION) {
        // CODEC(0x12), BATTERY(0x20), POWER_OFF(0x23), AUTO_POWER_OFF(0x24), PRESET_EQ(0x50), CONNECTION_MODE(0xE1), UPSCALING(0xE2)
        return [{ payload: fromHex('07 00 07 12 00 20 00 23 00 24 00 50 00 E1 00 E2 00') }];
      }
      if (p[0] === Command.NCASM_GET_PARAM && p[1] === 0x02) {
        // V1: ASM ON, level 14, VOICE
        return [{ payload: fromHex('67 02 11 02 00 01 01 0E') }];
      }
      if (p[0] === Command.POWER_GET_STATUS && p[1] === 0x00) {
        return [{ payload: fromHex('23 00 50 00') }];
      }
      if (p[0] === Command.COMMON_GET_STATUS && p[1] === 0x02) {
        return [{ payload: fromHex('13 02 10') }];
      }
      if (p[0] === Command.AUDIO_GET_PARAM && p[1] === 0x01) {
        return [{ payload: fromHex('E7 01 01') }];
      }
      if (p[0] === Command.AUDIO_GET_PARAM && p[1] === 0x00) {
        return [{ payload: fromHex('E7 00 00') }];
      }
      if (p[0] === Command.POWER_GET_PARAM && p[1] === 0x04) {
        return [{ payload: fromHex('27 04 01 01') }];
      }
      return [];
    });

    const registry = new ProtocolRegistry();
    registry.register({
      id: 'sony-tandem-v1',
      name: 'Sony Tandem V1',
      vendor: 'Sony',
      transportType: 'serial',
      priority: 90,
      serialServiceClassIds: [RFCOMM_UUID_V1],
      createDriver: () => new SonyTandemV1Driver({ waitTimeoutMs: 100 }),
    });

    const controller = new DeviceController({ transport, registry });
    const ok = await controller.connect();
    expect(ok).toBe(true);

    const snap = controller.getSnapshot();
    expect(snap.activeProtocol?.id).toBe('sony-tandem-v1');
    expect(snap.device.info.modelName).toBe('WH-1000XM3');
    expect(snap.device.info.fwVersion).toBe('4.5.2');
    expect(snap.device.info.protocolBadge).toBe('V1 · 0x02');
    expect(snap.device.battery.single?.level).toBe(80);
    expect(snap.device.codec?.label).toBe('LDAC');
    expect(snap.device.anc.mode).toBe('asm');
    expect(snap.device.anc.asmLevel).toBe(14);
    expect(snap.device.anc.voiceMode).toBe(true);
    expect(snap.capabilities.multipoint).toBe(false);
    expect(snap.capabilities.autoAmbient).toBe(false);

    // Feature schema emitted by BaseDeviceAdapter
    const soundIds = snap.device.features.filter((c) => c.tab === 'sound').map((c) => c.id);
    const systemIds = snap.device.features.filter((c) => c.tab === 'system').map((c) => c.id);
    expect(soundIds).toEqual(['sound-anc', 'sound-audio-quality']);
    expect(systemIds).toEqual(['system-wear-power', 'system-power-off']);

    mockDevice.receivedFrames.length = 0;
    await controller.execute(DeviceCommands.SET_ANC, { mode: 'nc' });
    const sent = mockDevice.receivedFrames
      .filter((f) => f.dataType === DataType.DATA_MDR && f.payload)
      .map((f) => toHex(f.payload!));
    expect(sent).toEqual(['68 02 01 02 02 01 01 00']);

    await controller.disconnect();
  });

  test('Saved device presets & smart auto-connect branching (0 vs 1 vs 2+ saved devices)', async () => {
    const storeMap = new Map<string, string>();
    const memoryStorage: StorageLike = {
      getItem: (k) => storeMap.get(k) ?? null,
      setItem: (k, v) => {
        storeMap.set(k, v);
      },
    };

    const defaultReg = registerDefaultProtocols(new ProtocolRegistry());
    expect(defaultReg.listModels().some((m) => m.id === 'sony-wf-1000xm5')).toBe(true);
    expect(defaultReg.listModels().some((m) => m.id === 'sony-wh-1000xm3')).toBe(true);

    // Use fast-timeout drivers in a test registry so handshake completes quickly without real hardware
    const registry = new ProtocolRegistry();
    for (const desc of defaultReg.list()) {
      registry.register({
        ...desc,
        createDriver: () =>
          desc.id === 'sony-tandem-v2'
            ? new SonyTandemV2Driver({
                waitTimeoutMs: 10,
                probeTimeoutMs: 10,
                sessionOptions: { ackTimeoutMs: 10, maxRetries: 0 },
              })
            : new SonyTandemV1Driver({
                waitTimeoutMs: 10,
                sessionOptions: { ackTimeoutMs: 10, maxRetries: 0 },
              }),
      });
    }

    // Case 1: 0 saved devices -> tryAutoConnect does not connect
    const t0 = new MockTransport({
      bluetoothServiceClassId: RFCOMM_UUID_V2,
      authorizedDevices: [{ id: 'port-v2', serviceClassId: RFCOMM_UUID_V2 }],
    });
    createMockSonyDevice(t0, () => []);
    const c0 = new DeviceController({ transport: t0, registry, storage: memoryStorage });
    await c0.tryAutoConnect();
    expect(c0.isConnected).toBe(false);
    expect(c0.getSnapshot().savedDevices).toHaveLength(0);

    // First-time connectForModel saves a preset
    const connectedFirst = await c0.connectForModel('sony-wf-1000xm5');
    expect(connectedFirst).toBe(true);
    expect(t0.lastConnectOptions?.serviceClassIds).toEqual([RFCOMM_UUID_V2]);
    expect(c0.getSnapshot().savedDevices).toHaveLength(1);
    expect(c0.getSnapshot().savedDevices[0]).toMatchObject({
      id: 'sony-tandem-v2:sony-wf-1000xm5',
      name: 'WF-1000XM5',
      protocolId: 'sony-tandem-v2',
      serviceClassId: RFCOMM_UUID_V2,
    });
    await c0.disconnect();

    // Case 2: 1 saved device -> tryAutoConnect skips card selection and connects directly
    const t1 = new MockTransport({
      bluetoothServiceClassId: RFCOMM_UUID_V2,
      authorizedDevices: [{ id: 'port-v2', serviceClassId: RFCOMM_UUID_V2 }],
    });
    createMockSonyDevice(t1, () => []);
    const c1 = new DeviceController({ transport: t1, registry, storage: memoryStorage });
    await c1.tryAutoConnect();
    expect(c1.isConnected).toBe(true);
    expect(c1.getSnapshot().activeProtocol?.id).toBe('sony-tandem-v2');
    await c1.disconnect();

    // Save a second device (Tandem V1)
    const tAdd = new MockTransport({ bluetoothServiceClassId: RFCOMM_UUID_V1 });
    createMockSonyDevice(tAdd, () => []);
    const cAdd = new DeviceController({ transport: tAdd, registry, storage: memoryStorage });
    await cAdd.connectForModel('sony-wh-1000xm3');
    expect(cAdd.getSnapshot().savedDevices).toHaveLength(2);
    await cAdd.disconnect();

    // Case 3: 2+ saved devices -> tryAutoConnect does NOT auto-connect; clicking preset connects directly
    const t2 = new MockTransport({
      bluetoothServiceClassId: RFCOMM_UUID_V1,
      authorizedDevices: [
        { id: 'port-v2', serviceClassId: RFCOMM_UUID_V2 },
        { id: 'port-v1', serviceClassId: RFCOMM_UUID_V1 },
      ],
    });
    createMockSonyDevice(t2, () => []);
    const c2 = new DeviceController({ transport: t2, registry, storage: memoryStorage });
    await c2.tryAutoConnect();
    expect(c2.isConnected).toBe(false);

    const presetOk = await c2.connectToPreset('sony-tandem-v1:sony-wh-1000xm3');
    expect(presetOk).toBe(true);
    expect(c2.getSnapshot().activeProtocol?.id).toBe('sony-tandem-v1');
    expect(t2.lastConnectOptions?.existingDevice).toEqual({
      id: 'port-v1',
      serviceClassId: RFCOMM_UUID_V1,
    });

    await c2.disconnect();
    c2.removeSavedDevice('sony-tandem-v1:sony-wh-1000xm3');
    expect(c2.getSnapshot().savedDevices).toHaveLength(1);
  });

  test('Architectural boundary check: UI, Hooks, Core, and Transports have zero protocol coupling', () => {
    for (const { file, content } of [
      ...collectTsFiles(path.join(SRC_ROOT, 'components')),
      ...collectTsFiles(path.join(SRC_ROOT, 'hooks')),
    ]) {
      expect(content, `${file} must not import protocols or transports`).not.toMatch(
        /from\s+['"][^'"]*(protocols|transports)/
      );
    }

    for (const { file, content } of collectTsFiles(path.join(SRC_ROOT, 'core'))) {
      expect(content, `${file} must not import protocols, transports, components, or hooks`).not.toMatch(
        /from\s+['"][^'"]*(protocols|transports|components|hooks)/
      );
    }

    for (const { file, content } of collectTsFiles(path.join(SRC_ROOT, 'transports'))) {
      expect(content, `${file} must not import protocols, components, or hooks`).not.toMatch(
        /from\s+['"][^'"]*(protocols|components|hooks)/
      );
    }
  });
});
