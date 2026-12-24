import { useCallback, useEffect, useState } from 'react';
import type { DeviceController } from '../core/deviceController.ts';
import type { LogDirection } from '../core/state.ts';

const MAX_LOG_ENTRIES = 300;

export interface PacketLogEntry {
  id: number;
  time: string;
  dir: LogDirection;
  summary: string;
  hex: string | null;
}

function formatTimestamp(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const ms = String(now.getMilliseconds()).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${ms}`;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
}

let nextEntryId = 1;

export function usePacketLog(controller: DeviceController) {
  const [entries, setEntries] = useState<PacketLogEntry[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    return controller.on('log', ({ dir, summary, rawBytes }) => {
      const entry: PacketLogEntry = {
        id: nextEntryId++,
        time: formatTimestamp(),
        dir,
        summary,
        hex: rawBytes && rawBytes.length > 0 ? bytesToHex(rawBytes) : null,
      };
      setEntries((prev) => {
        const next = [...prev, entry];
        return next.length > MAX_LOG_ENTRIES ? next.slice(next.length - MAX_LOG_ENTRIES) : next;
      });
      setTotalCount((c) => c + 1);
    });
  }, [controller]);

  const clear = useCallback(() => {
    setEntries([]);
    setTotalCount(0);
    setCleared(true);
  }, []);

  return { entries, totalCount, cleared, clear };
}
