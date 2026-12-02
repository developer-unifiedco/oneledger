// A little desktop receipt printer keeping watch over the ledger.
export function LedgerScene() {
  return <svg className="ledger-scene" viewBox="0 0 500 245" aria-hidden="true" preserveAspectRatio="xMidYMax meet">
    <defs>
      <linearGradient id="moon" x2=".8" y2="1"><stop stopColor="#f3e4d2"/><stop offset="1" stopColor="var(--horizon)"/></linearGradient>
      <linearGradient id="body" x2=".7" y2="1"><stop stopColor="#f8e4be"/><stop offset=".55" stopColor="#e5bc92"/><stop offset="1" stopColor="#b78574"/></linearGradient>
      <linearGradient id="side" x2="1" y2="1"><stop stopColor="#ba9782"/><stop offset="1" stopColor="#856b73"/></linearGradient>
      <pattern id="dust" width="51" height="43" patternUnits="userSpaceOnUse"><circle cx="12" cy="11" r=".8" fill="#e3dff8"/><circle cx="39" cy="33" r=".55" fill="#fff"/></pattern>
    </defs>
    <rect width="500" height="245" fill="url(#dust)" opacity=".65"/>
    <circle cx="350" cy="92" r="67" fill="url(#moon)" opacity=".88"/>
    <g fill="none" stroke="#f2e4ff" opacity=".35" strokeWidth=".8"><ellipse cx="348" cy="93" rx="99" ry="20" transform="rotate(-18 348 93)"/><path d="M151 44v10m-5-5h10m294-21v7m-3.5-3.5h7"/></g>
    <path d="m0 180 78-29 34 9 64-40 32 15 41-27 37 23 69-43 65 40 45-17 35 13v121H0z" fill="var(--horizon)" opacity=".65"/>
    <path d="m0 205 69-21 68 6 84-47 53 14 51-25 46 17 76-33 53 16v113H0z" fill="#544e70"/>
    <path d="m0 231 75-24 76 3 59-26 66 2 72-20 65 5 87-24v98H0z" fill="#39394e"/>
    <path d="m92 245 148-47 98 5 92-22 70 7v57z" fill="#282c3a"/>
    <g stroke="#a299ad" strokeWidth="1.3" fill="none" opacity=".38"><path d="m57 220 51-13 47 2 35-12m167-49 36-12 27 1 32-13m-56 60 41-11 41 4m-324 65 50-16 20 1m128-9 44-8 51 2"/></g>
    <g fill="#bec0bb" opacity=".45"><ellipse cx="394" cy="225" rx="8" ry="2"/><ellipse cx="188" cy="235" rx="4" ry="1.3"/></g>
    <ellipse cx="280" cy="218" rx="66" ry="9" fill="#191c2a" opacity=".72"/>
    <g className="printer">
      <g stroke="#514657" strokeWidth="7" strokeLinecap="round"><path d="m249 189-3 20m54-20 6 17"/></g>
      <g fill="#9992b0" stroke="#454152" strokeWidth="2"><path d="M246 204q-20-2-22 11 14 6 29 1l-1-10z"/><path d="M306 201q17-2 20 9-7 7-24 5l-3-9z"/></g>
      <g stroke="#635460" strokeWidth="7" fill="none" strokeLinecap="round"><path d="M236 150q-14 2-16 18"/><path d="M326 138q17 1 21-15"/></g>
      <g fill="#dbbaa4" stroke="#655565" strokeWidth="2"><circle cx="219" cy="169" r="6"/><circle cx="348" cy="121" r="6"/></g>
      <path d="m228 117 22-17q4-4 10-4l57 5q8 0 10 9l4 65q0 7-6 11l-20 12-8-72z" fill="url(#side)" stroke="#544955" strokeWidth="2"/>
      <path d="m232 113 58 5q12 1 13 13l4 55q1 14-11 14l-59-6q-11-1-12-12l-4-56q-1-11 11-13z" fill="url(#body)" stroke="#655667" strokeWidth="2"/>
      <path d="m237 128 48 4q7 1 7 8l2 21q1 7-7 7l-48-4q-7 0-7-8l-2-21q0-7 7-7z" fill="#30383e" stroke="#a78576" strokeWidth="3"/>
      <g className="printer-eyes" stroke="#a6f1ce" strokeWidth="6" strokeLinecap="round"><path d="m246 141 .5 7m29-5 .5 7"/></g>
      <path d="M252 153q7 7 14 1" fill="none" stroke="#a6f1ce" strokeWidth="2.5" strokeLinecap="round"/>
      <path d="m239 177 22 2m-22 3 16 1" stroke="#967f78" strokeWidth="2" strokeLinecap="round"/>
      <circle cx="286" cy="183" r="4" fill="#82baa3" stroke="#887a70"/>
      <path d="m244 109 17-6 43 4-13 7z" fill="#524956"/>
      <path d="M250 108q9-17 0-38l6 3 5-4 6 4 5-4 6 4 5-3 7 2q10 21-1 40z" fill="#fff0d8" stroke="#b5a494" strokeWidth="1.3"/>
      <path d="m259 80 23 2m-22 4 16 1m-15 5 20 1m-20 5 13 1" stroke="#bda89a" strokeWidth="2"/>
      <path d="m314 153 8-4m-8 9 8-4m-8 9 8-4" stroke="#756775" strokeWidth="2"/>
    </g>
  </svg>;
}
