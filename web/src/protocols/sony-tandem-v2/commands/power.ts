import { Command } from '../constants.ts';

export const PowerInquiredType = Object.freeze({
  BATTERY: 0x00,
  LEFT_RIGHT_BATTERY: 0x01,
  CRADLE_BATTERY: 0x02,
  POWER_OFF: 0x03,
  AUTO_POWER_OFF: 0x04,
  AUTO_POWER_OFF_WEARING_DETECTION: 0x05,
  BATTERY_WITH_THRESHOLD: 0x08,
  LR_BATTERY_WITH_THRESHOLD: 0x09,
  CRADLE_BATTERY_WITH_THRESHOLD: 0x0a,
} as const);

export const BatteryChargingStatus = Object.freeze({
  NOT_CHARGING: 0x00,
  CHARGING: 0x01,
  UNKNOWN: 0x02,
  CHARGED: 0x03,
} as const);

export const AutoPowerOffElement = Object.freeze({
  MIN_5: 0x00,
  MIN_30: 0x01,
  MIN_60: 0x02,
  MIN_180: 0x03,
  MIN_15: 0x04,
  WHEN_REMOVED: 0x10,
  DISABLE: 0x11,
} as const);

export const PowerOffSettingValue = Object.freeze({
  USER_POWER_OFF: 0x01,
} as const);

export function buildGetPowerStatusPayload(inquiredType: number): Uint8Array {
  return new Uint8Array([Command.POWER_GET_STATUS, inquiredType & 0xff]);
}

export type ParsedPowerStatus =
  | {
      kind: 'lr';
      inquiredType: number;
      leftLevel: number;
      leftCharging: number;
      rightLevel: number;
      rightCharging: number;
    }
  | {
      kind: 'cradle' | 'single';
      inquiredType: number;
      level: number;
      charging: number;
    };

export function parsePowerStatusPayload(
  payload: Uint8Array | null | undefined
): ParsedPowerStatus | null {
  if (!payload || payload.length < 4) return null;
  const cmd = payload[0];
  if (cmd !== Command.POWER_RET_STATUS && cmd !== Command.POWER_NTFY_STATUS) return null;
  const type = payload[1];

  if (
    type === PowerInquiredType.LEFT_RIGHT_BATTERY ||
    type === PowerInquiredType.LR_BATTERY_WITH_THRESHOLD
  ) {
    if (payload.length < 6) return null;
    return {
      kind: 'lr',
      inquiredType: type,
      leftLevel: payload[2],
      leftCharging: payload[3],
      rightLevel: payload[4],
      rightCharging: payload[5],
    };
  }

  if (
    type === PowerInquiredType.CRADLE_BATTERY ||
    type === PowerInquiredType.CRADLE_BATTERY_WITH_THRESHOLD
  ) {
    return {
      kind: 'cradle',
      inquiredType: type,
      level: payload[2],
      charging: payload[3],
    };
  }

  if (
    type === PowerInquiredType.BATTERY ||
    type === PowerInquiredType.BATTERY_WITH_THRESHOLD
  ) {
    return {
      kind: 'single',
      inquiredType: type,
      level: payload[2],
      charging: payload[3],
    };
  }

  return null;
}

export function buildGetPowerParamPayload(inquiredType: number): Uint8Array {
  return new Uint8Array([Command.POWER_GET_PARAM, inquiredType & 0xff]);
}

export interface SetAutoPowerOffOptions {
  inquiredType?: number;
  activeElement: number;
  lastActiveElement?: number;
}

export function buildSetAutoPowerOffPayload({
  inquiredType = PowerInquiredType.AUTO_POWER_OFF_WEARING_DETECTION,
  activeElement,
  lastActiveElement = AutoPowerOffElement.WHEN_REMOVED,
}: SetAutoPowerOffOptions): Uint8Array {
  const remembered =
    activeElement === AutoPowerOffElement.DISABLE ? lastActiveElement : activeElement;
  return new Uint8Array([
    Command.POWER_SET_PARAM,
    inquiredType & 0xff,
    activeElement & 0xff,
    remembered & 0xff,
  ]);
}

export interface ParsedAutoPowerOff {
  inquiredType: number;
  activeElement: number;
  lastActiveElement: number;
}

export function parseAutoPowerOffPayload(
  payload: Uint8Array | null | undefined
): ParsedAutoPowerOff | null {
  if (!payload || payload.length < 4) return null;
  const cmd = payload[0];
  if (
    cmd !== Command.POWER_RET_PARAM &&
    cmd !== Command.POWER_SET_PARAM &&
    cmd !== Command.POWER_NTFY_PARAM
  ) {
    return null;
  }
  const inquiredType = payload[1];
  if (
    inquiredType !== PowerInquiredType.AUTO_POWER_OFF &&
    inquiredType !== PowerInquiredType.AUTO_POWER_OFF_WEARING_DETECTION
  ) {
    return null;
  }
  return {
    inquiredType,
    activeElement: payload[2],
    lastActiveElement: payload[3],
  };
}

export function buildPowerOffPayload(): Uint8Array {
  return new Uint8Array([
    Command.POWER_SET_PARAM,
    PowerInquiredType.POWER_OFF,
    PowerOffSettingValue.USER_POWER_OFF,
  ]);
}
