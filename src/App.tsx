import { Component, useEffect, type ReactNode } from 'react';
import { watchFonts } from './scene/cardTextures';
import { GameScene } from './scene/GameScene';
import { connectCloud, debug, useGame } from './state/store';
import { Toast } from './ui/common';
import { TableHud } from './ui/hud/TableHud';
import { MenuShell } from './ui/screens/Menus';
import { ChestModal, Results } from './ui/screens/Results';
import { TutorialModal } from './ui/screens/Rules';

function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** If 3D can't start, say so plainly instead of showing a blank screen. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: !webglAvailable() };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) {
      return <div className="gl-fail">This device or browser couldn’t start 3D graphics. Try an up-to-date Chrome, Safari, Edge or Firefox.</div>;
    }
    return this.props.children;
  }
}

function Sky() {
  return (
    <div className="sky" aria-hidden="true">
      <div className="cloud c1" />
      <div className="cloud c2" />
      <div className="cloud c3" />
      <div className="cloud c4" />
    </div>
  );
}

export function App() {
  const screen = useGame((s) => s.screen);
  const inTable = screen === 'game' || screen === 'results';

  useEffect(() => {
    watchFonts();
    const t = setTimeout(connectCloud, 50);
    if (!useGame.getState().save.flags.tutorialDone) useGame.getState().setTutorial(true);
    // Automated checks drive the game through this hook; it only exists in test mode.
    if (/[?&]test=1/.test(location.search)) (window as unknown as { __mp?: unknown }).__mp = debug;
    document.getElementById('boot')?.remove();
    return () => clearTimeout(t);
  }, []);

  return (
    <div className={`app ${inTable ? 'at-table' : 'at-menu'}`}>
      <Sky />
      <SceneBoundary>
        <GameScene />
      </SceneBoundary>
      {inTable ? <TableHud /> : <MenuShell />}
      {screen === 'results' && <Results />}
      <ChestModal />
      <TutorialModal />
      <Toast />
    </div>
  );
}
