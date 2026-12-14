export const themes = [
  {
    id: "light",
    label: "Aydınlık",
    dark: false,
    bg: "#ffffff",
    accent: "#6d44e8",
  },
  {
    id: "rose",
    label: "Gül Kurusu",
    dark: false,
    bg: "#fff8f9",
    accent: "#d93664",
  },
  {
    id: "dark",
    label: "Gece Moru",
    dark: true,
    bg: "#111118",
    accent: "#a78bfa",
  },
  {
    id: "emerald",
    label: "Zümrüt",
    dark: true,
    bg: "#0c1412",
    accent: "#34d399",
  },
  {
    id: "ocean",
    label: "Okyanus",
    dark: true,
    bg: "#0b1220",
    accent: "#38bdf8",
  },
  {
    id: "sunset",
    label: "Günbatımı",
    dark: true,
    bg: "#181112",
    accent: "#fb923c",
  },
] as const;

export type ThemeId = (typeof themes)[number]["id"];

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return themes.some((t) => t.id === value);
}

export function isDarkTheme(id: ThemeId): boolean {
  return themes.find((t) => t.id === id)?.dark ?? false;
}

export function resolveInitialTheme(): ThemeId {
  if (typeof localStorage !== "undefined") {
    const saved = localStorage.getItem("skin-theme");
    if (isThemeId(saved)) return saved;
  }
  if (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}
