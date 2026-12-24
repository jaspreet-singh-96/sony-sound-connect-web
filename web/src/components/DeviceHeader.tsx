import type { ConnectionStatus, DeviceInfoState } from '../core/state.ts';
import { Button } from './ui/Button.tsx';

export interface DeviceHeaderProps {
  connection: ConnectionStatus;
  info: DeviceInfoState;
  disabled: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
}

export function DeviceHeader({
  connection,
  info,
  disabled,
  onConnect,
  onDisconnect,
}: DeviceHeaderProps) {
  const connected = connection === 'connected';
  const connecting = connection === 'connecting';

  const statusText = connected
    ? 'Connected'
    : connecting
      ? 'Connecting…'
      : 'Disconnected';

  const pillClass = connected
    ? 'bg-success/15 text-[#6ee78f] border-success/30'
    : connecting
      ? 'bg-warning/14 text-[#ffe666] border-warning/30'
      : 'bg-white/4 text-gray-400 border-white/9';

  const dotClass = connected
    ? 'bg-success shadow-[0_0_8px_rgba(48,209,88,0.7)]'
    : connecting
      ? 'bg-warning'
      : 'bg-gray-500';

  return (
    <header className="flex items-center justify-between gap-3.5 px-4 py-4 sm:px-[22px] sm:py-5 border-b border-white/9 bg-gradient-to-b from-white/[0.025] to-transparent">
      <div className="flex items-center gap-3.5 min-w-0">
        <div
          className="w-11 h-11 rounded-[13px] bg-surface-elevated border border-white/16 grid place-items-center text-gray-100 shrink-0"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-[22px] h-[22px]"
          >
            <path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" />
          </svg>
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h1 className="m-0 text-[17px] font-semibold tracking-[-0.02em] text-gray-100">
              {info.modelName || 'Headphones'}
            </h1>
            {connected && info.fwVersion && (
              <span className="inline-flex items-center px-[7px] py-[1px] rounded-full font-mono text-[11px] font-medium text-gray-400 bg-white/4 border border-white/9">
                FW {info.fwVersion}
              </span>
            )}
          </div>

          <div className="flex items-center flex-wrap gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 px-[9px] py-[2px] rounded-full text-[12px] font-medium border ${pillClass}`}
            >
              <span className={`w-[7px] h-[7px] rounded-full ${dotClass}`} aria-hidden="true" />
              <span>{statusText}</span>
            </span>

            {connected && info.protocolBadge && (
              <span className="inline-flex items-center px-2 py-[2px] rounded-full font-mono text-[11px] font-medium text-[#7cc0ff] bg-accent/16 border border-accent/28">
                {info.protocolBadge}
              </span>
            )}

            {connected && info.series && (
              <span className="inline-flex items-center px-[7px] py-[1px] rounded-full font-mono text-[11px] font-medium text-gray-400 bg-white/4 border border-white/9">
                {info.series} · {info.color}
              </span>
            )}
          </div>
        </div>
      </div>

      <Button
        variant={connected ? 'disconnect' : 'primary'}
        disabled={connecting || disabled}
        onClick={connected ? onDisconnect : onConnect}
      >
        {connected ? 'Disconnect' : connecting ? 'Connecting…' : 'Connect'}
      </Button>
    </header>
  );
}
