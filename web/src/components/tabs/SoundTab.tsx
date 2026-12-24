import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  AutoAmbientSensitivity,
  ConnectionQualityMode,
  DeviceCommands,
  type AncMode,
  type AncState,
  type AudioState,
  type AutoAmbientSensitivityValue,
  type ConnectionQualityModeValue,
  type DeviceCapabilities,
  type DeviceCommand,
  type EqState,
} from '../../core/state.ts';
import { RangeSlider } from '../ui/RangeSlider.tsx';
import { SegmentedControl } from '../ui/SegmentedControl.tsx';
import { ToggleSwitch } from '../ui/ToggleSwitch.tsx';

const SLIDER_THROTTLE_MS = 90;

const ANC_MODES: ReadonlyArray<{ value: AncMode; label: string }> = [
  { value: 'nc', label: 'Noise Canceling' },
  { value: 'asm', label: 'Ambient Sound' },
  { value: 'off', label: 'Off' },
];

const NA_SENSITIVITIES: ReadonlyArray<{ value: AutoAmbientSensitivityValue; label: string }> = [
  { value: AutoAmbientSensitivity.STANDARD, label: 'Standard' },
  { value: AutoAmbientSensitivity.HIGH, label: 'High' },
  { value: AutoAmbientSensitivity.LOW, label: 'Low' },
];

const CONN_MODES: ReadonlyArray<{ value: ConnectionQualityModeValue; label: string }> = [
  { value: ConnectionQualityMode.SOUND_QUALITY, label: 'Sound Quality' },
  { value: ConnectionQualityMode.STABLE_CONNECTION, label: 'Stable Connection' },
];

function formatEqDb(step: number, levelSteps: number): string {
  const center = Math.floor(levelSteps / 2);
  const diff = step - center;
  return diff > 0 ? `+${diff}` : String(diff);
}

export interface SoundTabProps {
  connected: boolean;
  anc: AncState;
  eq: EqState;
  audio: AudioState;
  capabilities: DeviceCapabilities;
  onCommand: (command: DeviceCommand, params?: Record<string, unknown>) => void;
}

