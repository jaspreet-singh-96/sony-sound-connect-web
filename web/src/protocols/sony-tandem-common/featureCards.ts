import type { FeatureCard, FeatureControl } from '../../core/features.ts';
import {
  AutoAmbientSensitivity,
  AutoPowerOffMode,
  ConnectionQualityMode,
  DeviceCommands,
  SpeakToChatSensitivity,
  SpeakToChatTimeout,
  type DeviceCapabilities,
  type DeviceState,
} from '../../core/state.ts';

export interface SonyFeatureCardOptions {
  dseeLabel?: string;
}

/**
 * Builds the declarative FeatureCard[] for Sony Tandem (V1 & V2) primitive settings.
 * Rich interactive modules (Equalizer, Multipoint, Touch Controls, Eartip Fit Test)
 * remain dedicated components gated by DeviceCapabilities.
 */
export function buildSonyFeatureCards(
  state: DeviceState,
  capabilities: DeviceCapabilities,
  { dseeLabel = 'DSEE Extreme' }: SonyFeatureCardOptions = {}
): FeatureCard[] {
  const cards: FeatureCard[] = [];

  /* ── Sound Tab: ANC & Ambient Sound ─────────────────────────────────────── */
  if (capabilities.anc || capabilities.ambientSound) {
    const isAsm = state.anc.mode === 'asm';
    const ancControls: FeatureControl[] = [
      {
        id: 'anc-mode',
        kind: 'segmented',
        label: 'Ambient Sound Control',
        options: [
          { value: 'nc', label: 'Noise Canceling' },
          { value: 'asm', label: 'Ambient Sound' },
          { value: 'off', label: 'Off' },
        ],
        value: state.anc.mode,
        columns: 3,
        command: DeviceCommands.SET_ANC,
        paramKey: 'mode',
      },
    ];

    if (capabilities.ambientSound) {
      const asmMin = state.anc.asmMin ?? 1;
      const asmMax = state.anc.asmMax ?? 20;
      const mid = Math.round((asmMin + asmMax) / 2);

      ancControls.push(
        {
          id: 'asm-level',
          kind: 'slider',
          label: 'Ambient Sound Level',
          min: asmMin,
          max: asmMax,
          step: 1,
          value: state.anc.asmLevel,
          ticks: [String(asmMin), String(mid), String(asmMax)],
          disabled: !isAsm,
          dimmed: !isAsm,
          throttleMs: 90,
          command: DeviceCommands.SET_ANC,
          paramKey: 'asmLevel',
          liveParams: { mode: 'asm', underChanging: true },
          commitParams: { mode: 'asm', underChanging: false },
        },
        {
          id: 'asm-voice-mode',
          kind: 'toggle',
          title: 'Focus on Voice',
          subtitle: 'Suppress background noise while keeping speech audible',
          value: state.anc.voiceMode,
          disabled: !isAsm,
          dimmed: !isAsm,
          dividerBefore: true,
          command: DeviceCommands.SET_ANC,
          paramKey: 'voiceMode',
          extraParams: { mode: 'asm' },
        }
      );
    }

    if (capabilities.autoAmbient) {
      ancControls.push({
        id: 'auto-ambient',
        kind: 'toggle',
        title: 'Auto Ambient Sound',
        subtitle: 'Automatically adjust ambient sound level based on surroundings',
        value: state.anc.autoAmbient,
        disabled: !isAsm,
        dimmed: !isAsm,
        dividerBefore: true,
        command: DeviceCommands.SET_ANC,
        paramKey: 'autoAmbient',
        extraParams: { mode: 'asm' },
      });

      if (state.anc.autoAmbient) {
        ancControls.push({
          id: 'auto-ambient-sensitivity',
          kind: 'segmented',
          label: 'Auto Ambient Sensitivity',
          options: [
            { value: AutoAmbientSensitivity.STANDARD, label: 'Standard' },
            { value: AutoAmbientSensitivity.HIGH, label: 'High' },
            { value: AutoAmbientSensitivity.LOW, label: 'Low' },
          ],
          value: state.anc.autoAmbientSensitivity,
          columns: 3,
          compact: true,
          disabled: !isAsm,
          dimmed: !isAsm,
          command: DeviceCommands.SET_ANC,
          paramKey: 'autoAmbientSensitivity',
          extraParams: { mode: 'asm', autoAmbient: true },
        });
      }
    }

    cards.push({
      id: 'sound-anc',
      tab: 'sound',
      controls: ancControls,
    });
  }

  /* ── Sound Tab: Audio Quality (DSEE & Connection Mode) ─────────────────── */
  if (capabilities.dsee || capabilities.connectionQuality) {
    const audioControls: FeatureControl[] = [];

    if (capabilities.dsee) {
      audioControls.push({
        id: 'audio-dsee',
        kind: 'toggle',
        title: dseeLabel,
        subtitle: 'Upscale compressed audio files in real time',
        value: state.audio.dseeEnabled,
        command: DeviceCommands.SET_DSEE,
        paramKey: 'enabled',
      });
    }

    if (capabilities.connectionQuality) {
      audioControls.push({
        id: 'audio-connection-quality',
        kind: 'segmented',
        label: 'Bluetooth Connection Quality',
        options: [
          { value: ConnectionQualityMode.SOUND_QUALITY, label: 'Sound Quality' },
          { value: ConnectionQualityMode.STABLE_CONNECTION, label: 'Stable Connection' },
        ],
        value: state.audio.connectionQuality,
        columns: 2,
        compact: true,
        dividerBefore: capabilities.dsee,
        command: DeviceCommands.SET_CONNECTION_QUALITY,
        paramKey: 'mode',
      });
    }

    cards.push({
      id: 'sound-audio-quality',
      tab: 'sound',
      controls: audioControls,
    });
  }

  /* ── System Tab: Speak-to-Chat ─────────────────────────────────────────── */
  if (capabilities.speakToChat) {
    const stcEnabled = state.speakToChat.enabled;
    cards.push({
      id: 'system-speak-to-chat',
      tab: 'system',
      controls: [
        {
          id: 'stc-enabled',
          kind: 'toggle',
          title: 'Speak-to-Chat',
          subtitle: 'Automatically pause music and pass through ambient sound when you speak',
          value: stcEnabled,
          command: DeviceCommands.SET_SPEAK_TO_CHAT,
          paramKey: 'enabled',
        },
        {
          id: 'stc-sensitivity',
          kind: 'segmented',
          label: 'Voice Detection Sensitivity',
          options: [
            { value: SpeakToChatSensitivity.AUTO, label: 'Auto' },
            { value: SpeakToChatSensitivity.HIGH, label: 'High' },
            { value: SpeakToChatSensitivity.LOW, label: 'Low' },
          ],
          value: state.speakToChat.sensitivity,
          columns: 3,
          compact: true,
          disabled: !stcEnabled,
          dimmed: !stcEnabled,
          dividerBefore: true,
          command: DeviceCommands.SET_SPEAK_TO_CHAT_EXT,
          paramKey: 'sensitivity',
        },
        {
          id: 'stc-timeout',
          kind: 'segmented',
          label: 'Time Until Mode Ends',
          options: [
            { value: SpeakToChatTimeout.SHORT, label: 'Short' },
            { value: SpeakToChatTimeout.STANDARD, label: 'Standard' },
            { value: SpeakToChatTimeout.LONG, label: 'Long' },
            { value: SpeakToChatTimeout.OFF, label: 'Off' },
          ],
          value: state.speakToChat.timeout,
          columns: 4,
          compact: true,
          disabled: !stcEnabled,
          dimmed: !stcEnabled,
          command: DeviceCommands.SET_SPEAK_TO_CHAT_EXT,
          paramKey: 'timeout',
        },
      ],
    });
  }

  /* ── System Tab: Wear Detection & Auto Power Off ───────────────────────── */
  if (capabilities.wearDetection || capabilities.autoPowerOff) {
    const powerControls: FeatureControl[] = [];

    if (capabilities.wearDetection) {
      powerControls.push({
        id: 'wear-detection',
        kind: 'toggle',
        title: 'Pause When Removed',
        subtitle: 'Automatically pause playback when headphones are taken off',
        value: state.wearDetection,
        command: DeviceCommands.SET_WEAR_DETECTION,
        paramKey: 'enabled',
      });
    }

    if (capabilities.autoPowerOff) {
      powerControls.push({
        id: 'auto-power-off',
        kind: 'select',
        title: 'Automatic Power Off',
        subtitle: 'Save battery when idle or not worn',
        options: [
          { value: AutoPowerOffMode.WHEN_REMOVED, label: 'Off when removed' },
          { value: AutoPowerOffMode.MIN_5, label: 'After 5 min' },
          { value: AutoPowerOffMode.MIN_15, label: 'After 15 min' },
          { value: AutoPowerOffMode.MIN_30, label: 'After 30 min' },
          { value: AutoPowerOffMode.MIN_60, label: 'After 1 hour' },
          { value: AutoPowerOffMode.MIN_180, label: 'After 3 hours' },
          { value: AutoPowerOffMode.DISABLE, label: 'Do not turn off' },
        ],
        value: state.autoPowerOff.mode,
        dividerBefore: capabilities.wearDetection,
        command: DeviceCommands.SET_AUTO_POWER_OFF,
        paramKey: 'mode',
      });
    }

    cards.push({
      id: 'system-wear-power',
      tab: 'system',
      controls: powerControls,
    });
  }

  /* ── System Tab: Notification & Voice Guide ────────────────────────────── */
  if (capabilities.voiceGuidance) {
    const vgControls: FeatureControl[] = [
      {
        id: 'voice-guidance-enabled',
        kind: 'toggle',
        title: 'Notification & Voice Guide',
        subtitle: 'Spoken prompts and notification tones',
        value: state.voiceGuidance.enabled,
        command: DeviceCommands.SET_VOICE_GUIDANCE,
        paramKey: 'enabled',
      },
    ];

    if (capabilities.voiceGuidanceVolume) {
      const minVol = state.voiceGuidance.minVolume ?? -2;
      const maxVol = state.voiceGuidance.maxVolume ?? 2;
      vgControls.push({
        id: 'voice-guidance-volume',
        kind: 'slider',
        label: 'Voice Guide Volume',
        min: minVol,
        max: maxVol,
        step: 1,
        value: state.voiceGuidance.volume,
        formatSigned: true,
        ticks: [String(minVol), '0', `+${maxVol}`],
        disabled: !state.voiceGuidance.enabled,
        dimmed: !state.voiceGuidance.enabled,
        dividerBefore: true,
        command: DeviceCommands.SET_VOICE_GUIDANCE_VOLUME,
        paramKey: 'volume',
      });
    }

    cards.push({
      id: 'system-voice-guidance',
      tab: 'system',
      controls: vgControls,
    });
  }

  /* ── System Tab: Power Off ─────────────────────────────────────────────── */
  if (capabilities.powerOff) {
    cards.push({
      id: 'system-power-off',
      tab: 'system',
      controls: [
        {
          id: 'power-off',
          kind: 'action',
          title: 'Power Off Headphones',
          subtitle: 'Turn off the connected device immediately',
          buttonLabel: 'Power Off',
          variant: 'danger',
          confirmMessage: 'Power off the connected headphones now?',
          command: DeviceCommands.POWER_OFF,
        },
      ],
    });
  }

  return cards;
}
