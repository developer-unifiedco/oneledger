// Each registered accent appears in Settings and recolors the cards, charts, map and motion.
export const themes = {
  fusion: { name: "Fusion orange", accent: "#f2672e", deep: "#d64e1c" },
  iris: { name: "Iris violet", accent: "#8863e1", deep: "#623db8" },
  tide: { name: "Tide teal", accent: "#219980", deep: "#116c61" },
};
export type Theme = keyof typeof themes;
