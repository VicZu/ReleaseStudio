import React from 'react'
import { AppStateProvider } from './state.jsx'
import { TopBar, StatusStrip } from './topbar.jsx'
import { SourcesSidebar } from './sources.jsx'
import { PreviewWorkspace } from './preview.jsx'
import { PackageSidebar } from './package.jsx'
import { BottomActionBar, BuildingOverlay, SuccessPanel, FailurePanel } from './actions.jsx'
import { Tweaks } from './tweaks.jsx'
import { RunSelectorDrawer } from './run-selector.jsx'

function ReleaseStudioPage() {
    return (
    <div data-screen-label="01 Release Studio" className="relative h-screen flex flex-col overflow-hidden bg-slate-950">
      <TopBar />
      <StatusStrip />
      <div className="flex-1 min-h-0 flex">
        <SourcesSidebar />
        <PreviewWorkspace />
        <PackageSidebar />
      </div>
      <BottomActionBar />
      <BuildingOverlay />
      <SuccessPanel />
      <FailurePanel />
      <Tweaks />
      <RunSelectorDrawer />
    </div>
  );
}

function App() {
  return (
    <AppStateProvider>
      <ReleaseStudioPage />
    </AppStateProvider>
  );
}

export default App;
