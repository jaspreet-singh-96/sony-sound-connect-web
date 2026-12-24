import { CommandTable2, EnableDisable, textDecoder, textEncoder } from '../constants.ts';

export const PeripheralInquiredType = Object.freeze({
  PAIRING_DEVICE_MANAGEMENT_CLASSIC_BT: 0x00,
  SOURCE_SWITCH_CONTROL: 0x01,
  PAIRING_DEVICE_MANAGEMENT_WITH_COD: 0x02,
} as const);

export const ConnectivityActionType = Object.freeze({
  DISCONNECT: 0x00,
  CONNECT: 0x01,
  UNPAIR: 0x02,
} as const);

export const PeripheralBluetoothMode = Object.freeze({
  NORMAL_MODE: 0x00,
  INQUIRY_SCAN_MODE: 0x01,
} as const);

export function buildGetPeripheralStatusPayload(
  inquiredType: number = PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD
): Uint8Array {
  return new Uint8Array([CommandTable2.PERI_GET_STATUS, inquiredType & 0xff]);
}

export interface SetPeripheralStatusOptions {
  inquiredType?: number;
  bluetoothMode?: number;
  enabled?: boolean;
}

export function buildSetPeripheralStatusPayload({
  inquiredType = PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD,
  bluetoothMode = PeripheralBluetoothMode.NORMAL_MODE,
  enabled = true,
}: SetPeripheralStatusOptions): Uint8Array {
  return new Uint8Array([
    CommandTable2.PERI_SET_STATUS,
    inquiredType & 0xff,
    bluetoothMode & 0xff,
    enabled ? EnableDisable.ENABLE : EnableDisable.DISABLE,
  ]);
}

export interface ParsedPeripheralStatus {
  inquiredType: number;
  bluetoothMode: number;
  pairingMode: boolean;
  enabled: boolean;
}

export function parsePeripheralStatusPayload(
  payload: Uint8Array | null | undefined
): ParsedPeripheralStatus | null {
  if (!payload || payload.length < 4) return null;
  const cmd = payload[0];
  if (
    cmd !== CommandTable2.PERI_RET_STATUS &&
    cmd !== CommandTable2.PERI_SET_STATUS &&
    cmd !== CommandTable2.PERI_NTFY_STATUS
  ) {
    return null;
  }
  const inquiredType = payload[1];
  if (
    inquiredType !== PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_CLASSIC_BT &&
    inquiredType !== PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD
  ) {
    return null;
  }
  return {
    inquiredType,
    bluetoothMode: payload[2],
    pairingMode: payload[2] === PeripheralBluetoothMode.INQUIRY_SCAN_MODE,
    enabled: payload[3] === EnableDisable.ENABLE,
  };
}

export function buildGetPeripheralParamPayload(
  inquiredType: number = PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD
): Uint8Array {
  return new Uint8Array([CommandTable2.PERI_GET_PARAM, inquiredType & 0xff]);
}

export interface ParsedPeripheralDevice {
  mac: string;
  connectedIndex: number;
  connected: boolean;
  cod: number;
  name: string;
}

export interface ParsedPeripheralDevices {
  inquiredType: number;
  devices: ParsedPeripheralDevice[];
  activeIndex: number;
}

export function parsePeripheralDevicesPayload(
  payload: Uint8Array | null | undefined
): ParsedPeripheralDevices | null {
  if (!payload || payload.length < 3) return null;
  const cmd = payload[0];
  if (cmd !== CommandTable2.PERI_RET_PARAM && cmd !== CommandTable2.PERI_NTFY_PARAM) {
    return null;
  }
  const inquiredType = payload[1];
  const hasCod = inquiredType === PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD;
  if (
    inquiredType !== PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_CLASSIC_BT &&
    !hasCod
  ) {
    return null;
  }

  const deviceCount = payload[2];
  const devices: ParsedPeripheralDevice[] = [];
  let off = 3;
  for (let i = 0; i < deviceCount; i++) {
    const headerLen = hasCod ? 22 : 19;
    if (off + headerLen > payload.length) break;
    const mac = textDecoder.decode(payload.subarray(off, off + 17));
    const connectedIndex = payload[off + 17];
    let cod = 0xffffff;
    let nameLen: number;
    let nameOff: number;
    if (hasCod) {
      cod = (payload[off + 18] << 16) | (payload[off + 19] << 8) | payload[off + 20];
      nameLen = payload[off + 21];
      nameOff = off + 22;
    } else {
      nameLen = payload[off + 18];
      nameOff = off + 19;
    }
    const name = textDecoder.decode(
      payload.subarray(nameOff, Math.min(payload.length, nameOff + nameLen))
    );
    devices.push({
      mac,
      connectedIndex,
      connected: connectedIndex > 0,
      cod,
      name: name || mac,
    });
    off = nameOff + nameLen;
  }
  const activeIndex = off < payload.length ? payload[off] : 0;
  return { inquiredType, devices, activeIndex };
}

export interface PeripheralActionOptions {
  inquiredType?: number;
  action: number;
  mac: string;
}

export function buildPeripheralActionPayload({
  inquiredType = PeripheralInquiredType.PAIRING_DEVICE_MANAGEMENT_WITH_COD,
  action,
  mac,
}: PeripheralActionOptions): Uint8Array {
  const macBytes = textEncoder.encode(mac);
  if (macBytes.length !== 17) {
    throw new Error(
      `Invalid BT MAC address length: expected 17 ASCII bytes, got ${macBytes.length}`
    );
  }
  const out = new Uint8Array(3 + 17);
  out[0] = CommandTable2.PERI_SET_EXTENDED_PARAM;
  out[1] = inquiredType & 0xff;
  out[2] = action & 0xff;
  out.set(macBytes, 3);
  return out;
}

export function buildSourceSwitchPayload(mac: string): Uint8Array {
  const macBytes = textEncoder.encode(mac);
  if (macBytes.length !== 17) {
    throw new Error(
      `Invalid BT MAC address length: expected 17 ASCII bytes, got ${macBytes.length}`
    );
  }
  const out = new Uint8Array(2 + 17);
  out[0] = CommandTable2.PERI_SET_EXTENDED_PARAM;
  out[1] = PeripheralInquiredType.SOURCE_SWITCH_CONTROL;
  out.set(macBytes, 2);
  return out;
}
