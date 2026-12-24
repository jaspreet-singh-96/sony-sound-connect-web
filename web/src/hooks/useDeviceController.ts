import { useCallback, useMemo, useSyncExternalStore } from 'react';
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

  const availableModels = useMemo(() => controller.listModels(), [controller]);

  const connect = useCallback(() => controller.connect(null, { silent: false }), [controller]);
  const connectForModel = useCallback(
    (modelId: string) => controller.connectForModel(modelId),
    [controller]
  );
  const connectToPreset = useCallback(
    (presetId: string) => controller.connectToPreset(presetId, { silent: false }),
    [controller]
  );
  const removeSavedDevice = useCallback(
    (presetId: string) => controller.removeSavedDevice(presetId),
    [controller]
  );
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
    availableModels,
    connect,
    connectForModel,
    connectToPreset,
    removeSavedDevice,
    disconnect,
    execute,
    setAutoConnect,
    refreshState,
    rerunHandshake,
    setDebugOption,
  };
}
