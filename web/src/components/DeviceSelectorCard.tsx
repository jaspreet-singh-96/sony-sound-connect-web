import { useMemo, useState } from 'react';
import type { DeviceModelDefinition, SavedDevicePreset } from '../core/features.ts';
import { Button } from './ui/Button.tsx';

export interface DeviceSelectorCardProps {
  models: DeviceModelDefinition[];
  savedDevices: SavedDevicePreset[];
  connecting: boolean;
  disabled: boolean;
  onSelectModel: (modelId: string) => void;
  onSelectPreset: (presetId: string) => void;
  onRemovePreset: (presetId: string) => void;
}

function formatLastConnected(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

function DeviceIcon({ formFactor }: { formFactor?: string }) {
  if (formFactor === 'earbuds') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-4 h-4 shrink-0"
        aria-hidden="true"
      >
        <circle cx="8" cy="9" r="3" />
        <path d="M8 12v6a1 1 0 0 1-1 1H6" />
        <circle cx="16" cy="9" r="3" />
        <path d="M16 12v6a1 1 0 0 0 1 1h1" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-4 h-4 shrink-0"
      aria-hidden="true"
    >
      <path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" />
    </svg>
  );
}

/**
 * Displays either:
 * 1. Saved Devices card (returning users) — click any saved device to auto-connect.
 * 2. Model Picker card (first-time users or "+ Add Device") — pick Sony Tandem V2 or V1 model before connecting.
 */
export function DeviceSelectorCard({
  models,
  savedDevices,
  connecting,
  disabled,
  onSelectModel,
  onSelectPreset,
  onRemovePreset,
}: DeviceSelectorCardProps) {
  const [addingNew, setAddingNew] = useState(false);
  const [selectedModelId, setSelectedModelId] = useState<string>(models[0]?.id ?? '');

  const showSavedView = savedDevices.length > 0 && !addingNew;

  const groupedModels = useMemo(() => {
    const groups = new Map<string, DeviceModelDefinition[]>();
    for (const model of models) {
      const key = `${model.vendor} · ${model.protocolLabel}`;
      const list = groups.get(key) ?? [];
      list.push(model);
      groups.set(key, list);
    }
    return Array.from(groups.entries());
  }, [models]);

  if (showSavedView) {
    return (
      <section
        className="bg-surface border border-white/9 rounded-[20px] p-4 sm:px-[22px] sm:py-5 shadow-[0_16px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.05)] flex flex-col gap-3.5"
        aria-label="Saved Devices"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="m-0 text-[15px] font-semibold tracking-[-0.015em] text-gray-100">
              Your Devices
            </h2>
            <p className="m-0 mt-0.5 text-[12px] text-gray-400">
              Select a previously connected device to reconnect automatically
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={connecting || disabled}
            onClick={() => setAddingNew(true)}
          >
            + Add Device
          </Button>
        </div>

        <div className="flex flex-col gap-2">
          {savedDevices.map((preset) => (
            <div
              key={preset.id}
              className="group flex items-center justify-between gap-2 bg-white/4 hover:bg-white/[0.07] border border-white/9 hover:border-white/18 rounded-[13px] px-3.5 py-2.5 transition-[background,border-color] duration-150"
            >
              <button
                type="button"
                disabled={connecting || disabled}
                onClick={() => onSelectPreset(preset.id)}
                className="flex-1 min-w-0 flex items-center gap-3 text-left bg-transparent border-0 p-0 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 rounded-[8px]"
              >
                <div className="w-9 h-9 rounded-[10px] bg-surface-elevated border border-white/12 grid place-items-center text-gray-200 shrink-0">
                  <DeviceIcon />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[14px] font-semibold text-gray-100 truncate">
                      {preset.name}
                    </span>
                    <span className="inline-flex items-center px-1.5 py-[1px] rounded-full font-mono text-[10.5px] font-medium text-[#7cc0ff] bg-accent/14 border border-accent/24">
                      {preset.protocolLabel}
                    </span>
                  </div>
                  <div className="text-[11.5px] text-gray-400 mt-0.5">
                    {preset.vendor} · Last connected {formatLastConnected(preset.lastConnectedAt)}
                  </div>
                </div>
                <span className="text-[12px] font-medium text-[#7cc0ff] shrink-0 pr-1">
                  {connecting ? 'Connecting…' : 'Connect →'}
                </span>
              </button>

              <button
                type="button"
                title={`Remove ${preset.name}`}
                aria-label={`Remove ${preset.name}`}
                disabled={connecting}
                onClick={() => onRemovePreset(preset.id)}
                className="appearance-none bg-transparent border border-transparent hover:border-white/12 hover:bg-white/6 text-gray-500 hover:text-gray-200 rounded-[8px] w-7 h-7 grid place-items-center cursor-pointer transition-colors disabled:opacity-40"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      className="bg-surface border border-white/9 rounded-[20px] p-4 sm:px-[22px] sm:py-5 shadow-[0_16px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.05)] flex flex-col gap-4"
      aria-label="Select Device Model"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-[15px] font-semibold tracking-[-0.015em] text-gray-100">
            Select Your Headphones
          </h2>
          <p className="m-0 mt-0.5 text-[12px] text-gray-400">
            Choose your Sony model to pair with the right protocol (Tandem V1 or V2)
          </p>
        </div>

        {savedDevices.length > 0 && (
          <Button
            variant="secondary"
            size="sm"
            disabled={connecting}
            onClick={() => setAddingNew(false)}
          >
            ← Back
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-3.5">
        {groupedModels.map(([groupLabel, groupModels]) => (
          <div key={groupLabel} className="flex flex-col gap-2">
            <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-gray-400">
              {groupLabel}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {groupModels.map((model) => {
                const isSelected = selectedModelId === model.id;
                return (
                  <button
                    key={model.id}
                    type="button"
                    disabled={connecting || disabled}
                    onClick={() => setSelectedModelId(model.id)}
                    className={`appearance-none text-left rounded-[12px] px-3 py-2.5 border transition-[background,border-color,box-shadow] duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 ${
                      isSelected
                        ? 'bg-accent/16 border-accent/50 text-gray-100 shadow-[0_0_0_1px_rgba(10,132,255,0.25)]'
                        : 'bg-white/4 border-white/9 text-gray-300 hover:bg-white/[0.07] hover:border-white/18'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <DeviceIcon formFactor={model.formFactor} />
                      <span className="text-[13px] font-semibold truncate">{model.name}</span>
                    </div>
                    {model.badge && (
                      <span className="inline-block mt-1.5 px-1.5 py-[1px] rounded-full text-[10px] font-medium bg-success/15 text-[#6ee78f] border border-success/30">
                        {model.badge}
                      </span>
                    )}
                    {model.description && (
                      <div className="text-[11px] text-gray-400 mt-1 leading-snug">
                        {model.description}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-end gap-2 pt-1 border-t border-white/9">
        <Button
          variant="primary"
          disabled={connecting || disabled || !selectedModelId}
          onClick={() => {
            if (selectedModelId) {
              onSelectModel(selectedModelId);
            }
          }}
        >
          {connecting ? 'Connecting…' : 'Connect Selected Model'}
        </Button>
      </div>
    </section>
  );
}
