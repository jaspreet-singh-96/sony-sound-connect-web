import {
  DeviceCommands,
  type AssignableState,
  type DeviceCapabilities,
  type DeviceCommand,
  type EartipFitResult,
  type EartipState,
} from '../../core/state.ts';
import { Button } from '../ui/Button.tsx';

export interface ControlsTabProps {
  connected: boolean;
  assignable: AssignableState;
  eartip: EartipState;
  capabilities: DeviceCapabilities;
  onCommand: (command: DeviceCommand, params?: Record<string, unknown>) => void;
}

function FitBadge({ result }: { result: EartipFitResult }) {
  const colorClass =
    result === 'good'
      ? 'text-[#6ee78f]'
      : result === 'poor'
        ? 'text-[#ff8a82]'
        : 'text-gray-400';

  const text =
    result === 'good' ? 'Airtight' : result === 'poor' ? 'Air leak detected' : '—';

  return <span className={`text-[13px] font-semibold ${colorClass}`}>{text}</span>;
}

export function ControlsTab({
  connected,
  assignable,
  eartip,
  capabilities,
  onCommand,
}: ControlsTabProps) {
  const showAssignable = !connected || capabilities.touchControls;
  const showEartip = !connected || capabilities.eartipFitTest;

  if (connected && !capabilities.touchControls && !capabilities.eartipFitTest) {
    return (
      <div id="panel-controls" role="tabpanel" aria-labelledby="tab-controls" className="flex flex-col gap-4">
        <div className="bg-white/4 border border-white/9 rounded-[14px] px-4 py-[18px] text-[13px] text-gray-400 text-center">
          Touch control customization and Eartip Fit Test are not advertised by this device.
        </div>
      </div>
    );
  }

  return (
    <div id="panel-controls" role="tabpanel" aria-labelledby="tab-controls" className="flex flex-col gap-4">
      {showAssignable && (
        <div className="bg-white/4 border border-white/9 rounded-[14px] p-4 flex flex-col gap-4">
          <div className="text-[12px] font-semibold tracking-[0.02em] text-gray-400">
            Touch Sensor / Button Controls
          </div>

          <div className="flex flex-col gap-2.5">
            {assignable.keys.length === 0 ? (
              <div className="text-[12px] text-gray-500 text-center py-2.5 px-2">
                Connect to load customizable touch/button presets.
              </div>
            ) : (
              assignable.keys.map((keyDef, idx) => {
                const keyEnabled = assignable.enabled[idx] !== false;
                const currentPreset = assignable.presets[idx] ?? keyDef.defaultPreset;
                const options =
                  keyDef.presets.length > 0
                    ? keyDef.presets
                    : [{ preset: currentPreset, label: String(currentPreset) }];

                return (
                  <div key={keyDef.key} className="flex items-center justify-between gap-3">
                    <label
                      htmlFor={`assign-key-${idx}`}
                      className="text-[13.5px] font-medium text-gray-100"
                    >
                      {keyDef.label}
                    </label>
                    <select
                      id={`assign-key-${idx}`}
                      disabled={!connected || !keyEnabled}
                      value={String(currentPreset)}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        const nextPresets = assignable.keys.map((k, kIdx) =>
                          kIdx === idx ? val : assignable.presets[kIdx] ?? k.defaultPreset
                        );
                        onCommand(DeviceCommands.SET_TOUCH_CONTROLS, { presets: nextPresets });
                      }}
                      className="bg-surface-elevated text-gray-100 border border-white/16 rounded-[8px] px-2.5 py-1.5 text-[12px] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 disabled:opacity-50"
                    >
                      {options.map((opt) => (
                        <option key={opt.preset} value={String(opt.preset)}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })
            )}
          </div>

          {assignable.notice && (
            <div className="text-[12px] text-gray-500 text-center py-2 px-2">
              {assignable.notice}
            </div>
          )}

          {connected && assignable.canDisableVoiceAssistantToApply && (
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onCommand(DeviceCommands.DISABLE_VA_AND_APPLY_TOUCH)}
              >
                Disable Voice Assistant &amp; Apply
              </Button>
            </div>
          )}
        </div>
      )}

      {showEartip && (
        <div className="bg-white/4 border border-white/9 rounded-[14px] p-4 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-[14px] font-medium text-gray-100">Eartip Fit Test</span>
              <span className="text-[12px] text-gray-400">
                Measure Left &amp; Right ear canal airtightness while wearing both earbuds
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                variant="primary"
                size="sm"
                disabled={!connected || eartip.running}
                onClick={() => onCommand(DeviceCommands.START_EARTIP_FIT_TEST)}
              >
                Start Test
              </Button>
              {eartip.running && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!connected}
                  onClick={() => onCommand(DeviceCommands.CANCEL_EARTIP_FIT_TEST)}
                >
                  Cancel
                </Button>
              )}
            </div>
          </div>

          <div className="text-[12.5px] text-gray-400 bg-black/25 border border-white/9 rounded-[9px] px-3 py-2">
            {eartip.statusText}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1.5 px-3 py-2.5 bg-black/24 border border-white/9 rounded-[10px]">
              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-[0.04em]">
                Left Earbud
              </span>
              <FitBadge result={eartip.left} />
            </div>
            <div className="flex flex-col gap-1.5 px-3 py-2.5 bg-black/24 border border-white/9 rounded-[10px]">
              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-[0.04em]">
                Right Earbud
              </span>
              <FitBadge result={eartip.right} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
