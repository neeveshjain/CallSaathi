import {Platform} from 'react-native';

// In a desktop browser the app is shown inside a phone in the middle of the
// page, since every screen is designed for a phone. On a phone-sized window
// (and in the native app) nothing changes.
//
// - The transform on <body> makes it the containing block for
//   position: fixed, so sheets and overlays stay inside the phone.
// - overflow on <html> stops the browser handing <body>'s overflow to the
//   window; without it the rounded corners do not clip.
export const FRAME_CSS = `
:focus:not(:focus-visible) { outline: none; }
@media (min-width: 600px) {
  html {
    overflow: hidden;
    background:
      radial-gradient(900px 600px at 18% 12%, rgba(75, 71, 214, 0.38), transparent 60%),
      radial-gradient(800px 600px at 85% 90%, rgba(142, 139, 255, 0.20), transparent 60%),
      #0e0f16;
  }
  body {
    box-sizing: content-box;
    width: 400px;
    height: min(calc(100vh - 84px), 840px) !important;
    margin: max(32px, calc((100vh - 860px) / 2)) auto 0 !important;
    border: 10px solid #08090d;
    border-radius: 48px;
    overflow: hidden !important;
    transform: translateZ(0);
    box-shadow:
      0 0 0 1.5px rgba(255, 255, 255, 0.14),
      0 40px 90px rgba(0, 0, 0, 0.55),
      0 0 120px rgba(75, 71, 214, 0.25);
  }
}
@media (min-width: 1180px) {
  html::before,
  html::after {
    position: fixed;
    left: calc(50% - 590px);
    width: 310px;
    font-family: Inter, -apple-system, 'Segoe UI', Roboto, sans-serif;
  }
  html::before {
    content: 'CallSaathi';
    bottom: 50%;
    margin-bottom: 14px;
    color: #ffffff;
    font-size: 44px;
    font-weight: 700;
    letter-spacing: -1px;
  }
  html::after {
    content: 'A voice agent that answers your phone when you can\\2019t.';
    top: 50%;
    color: rgba(255, 255, 255, 0.66);
    font-size: 18px;
    line-height: 27px;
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
