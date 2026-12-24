export type TabId = 'sound' | 'devices' | 'controls' | 'system';

const TABS: ReadonlyArray<{ id: TabId; label: string }> = [
  { id: 'sound', label: 'Sound' },
  { id: 'devices', label: 'Devices' },
  { id: 'controls', label: 'Controls' },
  { id: 'system', label: 'System' },
];

export interface TabBarProps {
  activeTab: TabId;
  onSelect: (tab: TabId) => void;
}

export function TabBar({ activeTab, onSelect }: TabBarProps) {
  return (
    <nav
      className="grid grid-cols-4 gap-1 px-[22px] py-2 border-b border-white/9 bg-black/16"
      role="tablist"
      aria-label="Controller sections"
    >
      {TABS.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            id={`tab-${tab.id}`}
            role="tab"
            aria-selected={isActive}
            aria-controls={`panel-${tab.id}`}
            onClick={() => onSelect(tab.id)}
            className={`appearance-none border rounded-[9px] text-[13px] font-medium py-2 px-1.5 cursor-pointer transition-[background,color,border-color] duration-150 focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 ${
              isActive
                ? 'bg-surface-elevated text-gray-100 border-white/16 shadow-[0_2px_6px_rgba(0,0,0,0.25)]'
                : 'bg-transparent text-gray-400 border-transparent hover:text-gray-100 hover:bg-white/4'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
}
