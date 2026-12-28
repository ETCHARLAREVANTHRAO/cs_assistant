const repeatArt = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const art = (v, body, cls = "figure") =>
  `<svg aria-hidden="true" class="${cls}" viewBox="${v}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const pathArt = (d, c = "") => `<path d="${d}" class="${c}"/>`;
const nodeArt = (x, y, i, r = 4) =>
  `<circle class="lit" style="--i:${i}" cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`;
function figure(k) {
  const defs = `<defs><linearGradient id="glass" x2=".85" y2="1"><stop stop-color="currentColor" stop-opacity=".55"/><stop offset=".56" stop-color="#637df0" stop-opacity=".29"/><stop offset="1" stop-color="#161f4e" stop-opacity=".95"/></linearGradient></defs>`;
  const tile = (x, y, w, h, r = 8) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#glass)"/>`;
  const lines = (x, y) =>
    repeatArt(4, (i) => pathArt(`M${x} ${y + i * 10}h${[32, 47, 42, 23][i]}`));
  const spark = pathArt(
    "M0 -21 Q2 -2 20 0 Q2 2 0 21 Q-2 2 -20 0 Q-2 -2 0 -21Z",
    "spark",
  );
  let body = "";
  switch (k) {
    case 0:
      body = `<g transform="translate(25 16) skewY(-9)">${repeatArt(3, (i) => `<g class="levitate" style="--i:${i}" transform="translate(${i * 16} ${26 - i * 7})">${tile(0, 0, 78, 88)}${lines(14, 23)}${pathArt("M14 68h18")}</g>`)}</g><g class="scan">${pathArt("M38 35L159 16", "ray")}</g>${repeatArt(4, (i) => nodeArt(161 + i * 11, 67 - i * 4, i, 2.6))}`;
      break;
    case 1:
      body =
        tile(13, 24, 143, 100, 14) +
        pathArt("M13 49H156M42 16v16M126 16v16") +
        repeatArt(
          15,
          (i) =>
            `<rect class="lit" style="--i:${i}" x="${29 + (i % 5) * 25}" y="${60 + Math.floor(i / 5) * 19}" width="11" height="9" rx="2" fill="currentColor"/>`,
        ) +
        `<g class="levitate">${tile(128, 74, 49, 47, 15)}${pathArt("M140 96l9 9 16-18", "check")}</g>`;
      break;
    case 2:
    case 8:
      body =
        repeatArt(9, (i) => {
          let x = 102 + 80 * Math.cos(i * 0.698),
            y = 71 + 55 * Math.sin(i * 0.698);
          return (
            pathArt(`M${x} ${y}L102 71`, "signal") +
            nodeArt(x, y, i, 3 + (i % 3))
          );
        }) +
        tile(68, 38, 68, 66, 18) +
        `<g transform="translate(102 71)">${spark}</g>`;
      break;
    case 3:
      body =
        repeatArt(7, (i) => tile(6 + i * 28, 81, 24, 27, 5)) +
        repeatArt(
          7,
          (i) =>
            `<text x="${18 + i * 28}" y="99" stroke="none" fill="currentColor" text-anchor="middle" font-size="12">${[2, 6, 9, 15, 23, 30, 41][i]}</text>`,
        ) +
        `<g class="trace">${pathArt("M102 28V69m-7-7 7 7 7-7", "ray")}${tile(90, 81, 24, 27, 5)}</g>`;
      break;
    case 4:
      body = repeatArt(
        3,
        (i) =>
          `<g transform="rotate(${i * 14 - 14} 93 126) translate(${i * 18} 0)"><g class="levitate" style="--i:${i}">${tile(35, 21, 80, 105)}${i === 2 ? '<g transform="translate(75 67)">' + spark + "</g>" + pathArt("M53 102h44") : ""}</g></g>`,
      );
      break;
    case 5:
      body =
        tile(14, 15, 120, 108) +
        repeatArt(
          3,
          (i) =>
            `<g transform="translate(32 ${38 + i * 30})">${tile(0, -8, 16, 16, 5)}${pathArt("M30 0h52")}${i === 1 ? pathArt("M2 -1l6 6 13-16", "check") : ""}</g>`,
        ) +
        `<g class="levitate">${tile(110, 54, 70, 70, 35)}${pathArt("M145 61v5M145 112v5M117 89h5M168 89h5")}<path class="hand" d="M145 89v-17"/></g>`;
      break;
    case 6:
      body =
        repeatArt(6, (i) => {
          const h = [24, 47, 38, 65, 57, 88][i];
          return `<g class="grow" style="--i:${i}">${tile(13 + i * 29, 125 - h, 19, h, 4)}</g>`;
        }) +
        pathArt("M12 81L49 53 79 64 111 33 135 42 176 12m-16 0h16v16", "check");
      break;
    default:
      body =
        repeatArt(
          3,
          (i) =>
            `<g transform="translate(0 ${i * 24})"><g class="levitate" style="--i:${i}"><path d="M12 46L99 10 186 46 99 82Z" fill="url(#glass)"/>${pathArt("M12 46L99 82 186 46", "signal")}</g></g>`,
        ) + nodeArt(99, 46, 0, 6);
  }
  return art("0 0 208 144", defs + body);
}
const glyphs = [
  "M4 5h24v16H14l-7 6v-6H4z M10 11h12M10 15h7",
  "M6 3h13l7 7v19H6z M19 3v8h7M11 16h10M11 21h7",
  "M16 9Q10 5 2 7v19q8-2 14 2 6-4 14-2V7q-8-2-14 2v19",
  "M11 23C11 18 6 18 6 12A10 10 0 1 1 26 12C26 18 21 18 21 23z M12 28h8",
  "M4 7h24v21H4zM4 13h24M10 3v7M22 3v7M11 20l4 4 7-8",
  "M4 5h6v22H4zM13 5h5v22h-5zM21 7l4-1 5 20-4 1z",
  "M6 5h20v24H6zM11 3h10v6H11zM11 18l4 4 7-9",
  "M22 22l7 7M25 14a11 11 0 1 1-22 0 11 11 0 1 1 22 0M9 14h10M14 9v10",
  "M4 29V18h5v11zM14 29V12h5v17zM24 29V4h5v25z",
  "M5 13h22v16H5zM10 13V9a6 6 0 1 1 12 0v4M16 19v4",
  "M4 4h10v10H4zM19 4h9v7h-9zM4 19h10v9H4zM19 16h9v12h-9z",
  "M16 22V3M8 11l8-8 8 8M4 20v8h24v-8",
  "M16 2l3 11 11 3-11 3-3 11-3-11-11-3 11-3z",
  "M4 4h24v17H4zM16 21v6M10 27h12M21 13h9v16h-9z",
];
export function illustrate(n, study, stack, how, why, end) {
  if (n < 2) return;
  if (study || n === 9 || n === 10 || n === end) {
    const holder = stack.querySelector(".sheet>div,.finish");
    holder.insertAdjacentHTML(
      "afterbegin",
      figure(n === end ? 7 : n - 2).replaceAll("glass", "glass" + n),
    );
  }
  stack.querySelectorAll(".grid section").forEach((el, i) => {
    const j = Number(el.querySelector("strong")?.textContent || 1) - 1;
    const icon =
      n === end + 1
        ? [2, 10, 9][i]
        : n < how
          ? j
          : n < why
            ? [9, 10, 11, 2, 8][j]
            : [12, 7, 6, 8, 4, 13][j];
    el.style.setProperty("--delay", i * 110 + "ms");
    el.insertAdjacentHTML(
      "afterbegin",
      art("0 0 32 32", pathArt(glyphs[icon], "ink"), "glyph"),
    );
  });
}
export function addWaves(page) {
  const tide = document.createElement("div");
  tide.id = "tide";
  tide.innerHTML = art(
    "0 0 1440 300",
    repeatArt(
      24,
      (i) =>
        `<path style="--i:${i}" d="M-50 ${135 + i * 6} C280 ${-110 + i * 15} 490 ${440 - i * 10} 855 ${204 + i * 4} S1220 ${-64 + i * 18} 1530 ${110 + i * 7}"/>`,
    ),
    "weave",
  );
  tide.firstChild.setAttribute("preserveAspectRatio", "none");
  page.append(tide);
}
