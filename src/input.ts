const JUMP_KEYS = new Set<string>(["Space", "KeyW", "ArrowUp"]);
const BITE_KEYS = new Set<string>(["KeyJ", "KeyK", "KeyX", "KeyZ", "ShiftLeft", "ShiftRight"]);
const LEFT_KEYS = new Set<string>(["ArrowLeft", "KeyA"]);
const RIGHT_KEYS = new Set<string>(["ArrowRight", "KeyD"]);

export class Input {
  down = new Set<string>();
  pressed = new Set<string>();
  touch: Record<string, boolean> = { left: false, right: false, jump: false, bite: false };
  touchPressed = { jump: false, bite: false };
  any = false;
  enabled = true;

  constructor() {
    this.bind();
  }

  bind() {
    window.addEventListener("keydown", (e) => {
      if (!this.enabled) return;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
      this.any = true;
    });
    window.addEventListener("keyup", (e) => this.down.delete(e.code));
    window.addEventListener("blur", () => this.down.clear());

    const setTouch = (name: string, value: boolean) => {
      if (!this.enabled) return;
      if (value && !this.touch[name] && (name === "jump" || name === "bite")) {
        this.touchPressed[name] = true;
      }
      this.touch[name] = value;
      this.any = true;
    };

    document.querySelectorAll("[data-touch]").forEach((btn) => {
      const name = btn.getAttribute("data-touch") || "";
      const start = (e: Event) => {
        e.preventDefault();
        setTouch(name, true);
      };
      const end = (e: Event) => {
        e.preventDefault();
        setTouch(name, false);
      };
      btn.addEventListener("pointerdown", start);
      btn.addEventListener("pointerup", end);
      btn.addEventListener("pointerleave", end);
      btn.addEventListener("pointercancel", end);
    });
  }

  beginFrame() {}

  endFrame() {
    this.pressed.clear();
    this.touchPressed.jump = false;
    this.touchPressed.bite = false;
  }

  left() {
    if (!this.enabled) return false;
    return this.touch.left || [...LEFT_KEYS].some((k) => this.down.has(k));
  }

  right() {
    if (!this.enabled) return false;
    return this.touch.right || [...RIGHT_KEYS].some((k) => this.down.has(k));
  }

  jumpHeld() {
    if (!this.enabled) return false;
    return this.touch.jump || [...JUMP_KEYS].some((k) => this.down.has(k));
  }

  jumpPressed() {
    if (!this.enabled) return false;
    return this.touchPressed.jump || [...JUMP_KEYS].some((k) => this.pressed.has(k));
  }

  bitePressed() {
    if (!this.enabled) return false;
    return this.touchPressed.bite || [...BITE_KEYS].some((k) => this.pressed.has(k));
  }

  pressedCode(code: string) {
    return this.enabled && this.pressed.has(code);
  }

  leftPressed() {
    if (!this.enabled) return false;
    return [...LEFT_KEYS].some((k) => this.pressed.has(k));
  }

  rightPressed() {
    if (!this.enabled) return false;
    return [...RIGHT_KEYS].some((k) => this.pressed.has(k));
  }

  confirmPressed() {
    if (!this.enabled) return false;
    return this.jumpPressed() || this.pressed.has("Enter") || this.bitePressed();
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (!on) {
      this.down.clear();
      this.pressed.clear();
      this.touch.left = this.touch.right = this.touch.jump = this.touch.bite = false;
    }
  }
}
