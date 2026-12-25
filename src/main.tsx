import { Component, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "@fontsource-variable/inter/wght.css";
import "@fontsource/jetbrains-mono/latin-500.css";
import "./index.css";
import "./optics.css";
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main className="onboard">
        <div className="intro">
          <h1>Viewfinder stopped.</h1>
          <button className="primary" onClick={() => location.reload()}>
            Reload RETICLE
          </button>
        </div>
      </main>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById("root")!).render(
  <Boundary>
    <App />
  </Boundary>,
);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  void navigator.serviceWorker
    .register(import.meta.env.BASE_URL + "sw.js")
    .catch(console.warn);
