import { useCallback, useSyncExternalStore } from 'react';
import type { DeviceController } from '../core/deviceController.ts';
import type { AppState, DeviceCommand } from '../core/state.ts';

export function useDeviceController(controller: DeviceController) {
  const state: AppState = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot
  );

  const isConnected = state.connection === 'connected';
  const isConnecting = state.connection === 'connecting';

  const connect = useCallback(() => controller.connect(null, { silent: false }), [controller]);
  const disconnect = useCallback(() => controller.disconnect({ manual: true }), [controller]);
  const execute = useCallback(
    (command: DeviceCommand | string, params?: Record<string, unknown>) =>
      controller.execute(command, params),
    [controller]
  );
  const setAutoConnect = useCallback(
    (enabled: boolean) => controller.setAutoConnect(enabled),
    [controller]
  );
  const refreshState = useCallback(() => controller.refreshState(), [controller]);
  const rerunHandshake = useCallback(() => controller.rerunHandshake(), [controller]);
  const setDebugOption = useCallback(
    (key: string, value: string) => controller.setDebugOption(key, value),
    [controller]
  );

  return {
    state,
    isConnected,
    isConnecting,
    connect,
    disconnect,
    execute,
    setAutoConnect,
    refreshState,
    rerunHandshake,
    setDebugOption,
  };
}
