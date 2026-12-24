import type { DebugState } from '../core/state.ts';
import { Button } from './ui/Button.tsx';
import { Disclosure } from './ui/Disclosure.tsx';
import { ToggleSwitch } from './ui/ToggleSwitch.tsx';

export interface DebugPanelProps {
  connected: boolean;
  autoConnect: boolean;
  debug: DebugState;
  onAutoConnectChange: (enabled: boolean) => void;
  onDebugOptionChange: (key: string, value: string) => void;
  onRefreshState: () => void;
  onRerunHandshake: () => void;
}

export function DebugPanel({
  connected,
  autoConnect,
  debug,
  onAutoConnectChange,
  onDebugOptionChange,
  onRefreshState,
  onRerunHandshake,
}: DebugPanelProps) {
  const stats = debug.stats.length > 0 ? debug.stats : [{ label: 'Protocol', value: '—' }];

  return (
    <Disclosure title="Debug & Protocol Override">
      <ToggleSwitch
        title="Auto-connect on load & reconnect"
        checked={autoConnect}
        onChange={onAutoConnectChange}
        compactLabel
      />

      {debug.options.map((opt) => {
        if (opt.type !== 'select') return null;
        return (
          <div key={opt.key} className="flex items-center justify-between gap-3">
            <label htmlFor={`debug-opt-${opt.key}`} className="text-[12px] text-gray-400">
              {opt.label}
            </label>
            <select
              id={`debug-opt-${opt.key}`}
              value={opt.value}
              onChange={(e) => onDebugOptionChange(opt.key, e.target.value)}
              className="bg-surface-elevated text-gray-100 border border-white/16 rounded-[8px] px-2.5 py-1.5 text-[12px] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2"
            >
              {opt.choices.map((choice) => (
                <option key={choice.value} value={choice.value}>
                  {choice.label}
                </option>
              ))}
            </select>
          </div>
        );
      })}

      <div className="flex gap-2 flex-wrap">
        <Button variant="secondary" disabled={!connected} onClick={onRefreshState}>
          Query State
        </Button>
        <Button variant="secondary" disabled={!connected} onClick={onRerunHandshake}>
          Re-run Handshake
        </Button>
      </div>

      <dl className="m-0 grid grid-cols-1 sm:grid-cols-3 gap-2 px-3 py-2.5 bg-black/28 border border-white/9 rounded-[10px]">
        {stats.map((stat) => (
          <div key={stat.label}>
            <dt className="text-[11px] text-gray-500 mb-0.5">{stat.label}</dt>
            <dd className="m-0 font-mono text-[11px] text-gray-100 truncate">
              {stat.value || '—'}
            </dd>
          </div>
        ))}
      </dl>
    </Disclosure>
  );
}
