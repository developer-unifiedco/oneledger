const paths = {
  wallet: "M4 6h16v13H4zM4 6l13-3 1 3M20 11h-6v5h6M16 13.5h.1",
  check: "m5 12 4 4L19 6",
  printer: "M7 8V3h10v5M7 17H4V8h16v9h-3M7 14h10v7H7zM8 11h.01",
  ledgerMark: "m5 19 14-14M6 8h10M9 16h9",

  search: "M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0",
  bell: "M5 16h14l-2-3v-3a5 5 0 0 0-10 0v3z M10 20q2 2 4 0",
  settings:
    "m10 3 4 0 1 3 3-1 2 3-2 3 3 2-1 4-3 0-1 3-4 1-2-3-3 1-2-3 2-3-2-2 1-4 3 0z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  arrow: "M5 12h14m-5-5 5 5-5 5",
  diagonal: "M6 18 18 6 M7 6h11v11",
  down: "m6 9 6 6 6-6",
  left: "m14 6-6 6 6 6",
  right: "m10 6 6 6-6 6",
  plus: "M12 5v14M5 12h14",
  close: "m6 6 12 12M18 6 6 18",
  export: "M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5",
  bank: "m3 8 9-5 9 5z M6 10v7m6-7v7m6-7v7M3 20h18",
  card: "M3 5h18v14H3z M3 10h18m-15 5h4",
  upi: "m13 2-9 12h7l-1 8 10-14h-8z",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 6v6l4 2",
  trend: "m3 16 6-6 4 4 7-8m-5 0h5v5",
  layers: "m2 8 10-5 10 5-10 5z M3 12l9 5 9-5 M3 16l9 5 9-5",
} as const;
export type IconName = keyof typeof paths;
export function Icon({ name, size = 17 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
