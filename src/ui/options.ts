import type { Channel } from "../audio/sound.ts";
import { fromText, serialize, toText } from "../engine/save.ts";
import type { Context, Panel } from "./context.ts";
import { button, el, setText, show } from "./dom.ts";
import { eraseSave, replaceSave } from "./saves.ts";
import { applySettings, isCalm, type Settings, storeSettings } from "./settings.ts";

const CHANNELS: [Channel, string][] = [
  ["stones", "the stones"],
  ["voice", "the other voice"],
  ["effects", "everything else"],
];

const TEXT_SIZES: Record<Settings["textScale"], string> = { 3: "normal", 4: "large", 5: "larger" };

export function options({ game, sound, settings, refresh }: Context): Panel {
  let open = false;
  let sure = false;

  const change = (update: () => void) => () => {
    update();
    applySettings(settings);
    storeSettings(settings);
    refresh();
  };

  const volumes = CHANNELS.map(([channel, name]) => {
    const slider = el("input", {
      type: "range",
      min: "0",
      max: "1",
      step: "0.1",
      value: String(settings.volumes[channel]),
      oninput: () => {
        settings.volumes[channel] = Number(slider.value);
        sound.setVolumes(settings.volumes);
        storeSettings(settings);
      },
    });
    return el("label", { class: "small volume" }, el("span", {}, name), slider);
  });

  const textSize = button(
    "",
    change(() => {
      settings.textScale = settings.textScale === 5 ? 3 : ((settings.textScale + 1) as 4 | 5);
    }),
    "small",
  );
  const motion = button(
    "",
    change(() => {
      settings.calm = !isCalm(settings);
    }),
    "small",
  );

  const status = el("p", { class: "small muted", aria: { live: "polite" } });
  const box = el("textarea", { rows: 3, aria: { label: "save as text" }, spellcheck: false });
  const save = button(
    "copy save",
    () => {
      box.value = toText(serialize(game.state, Date.now()));
      box.select();
      navigator.clipboard?.writeText(box.value).then(
        () => setText(status, "copied. keep it somewhere safe."),
        () => setText(status, "here it is. copy it somewhere safe."),
      );
    },
    "small",
  );
  const load = button(
    "load save",
    () => {
      if (!box.value.trim()) return setText(status, "paste a save above first.");
      try {
        replaceSave(fromText(box.value));
      } catch {
        setText(status, "that isn't a save this game can read. nothing was changed.");
      }
    },
    "small",
  );
  const erase = button(
    "",
    () => {
      if (sure) eraseSave();
      sure = !sure;
      refresh();
    },
    "small",
  );

  const toggle = button(
    "settings",
    () => {
      open = !open;
      sure = false;
      refresh();
    },
    "small quiet",
  );
  const pages = el(
    "div",
    { class: "pages" },
    ...volumes,
    el("div", { class: "actions small" }, textSize, motion),
    box,
    el("div", { class: "actions small" }, save, load, erase),
    status,
  );
  const element = el("footer", { class: "panel" }, toggle, pages);

  return {
    element,
    render() {
      show(element, game.has("counter") || game.state.keeper > 1);
      toggle.setAttribute("aria-expanded", String(open));
      show(pages, open);
      setText(textSize, `text: ${TEXT_SIZES[settings.textScale]}`);
      setText(motion, `motion: ${isCalm(settings) ? "less" : "normal"}`);
      setText(erase, sure ? "really erase everything?" : "begin again");
    },
  };
}
