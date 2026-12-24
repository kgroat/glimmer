import { type RuneId, RUNES } from "../content/runes.ts";
import { CRACK, SPRITES } from "../content/sprites.ts";

const SVG = "http://www.w3.org/2000/svg";

const rowsOf = (drawing: string): string[] => drawing.trim().split(/\s+/);

/** Turns a drawing made of letters into one crisp path for each letter used. */
function drawPixels(drawing: string, className: string): SVGSVGElement {
  const rows = rowsOf(drawing);
  const paths = new Map<string, string>();
  for (const [y, row] of rows.entries()) {
    for (const run of row.matchAll(/([^.])\1*/g)) {
      const [pixels, letter = ""] = run;
      const path = `M${run.index} ${y}h${pixels.length}v1h-${pixels.length}z`;
      paths.set(letter, (paths.get(letter) ?? "") + path);
    }
  }

  const svg = document.createElementNS(SVG, "svg");
  const width = rows[0]?.length ?? 0;
  svg.setAttribute("viewBox", `0 0 ${width} ${rows.length}`);
  svg.setAttribute("class", className);
  svg.setAttribute("shape-rendering", "crispEdges");
  svg.style.setProperty("--w", String(width));
  svg.style.setProperty("--h", String(rows.length));
  for (const [letter, d] of paths) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", d);
    if (letter !== "#") path.setAttribute("class", `px-${letter}`);
    svg.append(path);
  }
  return svg;
}

export function glyph(rune: RuneId, known: boolean): SVGSVGElement {
  const svg = drawPixels(RUNES[rune].glyph, "glyph");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", known ? `${rune}, ${RUNES[rune].means}` : "a mark you can't read");
  return svg;
}

export function sprite(name: keyof typeof SPRITES): SVGSVGElement {
  const svg = drawPixels(SPRITES[name], "sprite");
  svg.setAttribute("aria-hidden", "true");
  return svg;
}

/** The seam across a broken stone. It's laid over the stone's own drawing. */
export function crack(): SVGSVGElement {
  const svg = drawPixels(CRACK, "sprite seam");
  svg.setAttribute("aria-hidden", "true");
  return svg;
}
