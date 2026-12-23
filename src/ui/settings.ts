import type { Volumes } from "../audio/sound.ts";

export interface Settings {
  volumes: Volumes;
  /** Whole pixels for each pixel of the font, so letters stay sharp. */
  textScale: 3 | 4 | 5;
  /** `null` follows the system. */
  calm: boolean | null;
}

const KEY = "glimmer.settings";

const DEFAULTS: Settings = {
  volumes: { stones: 0.7, effects: 0.7, voice: 0.8 },
  textScale: 3,
  calm: null,
};

export function loadSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>;
    return { ...DEFAULTS, ...saved, volumes: { ...DEFAULTS.volumes, ...saved.volumes } };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export function storeSettings(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Private windows can refuse. The settings still work until the tab closes.
  }
}

export const isCalm = (settings: Settings): boolean =>
  settings.calm ?? matchMedia("(prefers-reduced-motion: reduce)").matches;

export function applySettings(settings: Settings): void {
  const root = document.documentElement;
  root.style.setProperty("--text-scale", String(settings.textScale));
  root.classList.toggle("calm", isCalm(settings));
}
