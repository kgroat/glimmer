import "./style.css";
import { Sound } from "./audio/sound.ts";
import { Game } from "./engine/game.ts";
import { App } from "./ui/app.ts";
import { loadSave, storeSave } from "./ui/saves.ts";
import { applySettings, loadSettings } from "./ui/settings.ts";

const AUTOSAVE_MS = 30_000;

const settings = loadSettings();
applySettings(settings);

const { state, savedAt } = loadSave();
const game = new Game(state);
game.update(Date.now() - savedAt);

const sound = new Sound(settings.volumes);
for (const type of ["pointerdown", "keydown"]) addEventListener(type, () => sound.unlock());

const app = new App(game, sound, settings);
app.start();

const save = () => storeSave(game.state);
setInterval(save, AUTOSAVE_MS);
addEventListener("pagehide", save);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) save();
});
game.on((event) => {
  if (event.type === "sung") save();
});

/** Hidden developer panel: open the page with `?dev`, or press the backquote key. */
async function openDevPanel(): Promise<void> {
  const { toggleDevPanel } = await import("./dev/panel.ts");
  toggleDevPanel(game, app);
}
if (new URLSearchParams(location.search).has("dev")) void openDevPanel();
addEventListener("keydown", (event) => {
  const typing = event.target instanceof HTMLTextAreaElement;
  if (event.code === "Backquote" && !typing) void openDevPanel();
});
