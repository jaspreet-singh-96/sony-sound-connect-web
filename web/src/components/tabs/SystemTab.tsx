import type { FeatureCard } from '../../core/features.ts';
import { FeatureCardRenderer } from '../FeatureCardRenderer.tsx';

export interface SystemTabProps {
  connected: boolean;
  featureCards: FeatureCard[];
  onCommand: (command: string, params?: Record<string, unknown>) => void;
}

export function SystemTab({ connected, featureCards, onCommand }: SystemTabProps) {
  const systemCards = featureCards.filter((card) => card.tab === 'system' && card.visible !== false);

  if (systemCards.length === 0) {
    return (
      <div
        id="panel-system"
        role="tabpanel"
        aria-labelledby="tab-system"
        className="flex flex-col gap-4"
      >
        <div className="bg-white/4 border border-white/9 rounded-[14px] px-4 py-[18px] text-[13px] text-gray-400 text-center">
          {connected
            ? 'No system settings are advertised by this device.'
            : 'Connect your headphones to load system settings.'}
        </div>
      </div>
    );
  }

  return (
    <div
      id="panel-system"
      role="tabpanel"
      aria-labelledby="tab-system"
      className="flex flex-col gap-4"
    >
      <FeatureCardRenderer cards={systemCards} connected={connected} onCommand={onCommand} />
    </div>
  );
}
