import {
  DeviceCommands,
  type DeviceCapabilities,
  type DeviceCommand,
  type PeripheralState,
} from '../../core/state.ts';
import { Button } from '../ui/Button.tsx';
import { ToggleSwitch } from '../ui/ToggleSwitch.tsx';

export interface DevicesTabProps {
  connected: boolean;
  peripheral: PeripheralState;
  capabilities: DeviceCapabilities;
  onCommand: (command: DeviceCommand, params?: Record<string, unknown>) => void;
}

export function DevicesTab({
  connected,
  peripheral,
  capabilities,
  onCommand,
}: DevicesTabProps) {
  if (connected && !capabilities.multipoint) {
    return (
      <div id="panel-devices" role="tabpanel" aria-labelledby="tab-devices" className="flex flex-col gap-4">
        <div className="bg-white/4 border border-white/9 rounded-[14px] px-4 py-[18px] text-[13px] text-gray-400 text-center">
          Multipoint device management is not advertised by this device.
        </div>
      </div>
    );
  }

  return (
    <div id="panel-devices" role="tabpanel" aria-labelledby="tab-devices" className="flex flex-col gap-4">
      <div className="bg-white/4 border border-white/9 rounded-[14px] p-4 flex flex-col gap-4">
        <ToggleSwitch
          title="Multipoint Connection"
          subtitle="Connect to 2 Bluetooth devices simultaneously"
          checked={peripheral.multipointEnabled}
          disabled={!connected}
          onChange={(enabled) => onCommand(DeviceCommands.SET_MULTIPOINT, { enabled })}
        />

        <div className="h-px bg-white/9" />

        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-[14px] font-medium text-gray-100">Pairing Mode</span>
            <span className="text-[12px] text-gray-400">
              {peripheral.pairingMode
                ? 'Headphones are currently discoverable for pairing'
                : 'Make headphones discoverable to pair a new device'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              disabled={!connected}
              onClick={() =>
                onCommand(DeviceCommands.SET_PAIRING_MODE, { enabled: !peripheral.pairingMode })
              }
            >
              {peripheral.pairingMode ? 'Exit Pairing' : 'Pair New'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={!connected}
              onClick={() => onCommand(DeviceCommands.REFRESH_PERIPHERALS)}
            >
              Refresh
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <div className="text-[12px] font-semibold tracking-[0.02em] text-gray-400">
          Paired &amp; Connected Devices
        </div>
        <div className="flex flex-col gap-2">
          {!connected ? (
            <div className="text-[12px] text-gray-500 text-center py-2.5 px-2">
              Connect to view paired and connected Bluetooth devices.
            </div>
          ) : peripheral.devices.length === 0 ? (
            <div className="text-[12px] text-gray-500 text-center py-2.5 px-2">
              No paired devices reported.
            </div>
          ) : (
            peripheral.devices.map((dev) => {
              const isActive =
                dev.connected &&
                dev.connectedIndex === peripheral.activeIndex &&
                peripheral.activeIndex > 0;

              const badgeClass = isActive
                ? 'bg-accent/16 text-[#7cc0ff] border-accent/35'
                : dev.connected
                  ? 'bg-success/15 text-[#6ee78f] border-success/30'
                  : 'bg-surface-elevated text-gray-400 border-white/9';

              return (
                <div
                  key={dev.mac}
                  className={`flex items-center justify-between gap-3 px-3.5 py-3 border rounded-[12px] ${
                    isActive
                      ? 'border-accent/45 bg-accent/8'
                      : 'border-white/9 bg-white/4'
                  }`}
                >
                  <div className="min-w-0 flex flex-col gap-[3px]">
                    <div className="text-[13.5px] font-semibold text-gray-100 truncate">
                      {dev.name}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-mono text-gray-500">
                      <span
                        className={`px-1.5 py-[1px] rounded-full font-sans text-[10.5px] font-semibold border ${badgeClass}`}
                      >
                        {isActive ? 'Active Audio' : dev.connected ? 'Connected' : 'Paired'}
                      </span>
                      <span>{dev.mac}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                    {dev.connected ? (
                      <>
                        {capabilities.sourceSwitch && !isActive && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() =>
                              onCommand(DeviceCommands.SWITCH_AUDIO_SOURCE, { mac: dev.mac })
                            }
                          >
                            Play Here
                          </Button>
                        )}
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            onCommand(DeviceCommands.PERIPHERAL_DISCONNECT, { mac: dev.mac })
                          }
                        >
                          Disconnect
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() =>
                            onCommand(DeviceCommands.PERIPHERAL_CONNECT, { mac: dev.mac })
                          }
                        >
                          Connect
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            if (
                              !window.confirm(
                                `Unpair "${dev.name}" (${dev.mac}) from your headphones?`
                              )
                            ) {
                              return;
                            }
                            onCommand(DeviceCommands.PERIPHERAL_UNPAIR, { mac: dev.mac });
                          }}
                        >
                          Unpair
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
