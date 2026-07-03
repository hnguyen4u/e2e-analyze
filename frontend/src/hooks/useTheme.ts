import { useEffect, useState } from "react";

export type ThemePref = "auto" | "light" | "dark";

const KEY = "theme";

function apply(pref: ThemePref) {
  const light =
    pref === "light" ||
    (pref === "auto" && window.matchMedia("(prefers-color-scheme: light)").matches);
  document.documentElement.dataset.theme = light ? "light" : "dark";
}

/** Appearance preference (light / dark / auto), persisted and system-aware. */
export function useTheme(): [ThemePref, (pref: ThemePref) => void] {
  const [pref, setPref] = useState<ThemePref>(() => {
    const stored = localStorage.getItem(KEY);
    return stored === "light" || stored === "dark" ? stored : "auto";
  });

  useEffect(() => {
    localStorage.setItem(KEY, pref);
    apply(pref);
    if (pref !== "auto") return;
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => apply("auto");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [pref]);

  return [pref, setPref];
}
