export const icon = (d) =>
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  d +
  '"/></svg>';
export const shield = icon("M12 2L3 6v5q0 7 9 11 9-4 9-11V6Z M8 12l3 3 5-6");
export const arrow = icon("M21 12H3m7-7-7 7 7 7");
export function portrait(i) {
  const bg = ["#ffe6ce", "#dce9fa", "#e4e0fa"][i],
    shirt = ["#ff7924", "#335687", "#8457ac"][i],
    skin = ["#f6b27f", "#e69c71", "#ffc59e"][i],
    hair = ["#282529", "#372622", "#66392e"][i];
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><clipPath id="a${i}"><circle cx="50" cy="50" r="50"/></clipPath><g clip-path="url(#a${i})"><rect width="100" height="100" fill="${bg}"/>
${i === 2 ? '<path fill="#512e27" d="M19 78Q26 67 24 40C21 1 79 2 77 42Q75 66 83 80L50 95Z"/>' : ""}
<path fill="${shirt}" d="M9 106Q10 81 40 76H60Q90 81 91 106"/>
<path fill="${skin}" d="M40 60V77Q50 92 60 77V60"/><path fill="#b36140" opacity=".46" d="M40 62V73Q52 81 60 70V62"/>
<g fill="${skin}"><ellipse cx="30" cy="48" rx="6" ry="8"/><ellipse cx="70" cy="48" rx="6" ry="8"/><rect x="29" y="21" width="42" height="51" rx="21"/></g>
<path fill="${hair}" d="${["M29 49Q21 28 28 24Q24 15 34 16Q38 7 47 13Q56 6 62 14Q77 14 73 26Q79 32 70 48L66 32Q45 37 35 30Z", "M29 48Q21 27 32 22C40 7 61 19 69 10Q83 24 71 45L66 30Q52 35 34 32Z M30 48Q34 58 39 58Q51 51 61 58Q66 58 70 48Q70 74 50 74Q30 74 30 48", "M27 48Q21 14 49 15Q77 11 73 48Q58 42 55 27Q49 39 27 48"][i]}"/>
<g fill="#292324"><ellipse cx="41" cy="47" rx="1.9" ry="2.6"/><ellipse cx="59" cy="47" rx="1.9" ry="2.6"/></g>
<g stroke-linecap="round" fill="none"><path stroke="${hair}" stroke-width="2.4" d="M37 41q4-3 8-1m10 0q4-2 8 1"/><path stroke="#c57756" stroke-width="1.5" d="M50 48l-2 5h4"/>
<path stroke="${i === 1 ? "#fff" : "#802e28"}" stroke-width="2" d="M45 59q5 5 10 0"/>
${i === 1 ? '<path stroke="#212328" stroke-width="2" d="M32 43h16q0 11-8 11t-8-11M52 43h16q0 11-8 11t-8-11M48 46h4"/>' : ""}
${i === 2 ? '<g fill="#ffcf58"><circle cx="29" cy="56" r="3"/><circle cx="71" cy="56" r="3"/></g>' : '<path stroke="#0002" stroke-width="3" d="M36 78q14 20 28 0"/>'}</g></g></svg>`;
}
