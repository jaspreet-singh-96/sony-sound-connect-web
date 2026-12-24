import { useEffect, useRef, useState } from 'react';
import type { LogDirection } from '../core/state.ts';
import type { PacketLogEntry } from '../hooks/usePacketLog.ts';
import { Button } from './ui/Button.tsx';
import { Disclosure } from './ui/Disclosure.tsx';

export interface PacketLogPanelProps {
  entries: PacketLogEntry[];
  totalCount: number;
  cleared: boolean;
  onClear: () => void;
}

const DIR_CLASSES: Record<LogDirection, string> = {
  TX: 'bg-accent/16 text-[#7cc0ff]',
  RX: 'bg-success/15 text-[#6ee78f]',
  SYS: 'bg-warning/14 text-[#ffe666]',
  ERR: 'bg-danger/16 text-[#ff8a82]',
};

export function PacketLogPanel({
  entries,
  totalCount,
  cleared,
  onClear,
}: PacketLogPanelProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stickRef = useRef(true);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !stickRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [entries]);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 36;
  };

  const handleCopy = async () => {
    const el = containerRef.current;
    const text = el?.innerText.trim() ?? '';
    if (!text) return;

    if (timerRef.current) clearTimeout(timerRef.current);
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
    timerRef.current = setTimeout(() => setCopyStatus('idle'), 2000);
  };

  return (
    <Disclosure
      title="Live Packet Log"
      badge={
        <span className="ml-auto font-mono text-[11px] px-[7px] py-[1px] rounded-full bg-surface-elevated border border-white/9 text-gray-400">
          {totalCount}
        </span>
      }
    >
      <div className="flex items-center justify-end gap-2">
        <span className="relative inline-flex items-center gap-1.5">
          <Button variant="secondary" size="sm" onClick={handleCopy}>
            Copy Log
          </Button>
          {copyStatus !== 'idle' && (
            <span
              role="status"
              className={`text-[11px] ${copyStatus === 'copied' ? 'text-[#6ee78f]' : 'text-[#ff8a82]'}`}
            >
              {copyStatus === 'copied' ? 'Copied' : 'Copy failed'}
            </span>
          )}
        </span>
        <Button variant="secondary" size="sm" onClick={onClear}>
          Clear
        </Button>
      </div>

      <div
        ref={containerRef}
        onScroll={handleScroll}
        tabIndex={0}
        aria-label="Live packet log"
        className="bg-[#0a0b0e] border border-white/9 rounded-[10px] px-3 py-2.5 h-[240px] overflow-y-auto font-mono text-[11.5px] leading-[1.5] flex flex-col gap-1.5 focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2"
      >
        {entries.length === 0 ? (
          <div className="text-gray-500 m-auto text-center font-sans text-[12px]">
            {cleared
              ? 'Log cleared. Waiting for protocol frames…'
              : 'Connect to your Sony headphones to inspect TX/RX Tandem frames.'}
          </div>
        ) : (
          entries.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-col gap-0.5 pb-1.5 border-b border-white/5 last:border-b-0 last:pb-0"
            >
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-gray-500">{entry.time}</span>
                <span className={`font-bold px-[5px] rounded-[4px] text-[10px] ${DIR_CLASSES[entry.dir]}`}>
                  {entry.dir}
                </span>
                <span className="text-gray-100 font-medium">{entry.summary}</span>
              </div>
              {entry.hex && <div className="text-gray-400 break-all">{entry.hex}</div>}
            </div>
          ))
        )}
      </div>
    </Disclosure>
  );
}
