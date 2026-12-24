import { useState } from 'react';
import {
  AutoPowerOffMode,
  DeviceCommands,
  SpeakToChatSensitivity,
  SpeakToChatTimeout,
  type AutoPowerOffModeValue,
  type AutoPowerOffState,
  type DeviceCapabilities,
  type DeviceCommand,
  type SpeakToChatSensitivityValue,
  type SpeakToChatState,
  type SpeakToChatTimeoutValue,
  type VoiceGuidanceState,
} from '../../core/state.ts';
import { Button } from '../ui/Button.tsx';
import { RangeSlider } from '../ui/RangeSlider.tsx';
import { SegmentedControl } from '../ui/SegmentedControl.tsx';
import { ToggleSwitch } from '../ui/ToggleSwitch.tsx';

const STC_SENSITIVITIES: ReadonlyArray<{ value: SpeakToChatSensitivityValue; label: string }> = [
  { value: SpeakToChatSensitivity.AUTO, label: 'Auto' },
  { value: SpeakToChatSensitivity.HIGH, label: 'High' },
  { value: SpeakToChatSensitivity.LOW, label: 'Low' },
];

const STC_TIMEOUTS: ReadonlyArray<{ value: SpeakToChatTimeoutValue; label: string }> = [
  { value: SpeakToChatTimeout.SHORT, label: 'Short' },
  { value: SpeakToChatTimeout.STANDARD, label: 'Standard' },
  { value: SpeakToChatTimeout.LONG, label: 'Long' },
  { value: SpeakToChatTimeout.OFF, label: 'Off' },
];

const APO_OPTIONS: ReadonlyArray<{ value: AutoPowerOffModeValue; label: string }> = [
  { value: AutoPowerOffMode.WHEN_REMOVED, label: 'Off when removed' },
  { value: AutoPowerOffMode.MIN_5, label: 'After 5 min' },
  { value: AutoPowerOffMode.MIN_15, label: 'After 15 min' },
  { value: AutoPowerOffMode.MIN_30, label: 'After 30 min' },
  { value: AutoPowerOffMode.MIN_60, label: 'After 1 hour' },
  { value: AutoPowerOffMode.MIN_180, label: 'After 3 hours' },
  { value: AutoPowerOffMode.DISABLE, label: 'Do not turn off' },
];

export interface SystemTabProps {
  connected: boolean;
  speakToChat: SpeakToChatState;
  wearDetection: boolean;
  autoPowerOff: AutoPowerOffState;
  voiceGuidance: VoiceGuidanceState;
  capabilities: DeviceCapabilities;
  onCommand: (command: DeviceCommand, params?: Record<string, unknown>) => void;
}

