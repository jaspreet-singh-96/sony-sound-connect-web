import {
  ChargingStatus,
  type BatteryState,
  type ChargingStatusValue,
  type CodecState,
} from '../core/state.ts';

export interface TelemetryBarProps {
  connected: boolean;
  battery: BatteryState;
  codec: CodecState | null;
}

function BatteryPill({
  label,
  level,
  charging,
}: {
  label: string;
  level: number | null | undefined;
  charging: ChargingStatusValue;
}) {
  if (level == null || level > 100) return null;
  const isCharging = charging === ChargingStatus.CHARGING;
  const isLow = !isCharging && level <= 20;

  const stateClass = isCharging
    ? 'border-success/35 text-[#6ee78f]'
    : isLow
      ? 'border-danger/40 text-[#ff8a82]'
      : 'border-white/9 text-gray-100';

  return (
    <span
      className={`inline-flex items-center gap-[5px] px-[9px] py-[3px] rounded-full bg-surface-elevated border text-[12px] font-mono ${stateClass}`}
    >
      <span className="text-gray-500 font-semibold">{label}</span>
      <span className="font-semibold">
        {level}%{isCharging ? ' ⚡' : ''}
      </span>
    </span>
  );
}

export function TelemetryBar({ connected, battery, codec }: TelemetryBarProps) {
  if (!connected) return null;

  const hasLr =
    battery.lr != null &&
    ((battery.lr.leftLevel != null && battery.lr.leftLevel <= 100) ||
      (battery.lr.rightLevel != null && battery.lr.rightLevel <= 100));
  const hasSingle =
    !battery.lr && battery.single != null && battery.single.level <= 100;
  const hasCradle = battery.cradle != null && battery.cradle.level <= 100;
  const hasCodec = Boolean(codec && codec.label && codec.label !== '—');

  if (!hasLr && !hasSingle && !hasCradle && !hasCodec) return null;

  return (
    <div
      className="flex items-center justify-between gap-2.5 flex-wrap px-[22px] py-2.5 bg-black/22 border-b border-white/9"
      aria-label="Battery and audio codec status"
    >
      <div className="flex items-center flex-wrap gap-1.5">
        {battery.lr ? (
          <>
            <BatteryPill
              label="L"
              level={battery.lr.leftLevel}
              charging={battery.lr.leftCharging}
            />
            <BatteryPill
              label="R"
              level={battery.lr.rightLevel}
              charging={battery.lr.rightCharging}
            />
          </>
        ) : (
          battery.single && (
            <BatteryPill
              label="Battery"
              level={battery.single.level}
              charging={battery.single.charging}
            />
          )
        )}
        {battery.cradle && (
          <BatteryPill
            label="Case"
            level={battery.cradle.level}
            charging={battery.cradle.charging}
          />
        )}
      </div>

      {hasCodec && codec && (
        <span className="inline-flex items-center px-2.5 py-[3px] rounded-full font-mono text-[11px] font-bold tracking-[0.04em] text-[#7cc0ff] bg-accent/16 border border-accent/30">
          {codec.label}
        </span>
      )}
    </div>
  );
}
