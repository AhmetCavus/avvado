import { createTheme } from "@mui/material/styles";

/** MUI needs real colours to compute states; they match styles/tokens.css. */
const PALETTES = {
  light: {
    background: { default: "#faf8f1", paper: "#fffefa" },
    text: { primary: "#22241a", secondary: "#5c6050" },
    primary: { main: "#3f6b2a", contrastText: "#ffffff" },
    secondary: { main: "#b34c0b", contrastText: "#ffffff" },
    success: { main: "#2b7046" },
    warning: { main: "#b34c0b", contrastText: "#ffffff" },
    error: { main: "#993e42" },
    divider: "#dcd9c8"
  },
  dark: {
    background: { default: "#14150f", paper: "#1f2018" },
    text: { primary: "#f3f1e4", secondary: "#b2b3a1" },
    primary: { main: "#a5d077", contrastText: "#16210c" },
    secondary: { main: "#ffa566", contrastText: "#2a1606" },
    success: { main: "#82d49c" },
    warning: { main: "#ffa566", contrastText: "#2a1606" },
    error: { main: "#ff9c9c" },
    divider: "#393b2e"
  }
};

const heading = { fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.15 };

export const createAppTheme = (mode: "light" | "dark") =>
  createTheme({
    palette: { mode, ...PALETTES[mode] },
    shape: { borderRadius: 12 },
    typography: {
      fontFamily: "var(--sans)",
      h1: { ...heading, fontSize: "2.6rem", marginBottom: 8 },
      h4: { ...heading, fontSize: "2rem" },
      h5: { ...heading, fontSize: "1.6rem" },
      h6: { ...heading, fontSize: "1.15rem" },
      button: { textTransform: "none", fontWeight: 600 }
    },
    components: {
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: { root: { borderRadius: 999, paddingInline: 20 } }
      },
      MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
      MuiCard: {
        defaultProps: { variant: "outlined" },
        styleOverrides: { root: { borderRadius: 20, boxShadow: "var(--shade)" } }
      },
      MuiDialog: { styleOverrides: { paper: { borderRadius: 20 } } },
      MuiChip: { styleOverrides: { root: { fontWeight: 600 } } },
      MuiOutlinedInput: { styleOverrides: { root: { backgroundColor: "var(--input)" } } }
    }
  });
