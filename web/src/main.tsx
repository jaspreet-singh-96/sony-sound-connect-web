import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App.tsx';
import { DeviceController } from './core/deviceController.ts';
import { ProtocolRegistry } from './core/protocolRegistry.ts';
import { registerDefaultProtocols } from './protocols/index.ts';
import { WebSerialTransport } from './transports/webSerialTransport.ts';

/* ── Composition Root ─────────────────────────────────────────────────────── */

const registry = registerDefaultProtocols(new ProtocolRegistry());
const transport = new WebSerialTransport();
const controller = new DeviceController({ transport, registry });
const compatibilityIssue = transport.getCompatibilityIssue();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App controller={controller} compatibilityIssue={compatibilityIssue} />
  </StrictMode>
);
