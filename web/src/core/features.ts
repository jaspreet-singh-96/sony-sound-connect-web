/**
 * Protocol-agnostic feature schema, device model catalog definitions, and saved device presets.
 * Adapters emit FeatureCard[] describing their supported UI controls; reusable UI components
 * render them without any protocol-specific knowledge.
 */

export type FeatureTabId = 'sound' | 'devices' | 'controls' | 'system';

export interface ProtocolInfo {
  id: string;
  name: string;
  vendor: string;
  version: string;
  transportType: string;
}

export type DeviceFormFactor = 'earbuds' | 'headphones' | 'generic';

export interface DeviceModelDefinition {
  id: string;
  name: string;
  vendor: string;
  protocolId: string;
  protocolLabel: string;
  formFactor: DeviceFormFactor;
  badge?: string;
  description?: string;
}

export interface SavedDevicePreset {
  id: string;
  name: string;
  vendor: string;
  modelId: string;
  protocolId: string;
  protocolLabel: string;
  serviceClassId: string | null;
  lastConnectedAt: number;
}

export interface FeatureChoiceOption {
  value: string;
  label: string;
}

interface BaseFeatureControl {
  id: string;
  disabled?: boolean;
  visible?: boolean;
  dimmed?: boolean;
  dividerBefore?: boolean;
  command: string;
  extraParams?: Record<string, unknown>;
}

export interface SegmentedFeatureControl extends BaseFeatureControl {
  kind: 'segmented';
  label: string;
  options: FeatureChoiceOption[];
  value: string | null;
  columns?: 2 | 3 | 4;
  compact?: boolean;
  paramKey: string;
}

export interface SliderFeatureControl extends BaseFeatureControl {
  kind: 'slider';
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  displayValue?: string;
  ariaValueText?: string;
  ticks?: string[];
  throttleMs?: number;
  paramKey: string;
  liveParams?: Record<string, unknown>;
  commitParams?: Record<string, unknown>;
  formatSigned?: boolean;
}

export interface ToggleFeatureControl extends BaseFeatureControl {
  kind: 'toggle';
  title: string;
  subtitle?: string;
  value: boolean;
  compactLabel?: boolean;
  paramKey: string;
}

export interface SelectFeatureControl extends BaseFeatureControl {
  kind: 'select';
  title: string;
  subtitle?: string;
  options: FeatureChoiceOption[];
  value: string;
  paramKey: string;
}

export interface ActionFeatureControl extends BaseFeatureControl {
  kind: 'action';
  title: string;
  subtitle?: string;
  buttonLabel: string;
  variant?: 'primary' | 'secondary' | 'danger' | 'disconnect';
  confirmMessage?: string;
}

export type FeatureControl =
  | SegmentedFeatureControl
  | SliderFeatureControl
  | ToggleFeatureControl
  | SelectFeatureControl
  | ActionFeatureControl;

export interface FeatureCard {
  id: string;
  tab: FeatureTabId;
  title?: string;
  visible?: boolean;
  controls: FeatureControl[];
}
