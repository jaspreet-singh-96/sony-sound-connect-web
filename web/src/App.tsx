import { useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import type { DeviceController } from './core/deviceController.ts';
import type { CompatibilityIssue } from './core/types.ts';
import { useDeviceController } from './hooks/useDeviceController.ts';
import { usePacketLog } from './hooks/usePacketLog.ts';
import { usePwaInstall } from './hooks/usePwaInstall.ts';
import { AppFooter } from './components/AppFooter.tsx';
import { CompatBanner } from './components/CompatBanner.tsx';
import { DebugPanel } from './components/DebugPanel.tsx';
import { DeviceHeader } from './components/DeviceHeader.tsx';
import { PacketLogPanel } from './components/PacketLogPanel.tsx';
import { TabBar, type TabId } from './components/TabBar.tsx';
import { TelemetryBar } from './components/TelemetryBar.tsx';
import { ControlsTab } from './components/tabs/ControlsTab.tsx';
import { DevicesTab } from './components/tabs/DevicesTab.tsx';
import { SoundTab } from './components/tabs/SoundTab.tsx';
import { SystemTab } from './components/tabs/SystemTab.tsx';

export interface AppProps {
  controller: DeviceController;
  compatibilityIssue: CompatibilityIssue | null;
}

export function App({ controller, compatibilityIssue }: AppProps) {
  const [activeTab, setActiveTab] = useState<TabId>('sound');
  const {
    state,
    isConnected,
    connect,
    disconnect,
    execute,
    setAutoConnect,
    refreshState,
    rerunHandshake,
    setDebugOption,
  } = useDeviceController(controller);

  const packetLog = usePacketLog(controller);
  const { canInstall, promptInstall } = usePwaInstall();

  useEffect(() => {
    if (!compatibilityIssue) {
      void controller.tryAutoConnect();
    }
  }, [controller, compatibilityIssue]);

  const { device, capabilities } = state;

  return (
    <main className="max-w-[580px] mx-auto px-2.5 pt-[18px] pb-9 sm:px-4 sm:pt-8 sm:pb-14 flex flex-col gap-3.5">
      <CompatBanner issue={compatibilityIssue} />

      <section
        className="bg-surface border border-white/9 rounded-[20px] shadow-[0_24px_60px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.05)] overflow-hidden"
        aria-label="Sony Sound Connect Web Controller"
      >
        <DeviceHeader
          connection={state.connection}
          info={device.info}
          disabled={Boolean(compatibilityIssue)}
          onConnect={() => void connect()}
          onDisconnect={() => void disconnect()}
        />

        <TelemetryBar
          connected={isConnected}
          battery={device.battery}
          codec={device.codec}
        />

        <TabBar activeTab={activeTab} onSelect={setActiveTab} />

        <div
          className={`p-4 sm:px-[22px] sm:py-5 flex flex-col gap-5 transition-opacity duration-200 ${
            !isConnected ? 'opacity-48' : ''
          }`}
        >
          {activeTab === 'sound' && (
            <SoundTab
              connected={isConnected}
              anc={device.anc}
              eq={device.eq}
              audio={device.audio}
              capabilities={capabilities}
              onCommand={(cmd, params) => void execute(cmd, params)}
            />
          )}

          {activeTab === 'devices' && (
            <DevicesTab
              connected={isConnected}
              peripheral={device.peripheral}
              capabilities={capabilities}
              onCommand={(cmd, params) => void execute(cmd, params)}
            />
          )}

          {activeTab === 'controls' && (
            <ControlsTab
              connected={isConnected}
              assignable={device.assignable}
              eartip={device.eartip}
              capabilities={capabilities}
              onCommand={(cmd, params) => void execute(cmd, params)}
            />
          )}

          {activeTab === 'system' && (
            <SystemTab
              connected={isConnected}
              speakToChat={device.speakToChat}
              wearDetection={device.wearDetection}
              autoPowerOff={device.autoPowerOff}
              voiceGuidance={device.voiceGuidance}
              capabilities={capabilities}
              onCommand={(cmd, params) => void execute(cmd, params)}
            />
          )}
        </div>

        <div className="border-t border-white/9">
          <DebugPanel
            connected={isConnected}
            autoConnect={state.autoConnect}
            debug={device.debug}
            onAutoConnectChange={setAutoConnect}
            onDebugOptionChange={(key, value) => void setDebugOption(key, value)}
            onRefreshState={() => void refreshState()}
            onRerunHandshake={() => void rerunHandshake()}
          />

          <PacketLogPanel
            entries={packetLog.entries}
            totalCount={packetLog.totalCount}
            cleared={packetLog.cleared}
            onClear={packetLog.clear}
          />
        </div>
      </section>

      <AppFooter canInstall={canInstall} onInstall={() => void promptInstall()} />
      <Analytics />
    </main>
  );
}
