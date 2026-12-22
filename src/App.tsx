/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { KromaStudio } from './components/kroma/KromaStudio';
import { OfflineIndicator } from './components/PWAInstallBanner';

export default function App() {
  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-[#07080B] text-slate-100 overflow-hidden font-sans">
      <KromaStudio />
      <OfflineIndicator />
    </div>
  );
}