export function SystemTab({
  connected,
  speakToChat,
  wearDetection,
  autoPowerOff,
  voiceGuidance,
  capabilities,
  onCommand,
}: SystemTabProps) {
  const [draggingVgVol, setDraggingVgVol] = useState<number | null>(null);
  const displayedVgVol = draggingVgVol ?? voiceGuidance.volume;

  const showStc = !connected || capabilities.speakToChat;
  const showWear = !connected || capabilities.wearDetection;
  const showApo = !connected || capabilities.autoPowerOff;
  const showWearPower = showWear || showApo;
  const showVg = !connected || capabilities.voiceGuidance;
  const showPowerOff = !connected || capabilities.powerOff;

  return (
    <div id="panel-system" role="tabpanel" aria-labelledby="tab-system" className="flex flex-col gap-4">
      {/* Speak-to-Chat */}
      {showStc && (
        <div className="bg-white/4 border border-white/9 rounded-[14px] p-4 flex flex-col gap-4">
          <ToggleSwitch
            title="Speak-to-Chat"
            subtitle="Automatically pause music and pass through ambient sound when you speak"
            checked={speakToChat.enabled}
            disabled={!connected}
            onChange={(enabled) => onCommand(DeviceCommands.SET_SPEAK_TO_CHAT, { enabled })}
          />

          <div
            className={`flex flex-col gap-3.5 transition-opacity duration-200 ${
              !connected || !speakToChat.enabled ? 'opacity-58' : ''
            }`}
          >
            <div className="h-px bg-white/9" />

            <SegmentedControl
              label="Voice Detection Sensitivity"
              options={STC_SENSITIVITIES}
              value={speakToChat.sensitivity}
              disabled={!connected || !speakToChat.enabled}
              compact
              columns={3}
              onChange={(sensitivity) =>
                onCommand(DeviceCommands.SET_SPEAK_TO_CHAT_EXT, { sensitivity })
              }
            />

            <SegmentedControl
              label="Time Until Mode Ends"
              options={STC_TIMEOUTS}
              value={speakToChat.timeout}
              disabled={!connected || !speakToChat.enabled}
              compact
              columns={4}
              onChange={(timeout) =>
                onCommand(DeviceCommands.SET_SPEAK_TO_CHAT_EXT, { timeout })
              }
            />
          </div>
        </div>
      )}

      {/* Wear Detection & Auto Power Off */}
      {showWearPower && (
        <div className="bg-white/4 border border-white/9 rounded-[14px] p-4 flex flex-col gap-4">
          {showWear && (
            <ToggleSwitch
              title="Pause When Removed"
              subtitle="Automatically pause playback when headphones are taken off"
              checked={wearDetection}
              disabled={!connected}
              onChange={(enabled) => onCommand(DeviceCommands.SET_WEAR_DETECTION, { enabled })}
            />
          )}

          {showWear && showApo && <div className="h-px bg-white/9" />}

          {showApo && (
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="auto-power-off-select"
                className="flex flex-col gap-0.5 cursor-pointer"
              >
                <span className="text-[14px] font-medium text-gray-100">Automatic Power Off</span>
                <span className="text-[12px] text-gray-400">
                  Save battery when idle or not worn
                </span>
              </label>
              <select
                id="auto-power-off-select"
                disabled={!connected}
                value={autoPowerOff.mode}
                onChange={(e) =>
                  onCommand(DeviceCommands.SET_AUTO_POWER_OFF, { mode: e.target.value })
                }
                className="bg-surface-elevated text-gray-100 border border-white/16 rounded-[8px] px-2.5 py-1.5 text-[12px] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 disabled:opacity-50"
              >
                {APO_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Voice Guidance */}
      {showVg && (
        <div className="bg-white/4 border border-white/9 rounded-[14px] p-4 flex flex-col gap-4">
          <ToggleSwitch
            title="Notification & Voice Guide"
            subtitle="Spoken prompts and notification tones"
            checked={voiceGuidance.enabled}
            disabled={!connected}
            onChange={(enabled) => onCommand(DeviceCommands.SET_VOICE_GUIDANCE, { enabled })}
          />

          {capabilities.voiceGuidanceVolume && (
            <div className="flex flex-col gap-2.5">
              <div className="h-px bg-white/9" />
              <RangeSlider
                label="Voice Guide Volume"
                min={voiceGuidance.minVolume ?? -2}
                max={voiceGuidance.maxVolume ?? 2}
                value={displayedVgVol}
                displayValue={displayedVgVol > 0 ? `+${displayedVgVol}` : String(displayedVgVol)}
                disabled={!connected || !voiceGuidance.enabled}
                ticks={['-2', '0', '+2']}
                onInput={(v) => setDraggingVgVol(v)}
                onCommit={(v) => {
                  setDraggingVgVol(null);
                  onCommand(DeviceCommands.SET_VOICE_GUIDANCE_VOLUME, { volume: v });
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Power Off */}
      {showPowerOff && (
        <div className="bg-white/4 border border-white/9 rounded-[14px] p-4 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-[14px] font-medium text-gray-100">Power Off Headphones</span>
              <span className="text-[12px] text-gray-400">
                Turn off the connected device immediately
              </span>
            </div>
            <Button
              variant="danger"
              size="sm"
              disabled={!connected}
              onClick={() => {
                if (!window.confirm('Power off the connected headphones now?')) return;
                onCommand(DeviceCommands.POWER_OFF);
              }}
            >
              Power Off
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
