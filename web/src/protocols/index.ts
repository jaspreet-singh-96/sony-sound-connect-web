import type { ProtocolRegistry } from '../core/protocolRegistry.ts';
import { sonyTandemV1Protocol } from './sony-tandem-v1/driver.ts';
import { sonyTandemV2Protocol } from './sony-tandem-v2/driver.ts';

/**
 * Register all built-in device protocols with the given ProtocolRegistry.
 * To add support for a new device protocol, implement a driver under web/src/protocols/<id>/
 * extending BaseDeviceAdapter and register its descriptor here.
 */
export function registerDefaultProtocols(registry: ProtocolRegistry): ProtocolRegistry {
  registry.register(sonyTandemV2Protocol);
  registry.register(sonyTandemV1Protocol);
  return registry;
}
