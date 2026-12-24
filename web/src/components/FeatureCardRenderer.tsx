import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type {
  FeatureCard,
  FeatureControl,
  SelectFeatureControl,
  SliderFeatureControl,
} from '../core/features.ts';
import { Button } from './ui/Button.tsx';
import { RangeSlider } from './ui/RangeSlider.tsx';
import { SegmentedControl } from './ui/SegmentedControl.tsx';
import { ToggleSwitch } from './ui/ToggleSwitch.tsx';

export interface FeatureCardRendererProps {
  cards: FeatureCard[];
  connected: boolean;
  onCommand: (command: string, params?: Record<string, unknown>) => void;
}

function formatSliderValue(value: number, control: SliderFeatureControl): string {
  if (control.displayValue !== undefined) return control.displayValue;
  if (control.formatSigned) return value > 0 ? `+${value}` : String(value);
  return String(value);
}

function FeatureSlider({
  control,
  connected,
  onCommand,
}: {
  control: SliderFeatureControl;
  connected: boolean;
  onCommand: (command: string, params?: Record<string, unknown>) => void;
}) {
  const [dragging, setDragging] = useState<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSendRef = useRef(0);
  const latestRef = useRef(control.value);

  useEffect(() => {
    if (!connected) {
      setDragging(null);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    }
  }, [connected]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleInput = useCallback(
    (nextVal: number) => {
      setDragging(nextVal);
      latestRef.current = nextVal;
      if (!connected || !control.throttleMs) return;

      const now = performance.now();
      const elapsed = now - lastSendRef.current;
      const sendLive = () => {
        lastSendRef.current = performance.now();
        onCommand(control.command, {
          ...(control.extraParams ?? {}),
          ...(control.liveParams ?? {}),
          [control.paramKey]: latestRef.current,
        });
      };

      if (elapsed >= control.throttleMs) {
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        sendLive();
      } else if (!timerRef.current) {
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          sendLive();
        }, control.throttleMs - elapsed);
      }
    },
    [connected, control, onCommand]
  );

  const handleCommit = useCallback(
    (finalVal: number) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setDragging(null);
      if (!connected) return;
      onCommand(control.command, {
        ...(control.extraParams ?? {}),
        ...(control.commitParams ?? {}),
        [control.paramKey]: finalVal,
      });
    },
    [connected, control, onCommand]
  );

  const displayed = dragging ?? control.value;
  const isDisabled = !connected || Boolean(control.disabled);

  return (
    <RangeSlider
      label={control.label}
      min={control.min}
      max={control.max}
      step={control.step}
      value={displayed}
      displayValue={formatSliderValue(displayed, control)}
      ariaValueText={control.ariaValueText}
      ticks={control.ticks}
      disabled={isDisabled}
      onInput={handleInput}
      onCommit={handleCommit}
    />
  );
}

function FeatureSelect({
  control,
  connected,
  onCommand,
}: {
  control: SelectFeatureControl;
  connected: boolean;
  onCommand: (command: string, params?: Record<string, unknown>) => void;
}) {
  const selectId = useId();
  const isDisabled = !connected || Boolean(control.disabled);

  return (
    <div className="flex items-center justify-between gap-4">
      <label htmlFor={selectId} className="flex flex-col gap-0.5 cursor-pointer">
        <span className="text-[14px] font-medium text-gray-100">{control.title}</span>
        {control.subtitle && <span className="text-[12px] text-gray-400">{control.subtitle}</span>}
      </label>
      <select
        id={selectId}
        disabled={isDisabled}
        value={control.value}
        onChange={(e) =>
          onCommand(control.command, {
            ...(control.extraParams ?? {}),
            [control.paramKey]: e.target.value,
          })
        }
        className="bg-surface-elevated text-gray-100 border border-white/16 rounded-[8px] px-2.5 py-1.5 text-[12px] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 disabled:opacity-50"
      >
        {control.options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function renderControl(
  control: FeatureControl,
  connected: boolean,
  onCommand: (command: string, params?: Record<string, unknown>) => void
) {
  const isDisabled = !connected || Boolean(control.disabled);

  switch (control.kind) {
    case 'segmented':
      return (
        <SegmentedControl
          label={control.label}
          options={control.options}
          value={control.value}
          columns={control.columns}
          compact={control.compact}
          disabled={isDisabled}
          onChange={(val) =>
            onCommand(control.command, {
              ...(control.extraParams ?? {}),
              [control.paramKey]: val,
            })
          }
        />
      );

    case 'slider':
      return <FeatureSlider control={control} connected={connected} onCommand={onCommand} />;

    case 'toggle':
      return (
        <ToggleSwitch
          title={control.title}
          subtitle={control.subtitle}
          checked={control.value}
          compactLabel={control.compactLabel}
          disabled={isDisabled}
          onChange={(checked) =>
            onCommand(control.command, {
              ...(control.extraParams ?? {}),
              [control.paramKey]: checked,
            })
          }
        />
      );

    case 'select':
      return <FeatureSelect control={control} connected={connected} onCommand={onCommand} />;

    case 'action':
      return (
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-[14px] font-medium text-gray-100">{control.title}</span>
            {control.subtitle && (
              <span className="text-[12px] text-gray-400">{control.subtitle}</span>
            )}
          </div>
          <Button
            variant={control.variant ?? 'secondary'}
            size="sm"
            disabled={isDisabled}
            onClick={() => {
              if (control.confirmMessage && !window.confirm(control.confirmMessage)) return;
              onCommand(control.command, control.extraParams);
            }}
          >
            {control.buttonLabel}
          </Button>
        </div>
      );
  }
}

/**
 * Renders declarative FeatureCard[] emitted by any BaseDeviceAdapter into reusable UI primitives.
 */
export function FeatureCardRenderer({
  cards,
  connected,
  onCommand,
}: FeatureCardRendererProps) {
  const visibleCards = cards.filter((c) => c.visible !== false);

  return (
    <>
      {visibleCards.map((card) => {
        const visibleControls = card.controls.filter((ctrl) => ctrl.visible !== false);
        if (visibleControls.length === 0) return null;

        return (
          <div
            key={card.id}
            className="bg-white/4 border border-white/9 rounded-[14px] p-4 flex flex-col gap-4"
          >
            {card.title && (
              <div className="text-[12px] font-semibold tracking-[0.02em] text-gray-400">
                {card.title}
              </div>
            )}

            {visibleControls.map((control) => (
              <div
                key={control.id}
                className={`flex flex-col gap-3.5 transition-opacity duration-200 ${
                  control.dimmed ? 'opacity-58' : ''
                }`}
              >
                {control.dividerBefore && <div className="h-px bg-white/9" />}
                {renderControl(control, connected, onCommand)}
              </div>
            ))}
          </div>
        );
      })}
    </>
  );
}
