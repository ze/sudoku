import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { MantineProvider, useMantineColorScheme } from "@mantine/core";
import "@mantine/core/styles.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import App from "./App";
import { initialTheme } from "./theme";
import "./index.css";

function ThemeSync() {
  const { colorScheme } = useMantineColorScheme();

  useEffect(() => {
    document.documentElement.dataset.theme = colorScheme;
    localStorage.setItem("sudoku-theme", colorScheme);
  }, [colorScheme]);

  return null;
}

function Shell() {
  return (
    <MantineProvider
      theme={{
        fontFamily: "'IBM Plex Sans', system-ui, sans-serif",
        primaryColor: "blue",
      }}
    >
      <ThemeSync />
      <App />
    </MantineProvider>
  );
}

document.documentElement.dataset.mantineColorScheme = initialTheme();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Shell />
  </StrictMode>,
);
