import DarkModeOutlined from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlined from "@mui/icons-material/LightModeOutlined";
import { LOCALES, type Locale } from "@/locales";
import { usePreferences } from "@/lib/preferences";

export function LocaleSelect() {
  const { copy, locale, setLocale } = usePreferences();
  return (
    <select
      className="pill select"
      value={locale}
      onChange={(event) => setLocale(event.target.value as Locale)}
      aria-label={copy.common.language}
    >
      {Object.keys(LOCALES).map((option) => (
        <option key={option} value={option}>
          {option.toUpperCase()}
        </option>
      ))}
    </select>
  );
}

export function ThemeButton() {
  const { copy, theme, toggleTheme } = usePreferences();
  const label = theme === "dark" ? copy.common.themeLight : copy.common.themeDark;
  const Icon = theme === "dark" ? LightModeOutlined : DarkModeOutlined;
  return (
    <button type="button" className="icon-button" onClick={toggleTheme} aria-label={label} title={label}>
      <Icon sx={{ fontSize: 18 }} />
    </button>
  );
}
