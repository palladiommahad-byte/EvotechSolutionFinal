import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "./i18n/config";

// iPhone / iPad Safari zooms the page when a focused field's text is under 16px.
// maximum-scale=1 stops that (pinch zoom still works there). Only applied to
// iOS: on Android it would block pinch zoom.
const isIOS = /iP(ad|hone|od)/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
if (isIOS) {
  document
    .querySelector('meta[name="viewport"]')
    ?.setAttribute("content", "width=device-width, initial-scale=1.0, maximum-scale=1");
}

// Scrolling the mouse wheel over a focused <input type="number"> silently changes its
// value by `step` (e.g. 100 -> 99.90 after a few notches). Blur the field instead so the
// page scrolls and the typed amount stays exactly as entered.
document.addEventListener(
  "wheel",
  (e) => {
    const el = document.activeElement;
    if (el instanceof HTMLInputElement && el.type === "number" && el === e.target) {
      el.blur();
    }
  },
  { passive: true }
);

// Same problem with the keyboard: ArrowUp/ArrowDown step the value. Disable it so
// the amount only changes when the user types it.
document.addEventListener("keydown", (e) => {
  const el = e.target;
  if (
    el instanceof HTMLInputElement &&
    el.type === "number" &&
    (e.key === "ArrowUp" || e.key === "ArrowDown")
  ) {
    e.preventDefault();
  }
});

try {
  const rootElement = document.getElementById("root");
  if (!rootElement) {
    throw new Error("Root element not found. Make sure index.html has a div with id='root'");
  }
  
  const root = createRoot(rootElement);
  root.render(<App />);
} catch (error) {
  console.error("Failed to render app:", error);
  const errorMessage = error instanceof Error ? error.message : String(error);
  const errorStack = error instanceof Error ? error.stack : '';
  
  document.body.innerHTML = `
    <div style="display: flex; align-items: center; justify-content: center; min-height: 100vh; font-family: sans-serif; background: #f3f4f6;">
      <div style="text-align: center; padding: 2rem; max-width: 600px;">
        <h1 style="color: #dc2626; margin-bottom: 1rem; font-size: 1.5rem; font-weight: bold;">Failed to load application</h1>
        <p style="color: #6b7280; margin-bottom: 0.5rem; font-size: 1rem;">${errorMessage}</p>
        ${errorStack ? `<pre style="text-align: left; background: #1f2937; color: #f3f4f6; padding: 1rem; border-radius: 0.375rem; overflow-x: auto; font-size: 0.75rem; margin: 1rem 0;">${errorStack}</pre>` : ''}
        <button onclick="window.location.reload()" style="padding: 0.5rem 1rem; background: #2563eb; color: white; border: none; border-radius: 0.375rem; cursor: pointer; font-size: 1rem;">
          Reload Page
        </button>
      </div>
    </div>
  `;
}
