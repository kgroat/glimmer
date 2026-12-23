import type { Context, Panel } from "./context.ts";
import { button, el, rebuild, show } from "./dom.ts";
import { words } from "./words.ts";

/** The star has asked something, and it'll wait as long as it takes. */
export function question({ game, refresh }: Context): Panel {
  const asked = el("p", { class: "star" });
  const answers = el("div", { class: "actions" });
  const element = el(
    "section",
    { class: "panel asked", aria: { label: "the stone is asking" } },
    asked,
    answers,
  );
  return {
    element,
    render() {
      const { question } = game;
      show(element, question !== undefined);
      if (!question) return;
      const { known } = game.state;
      rebuild(asked, JSON.stringify([question.runes, known]), () => words(question.runes, known));
      rebuild(answers, game.state.question ?? "", () =>
        question.answers.map(({ label }, index) =>
          button(label, () => {
            game.answer(index);
            refresh();
          }),
        ),
      );
    },
  };
}
