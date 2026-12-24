import { Game } from "./game";
import { buildHydratedPack } from "./sprite/assets32";
import { loadPack, setHydratedDefaults } from "./sprite/store";
import { SpriteStudio } from "./studio/studio";
import "./studio/studio.css";

const canvas = document.getElementById("game") as HTMLCanvasElement;

async function start(): Promise<void> {
  try {
    const hydrated = await buildHydratedPack();
    setHydratedDefaults(hydrated);
  } catch (err) {
    console.error("32-bit sprite sheets failed to load", err);
  }
  loadPack();

  const game = new Game(canvas);
  const studioRoot = document.getElementById("studio-root") as HTMLElement;
  const studio = new SpriteStudio(
    studioRoot,
    () => {
      game.setStudioOpen(false);
      if (location.hash === "#studio" || location.pathname.endsWith("/studio") || location.pathname.endsWith("/studio/")) {
        history.replaceState(null, "", "./");
      }
    },
    () => {
      game.setStudioOpen(false);
      history.replaceState(null, "", "./");
    },
  );

  function openStudio(): void {
    game.setStudioOpen(true);
    studio.show("vampire");
    if (!location.hash.includes("studio")) history.replaceState(null, "", "#studio");
  }

  document.getElementById("studio-btn-title")?.addEventListener("click", openStudio);
  document.getElementById("studio-btn-hud")?.addEventListener("click", openStudio);

  await game.boot();
  window.__frightClub = game;
  window.__spriteStudio = studio;

  const wantsStudio =
    location.hash === "#studio" ||
    location.pathname.endsWith("/studio") ||
    location.pathname.endsWith("/studio/") ||
    new URLSearchParams(location.search).has("studio");
  if (wantsStudio) openStudio();
}

void start();

declare global {
  interface Window {
    __frightClub: Game;
    __spriteStudio: SpriteStudio;
  }
}