export function SoundTab({
  connected,
  anc,
  eq,
  audio,
  capabilities,
  onCommand,
}: SoundTabProps) {
  // Local drag state for ASM slider
  const [draggingAsm, setDraggingAsm] = useState<number | null>(null);
  const asmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAsmSendRef = useRef(0);
  const latestAsmRef = useRef(anc.asmLevel);

  // Local drag state for EQ bands (including Clear Bass)
  const [draggingEqSteps, setDraggingEqSteps] = useState<number[] | null>(null);
  const eqTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastEqSendRef = useRef(0);
  const pendingEqRef = useRef<number[] | null>(null);

  useEffect(() => {
    if (!connected) {
      setDraggingAsm(null);
      setDraggingEqSteps(null);
      pendingEqRef.current = null;
      if (asmTimerRef.current) clearTimeout(asmTimerRef.current);
      if (eqTimerRef.current) clearTimeout(eqTimerRef.current);
    }
  }, [connected]);

  useEffect(() => {
    return () => {
      if (asmTimerRef.current) clearTimeout(asmTimerRef.current);
      if (eqTimerRef.current) clearTimeout(eqTimerRef.current);
    };
  }, []);

  const handleAsmInput = useCallback(
    (level: number) => {
      setDraggingAsm(level);
      latestAsmRef.current = level;
      if (!connected) return;

      const now = performance.now();
      const elapsed = now - lastAsmSendRef.current;
      if (elapsed >= SLIDER_THROTTLE_MS) {
        lastAsmSendRef.current = now;
        if (asmTimerRef.current) {
          clearTimeout(asmTimerRef.current);
          asmTimerRef.current = null;
        }
        onCommand(DeviceCommands.SET_ANC, {
          mode: 'asm',
          asmLevel: level,
          underChanging: true,
        });
      } else if (!asmTimerRef.current) {
        asmTimerRef.current = setTimeout(() => {
          asmTimerRef.current = null;
          lastAsmSendRef.current = performance.now();
          onCommand(DeviceCommands.SET_ANC, {
            mode: 'asm',
            asmLevel: latestAsmRef.current,
            underChanging: true,
          });
        }, SLIDER_THROTTLE_MS - elapsed);
      }
    },
    [connected, onCommand]
  );

  const handleAsmCommit = useCallback(
    (level: number) => {
      if (asmTimerRef.current) {
        clearTimeout(asmTimerRef.current);
        asmTimerRef.current = null;
      }
      setDraggingAsm(null);
      if (!connected) return;
      onCommand(DeviceCommands.SET_ANC, {
        mode: 'asm',
        asmLevel: level,
        underChanging: false,
      });
    },
    [connected, onCommand]
  );

  const handleEqBandChange = useCallback(
    (bandIndex: number, rawStep: number, isFinal: boolean) => {
      if (!connected) return;
      const base = pendingEqRef.current ?? eq.bandSteps.slice();
      base[bandIndex] = rawStep;
      pendingEqRef.current = base;

      if (isFinal) {
        if (eqTimerRef.current) {
          clearTimeout(eqTimerRef.current);
          eqTimerRef.current = null;
        }
        const finalSteps = base.slice();
        pendingEqRef.current = null;
        setDraggingEqSteps(null);
        onCommand(DeviceCommands.SET_EQ_BANDS, {
          bandSteps: finalSteps,
          isFinal: true,
        });
        return;
      }

      setDraggingEqSteps(base.slice());
      const now = performance.now();
      const elapsed = now - lastEqSendRef.current;
      if (elapsed >= SLIDER_THROTTLE_MS) {
        lastEqSendRef.current = now;
        if (eqTimerRef.current) {
          clearTimeout(eqTimerRef.current);
          eqTimerRef.current = null;
        }
        onCommand(DeviceCommands.SET_EQ_BANDS, {
          bandSteps: base.slice(),
          isFinal: false,
        });
      } else if (!eqTimerRef.current) {
        eqTimerRef.current = setTimeout(() => {
          eqTimerRef.current = null;
          lastEqSendRef.current = performance.now();
          if (pendingEqRef.current) {
            onCommand(DeviceCommands.SET_EQ_BANDS, {
              bandSteps: pendingEqRef.current.slice(),
              isFinal: false,
            });
          }
        }, SLIDER_THROTTLE_MS - elapsed);
      }
    },
    [connected, eq.bandSteps, onCommand]
  );

  const isAsm = connected && anc.mode === 'asm';
  const displayedAsmLevel = draggingAsm ?? anc.asmLevel;
  const displayedBandSteps = draggingEqSteps ?? eq.bandSteps;

  const maxStep = Math.max(1, (eq.levelSteps || 21) - 1);
  const hasDevicePresets = connected && eq.presets.length > 0;
  const activePreset = hasDevicePresets
    ? eq.presets.find((p) => p.id === eq.presetId) ?? null
    : null;
  const bandCount = Math.max(displayedBandSteps.length, eq.bands.length);
  const clearBassIdx = eq.bands.findIndex((b) => b.isClearBass);

  const showEq = !connected || capabilities.equalizer;
  const showDsee = !connected || capabilities.dsee;
  const showConnMode = !connected || capabilities.connectionQuality;
  const showAudioQuality = showDsee || showConnMode;

  return (
    <div id="panel-sound" role="tabpanel" aria-labelledby="tab-sound" className="flex flex-col gap-4">
      <SegmentedControl
        label="Ambient Sound Control"
        options={ANC_MODES}
        value={anc.mode}
        disabled={!connected}
        columns={3}
        onChange={(mode) =>
          onCommand(DeviceCommands.SET_ANC, { mode, underChanging: false })
        }
      />

      <div
        className={`bg-white/4 border border-white/9 rounded-[14px] p-4 flex flex-col gap-4 transition-opacity duration-200 ${
          !isAsm ? 'opacity-58' : ''
        }`}
      >
        <RangeSlider
          label="Ambient Sound Level"
          value={displayedAsmLevel}
          min={anc.asmMin ?? 1}
          max={anc.asmMax ?? 20}
          disabled={!connected}
          ariaValueText={`Level ${displayedAsmLevel} of ${anc.asmMax ?? 20}`}
          ticks={['1', '10', '20']}
          onInput={handleAsmInput}
          onCommit={handleAsmCommit}
        />

        <ToggleSwitch
          title="Focus on Voice"
          subtitle="Reduce background noise while keeping speech clear"
          checked={anc.voiceMode}
          disabled={!connected}
          onChange={(voiceMode) =>
            onCommand(DeviceCommands.SET_ANC, {
              mode: 'asm',
              voiceMode,
              underChanging: false,
            })
          }
        />

        {capabilities.autoAmbient && (
          <div className="flex flex-col gap-3.5">
            <div className="h-px bg-white/9" />
            <ToggleSwitch
              title="Auto Ambient Sound"
              subtitle="Automatically adjust ambient sound to surroundings"
              checked={anc.autoAmbient}
              disabled={!connected}
              onChange={(autoAmbient) =>
                onCommand(DeviceCommands.SET_ANC, {
                  mode: 'asm',
                  autoAmbient,
                  underChanging: false,
                })
              }
            />
            <div
              className={`transition-opacity duration-200 ${
                !connected || !anc.autoAmbient ? 'opacity-58' : ''
              }`}
            >
              <SegmentedControl
                label="Auto Sensitivity"
                options={NA_SENSITIVITIES}
                value={anc.autoAmbientSensitivity}
                disabled={!connected || !anc.autoAmbient}
                compact
                columns={3}
                onChange={(autoAmbientSensitivity) =>
                  onCommand(DeviceCommands.SET_ANC, {
                    autoAmbientSensitivity,
                    underChanging: false,
                  })
                }
              />
            </div>
          </div>
        )}
      </div>

      {/* Equalizer */}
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

      {/* Audio Quality */}
      {showAudioQuality && (
        <div className="bg-white/4 border border-white/9 rounded-[14px] p-4 flex flex-col gap-4">
          {showDsee && (
            <ToggleSwitch
              title="DSEE Extreme"
              subtitle="Upscale compressed digital audio in real time"
              checked={audio.dseeEnabled}
              disabled={!connected}
              onChange={(enabled) => onCommand(DeviceCommands.SET_DSEE, { enabled })}
            />
          )}

          {showDsee && showConnMode && <div className="h-px bg-white/9" />}

          {showConnMode && (
            <SegmentedControl
              label="Bluetooth Connection Quality"
              options={CONN_MODES}
              value={audio.connectionQuality}
              disabled={!connected}
              compact
              columns={2}
              onChange={(mode) =>
                onCommand(DeviceCommands.SET_CONNECTION_QUALITY, { mode })
              }
            />
          )}
        </div>
      )}
    </div>
  );
}
