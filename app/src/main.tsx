import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import { App } from "./App";
import { SessionProvider } from "./auth/SessionContext";
import { createAppTheme } from "./design-system/theme";
import { PreferencesProvider, usePreferences } from "./lib/preferences";

import "./styles/tokens.css";
import "./styles/family.css";

const themes = { light: createAppTheme("light"), dark: createAppTheme("dark") };

function ThemedApp() {
  const { theme } = usePreferences();
  return (
    <ThemeProvider theme={themes[theme]}>
      <BrowserRouter>
        <SessionProvider>
          <App />
        </SessionProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <PreferencesProvider>
      <ThemedApp />
    </PreferencesProvider>
  </React.StrictMode>
);
