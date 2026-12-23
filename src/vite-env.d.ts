/// <reference types="vite/client" />

interface ChaiDesktopBridge {
  isDesktop: boolean;
  platform: string;
  toggleFullscreen: () => Promise<boolean>;
  isFullscreen: () => Promise<boolean>;
  quitApp: () => Promise<void>;
}

interface Window {
  chaiDesktop?: ChaiDesktopBridge;
}
