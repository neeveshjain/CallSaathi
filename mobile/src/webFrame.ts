import {Platform} from 'react-native';

// In a desktop browser the app is shown in a phone-sized frame in the middle
// of the page, since every screen is designed for a phone. On a phone-sized
// window (and in the native app) nothing changes.
//
// The transform on <body> makes it the containing block for position: fixed,
// so sheets and overlays stay inside the frame instead of covering the page.
export const FRAME_CSS = `
@media (min-width: 600px) {
  html { background: #1b1d22; }
  body {
    width: 430px;
    height: min(calc(100vh - 48px), 900px) !important;
    margin: 24px auto !important;
    border-radius: 28px;
    overflow: hidden !important;
    transform: translateZ(0);
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
  }
}`;

export function installWebFrame(
  doc: Document | undefined = globalThis.document,
) {
  if (Platform.OS !== 'web' || !doc || doc.getElementById('phone-frame')) {
    return;
  }
  const style = doc.createElement('style');
  style.id = 'phone-frame';
  style.textContent = FRAME_CSS;
  doc.head.appendChild(style);
}
