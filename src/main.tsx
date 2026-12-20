import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const params = new URLSearchParams(window.location.search);

if (params.get('cinematic') === 'part1') {
  void (async () => {
    const [{RealAssetLibrary}, {createShopTextures}, {ChaiEmpireIntroPart1}] = await Promise.all([
      import('./engine/assetLoader'),
      import('./engine/textures'),
      import('./cinematic/IntroPart1Scene'),
    ]);

    document.body.style.margin = '0';
    document.body.style.padding = '0';
    document.body.style.overflow = 'hidden';
    document.body.style.background = '#000';

    const rootEl = document.getElementById('root')!;
    rootEl.innerHTML = '';
    rootEl.style.width = '100vw';
    rootEl.style.height = '100vh';
    rootEl.style.overflow = 'hidden';

    const assets = new RealAssetLibrary();
    const textures = createShopTextures(8);
    const intro = new ChaiEmpireIntroPart1(rootEl, assets, textures);

    (window as unknown as Record<string, unknown>).__chaiIntro = {
      isReady: () => intro.isReady(),
      getDuration: () => intro.getDuration(),
      setTime: (tSec: number) => intro.setTime(tSec),
    };

    if (params.get('play') === '1') {
      const waitReady = window.setInterval(() => {
        if (intro.isReady()) {
          window.clearInterval(waitReady);
          intro.startLivePlayback();
        }
      }, 60);
    }
  })();
} else {
  createRoot(document.getElementById('root')!).render(<App />);
}
