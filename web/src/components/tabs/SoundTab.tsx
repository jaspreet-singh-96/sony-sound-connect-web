import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { FeatureCard } from '../../core/features.ts';
import {
  DeviceCommands,
  type DeviceCapabilities,
  type EqState,
} from '../../core/state.ts';
import { FeatureCardRenderer } from '../FeatureCardRenderer.tsx';
import { RangeSlider } from '../ui/RangeSlider.tsx';

const SLIDER_THROTTLE_MS = 90;

function formatEqDb(step: number, levelSteps: number): string {
  const center = Math.floor(levelSteps / 2);
  const diff = step - center;
  return diff > 0 ? `+${diff}` : String(diff);
}

export interface SoundTabProps {
  connected: boolean;
  eq: EqState;
  capabilities: DeviceCapabilities;
  featureCards: FeatureCard[];
  onCommand: (command: string, params?: Record<string, unknown>) => void;
}

export function SoundTab({
  connected,
  eq,
  capabilities,
  featureCards,
  onCommand,
}: SoundTabProps) {
  // Local drag state for EQ bands (including Clear Bass)
  const [draggingEqSteps, setDraggingEqSteps] = useState<number[] | null>(null);
  const eqTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastEqSendRef = useRef(0);
  const pendingEqRef = useRef<number[] | null>(null);

  useEffect(() => {
    if (!connected) {
      setDraggingEqSteps(null);
      pendingEqRef.current = null;
      if (eqTimerRef.current) clearTimeout(eqTimerRef.current);
    }
  }, [connected]);

  useEffect(() => {
    return () => {
      if (eqTimerRef.current) clearTimeout(eqTimerRef.current);
    };
  }, []);

  const handleEqBandChange = useCallback(
    (bandIndex: number, stepVal: number, isFinal: boolean) => {
      const base = draggingEqSteps ?? eq.bandSteps;
      const next = base.slice();
      next[bandIndex] = stepVal;
      setDraggingEqSteps(isFinal ? null : next);
      pendingEqRef.current = next;

      if (!connected) return;

      if (isFinal) {
        if (eqTimerRef.current) {
          clearTimeout(eqTimerRef.current);
          eqTimerRef.current = null;
        }
        onCommand(DeviceCommands.SET_EQ_BANDS, {
          presetId: eq.presetId,
          bandSteps: next,
          underChanging: false,
        });
        return;
      }

      const now = performance.now();
      const elapsed = now - lastEqSendRef.current;
      if (elapsed >= SLIDER_THROTTLE_MS) {
        lastEqSendRef.current = now;
        if (eqTimerRef.current) {
          clearTimeout(eqTimerRef.current);
          eqTimerRef.current = null;
        }
        onCommand(DeviceCommands.SET_EQ_BANDS, {
          presetId: eq.presetId,
          bandSteps: next,
          underChanging: true,
        });
      } else if (!eqTimerRef.current) {
        eqTimerRef.current = setTimeout(() => {
          eqTimerRef.current = null;
          if (!pendingEqRef.current) return;
          lastEqSendRef.current = performance.now();
          onCommand(DeviceCommands.SET_EQ_BANDS, {
            presetId: eq.presetId,
            bandSteps: pendingEqRef.current,
            underChanging: true,
          });
        }, SLIDER_THROTTLE_MS - elapsed);
      }
    },
    [connected, draggingEqSteps, eq.bandSteps, eq.presetId, onCommand]
  );

  const soundCards = featureCards.filter((c) => c.tab === 'sound' && c.visible !== false);
  const ancCards = soundCards.filter((c) => c.id === 'sound-anc');
  const otherSoundCards = soundCards.filter((c) => c.id !== 'sound-anc');

  const showEq = !connected || capabilities.equalizer;
  const hasDevicePresets = connected && eq.presets.length > 0;
  const activePreset = eq.presets.find((p) => p.id === eq.presetId);
  const bandCount = Math.max(eq.bands.length, eq.bandSteps.length);
  const clearBassIdx = eq.bands.findIndex((b) => b.isClearBass);
  const maxStep = Math.max(1, (eq.levelSteps || 21) - 1);
  const displayedBandSteps = draggingEqSteps ?? eq.bandSteps;

  return (
    <div
      id="panel-sound"
      role="tabpanel"
      aria-labelledby="tab-sound"
      className="flex flex-col gap-4"
    >
      {/* Schema-driven ANC & Ambient Sound controls */}
      {ancCards.length > 0 ? (
        <FeatureCardRenderer cards={ancCards} connected={connected} onCommand={onCommand} />
      ) : (
        !connected && (
          <div className="bg-white/4 border border-white/9 rounded-[14px] px-4 py-[18px] text-[13px] text-gray-400 text-center">
            Connect your headphones to load Noise Canceling, Ambient Sound, and Audio controls.
          </div>
        )
      )}

      {/* Rich Equalizer Module */}
      {showEq && (
        <div className="bg-white/4 border border-white/9 rounded-[14px] p-4 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <label
              htmlFor="eq-preset-select"
              className="text-[12px] font-semibold tracking-[0.02em] text-gray-400"
            >
              Equalizer
            </label>
            <select
              id="eq-preset-select"
              disabled={!hasDevicePresets}
              value={String(eq.presetId ?? 0)}
              onChange={(e) =>
                onCommand(DeviceCommands.SET_EQ_PRESET, { presetId: Number(e.target.value) })
              }
              className="bg-surface-elevated text-gray-100 border border-white/16 rounded-[8px] px-2.5 py-1.5 text-[12px] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 disabled:opacity-50"
            >
              {hasDevicePresets ? (
                eq.presets.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name}
                  </option>
                ))
              ) : (
                <option value={String(eq.presetId ?? 0)}>
                  {connected ? 'Loading presets…' : 'Connect to load presets'}
                </option>
              )}
            </select>
          </div>

          {hasDevicePresets && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Equalizer presets">
              {eq.presets.map((p) => {
                const pressed = p.id === eq.presetId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={pressed}
                    title={p.description || undefined}
                    onClick={() => onCommand(DeviceCommands.SET_EQ_PRESET, { presetId: p.id })}
                    className={`appearance-none border rounded-full px-[11px] py-[5px] text-[12px] leading-[1.2] cursor-pointer transition-[background-color,border-color,color] duration-140 ${
                      pressed
                        ? 'bg-accent/16 border-accent/55 text-[#82c4ff] font-semibold'
                        : 'bg-white/4 border-white/9 text-gray-400 font-medium hover:border-white/16 hover:text-gray-100 hover:bg-surface-elevated'
                    }`}
                  >
                    {p.name}
                  </button>
                );
              })}
            </div>
          )}

          {activePreset?.description && (
            <p className="m-0 text-[12px] text-gray-500 leading-[1.4]">
              {activePreset.description}
            </p>
          )}

          {bandCount === 0 ? (
            <div className="text-[12px] text-gray-500 text-center py-2.5 px-2">
              Connect to load equalizer bands and presets.
            </div>
          ) : (
            <>
              {clearBassIdx !== -1 && (
                <RangeSlider
                  label="Clear Bass"
                  min={0}
                  max={maxStep}
                  disabled={!connected}
                  value={displayedBandSteps[clearBassIdx] ?? Math.floor((maxStep + 1) / 2)}
                  displayValue={formatEqDb(
                    displayedBandSteps[clearBassIdx] ?? Math.floor((maxStep + 1) / 2),
                    maxStep + 1
                  )}
                  onInput={(v) => handleEqBandChange(clearBassIdx, v, false)}
                  onCommit={(v) => handleEqBandChange(clearBassIdx, v, true)}
                />
              )}

              <div className="flex flex-col gap-2.5">
                {Array.from({ length: bandCount }, (_, i) => {
                  if (i === clearBassIdx) return null;
                  const label = eq.bands[i]?.label ?? `Band ${i + 1}`;
                  const step = displayedBandSteps[i] ?? Math.floor((maxStep + 1) / 2);
                  const sliderStyle = {
                    '--attr-min': '0',
                    '--attr-max': String(maxStep),
                    '--control-value': String(step),
                  } as CSSProperties;

                  return (
                    <div
                      key={i}
                      className="grid grid-cols-[62px_1fr_44px] items-center gap-2.5"
                    >
                      <label
                        htmlFor={`eq-band-${i}`}
                        className="font-mono text-[11px] text-gray-400"
                      >
                        {label}
                      </label>
                      <input
                        id={`eq-band-${i}`}
                        type="range"
                        className="range-slider"
                        style={sliderStyle}
                        min={0}
                        max={maxStep}
                        step={1}
                        value={step}
                        disabled={!connected}
                        onChange={(e) => handleEqBandChange(i, Number(e.target.value), false)}
                        onPointerUp={(e) =>
                          handleEqBandChange(i, Number((e.target as HTMLInputElement).value), true)
                        }
                        onKeyUp={(e) => {
                          if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') {
                            handleEqBandChange(
                              i,
                              Number((e.target as HTMLInputElement).value),
                              true
                            );
                          }
                        }}
                      />
                      <span className="font-mono text-[11px] font-semibold text-gray-100 text-right">
                        {formatEqDb(step, maxStep + 1)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* Schema-driven Audio Quality & other Sound controls */}
      {otherSoundCards.length > 0 && (
        <FeatureCardRenderer
          cards={otherSoundCards}
          connected={connected}
          onCommand={onCommand}
        />
      )}
    </div>
  );
}
