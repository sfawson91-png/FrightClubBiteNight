import { AudioBus } from "./audio";
import { CHARACTER_ORDER, characterById, isCharacterId, type CharacterId } from "./characters";
import { Input } from "./input";
import { TILE, VIEW_H, buildLevel, isOneWay, isSolid, tileAt } from "./level";
import { BUF_H, BUF_W, createBuffer } from "./pixel";
import {
  drawBackground,
  drawCharacterPreview,
  drawEnemy,
  drawFlagAndGate,
  drawFloaters,
  drawHud,
  drawParticles,
  drawPickup,
  drawPlayer,
  drawProjectile,
  drawTiles,
  VIEW_WORLD_W,
} from "./render";
import { loadBitmaps32 } from "./sprite/assets32";
import { loadPack, onPackChange } from "./sprite/store";

const PHYS = {
  gravity: 2200,
  holdGravity: 980,
  maxFall: 980,
  accel: 2100,
  airAccel: 1500,
  maxSpeed: 280,
  friction: 2400,
  airDrag: 280,
  jumpVel: -700,
  jumpCut: 0.42,
  coyote: 0.1,
  buffer: 0.12,
};

function aabb(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
}

export class Game {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  buffer: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D };
  audio = new AudioBus();
  input = new Input();
  state = "title";
  last = 0;
  time = 0;
  level: any = null;
  player: any = null;
  camX = 0;
  health = 3;
  score = 0;
  combo = 0;
  comboTimer = 0;
  elapsed = 0;
  particles: any[] = [];
  floaters: any[] = [];
  projectiles: any[] = [];
  shake = 0;
  hitstop = 0;
  flagSlide = 0;
  flagScore = 0;
  paused = false;
  studioOpen = false;
  character: CharacterId = "vampire";
  selectIndex = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D context unavailable");
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;
    this.buffer = createBuffer();
    this.bindUi();
    onPackChange(() => {
      // Sprite cache invalidation happens in the store; the next frame redraws.
    });
  }

  bindUi() {
    const unlock = () => this.audio.unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);

    document.getElementById("start-btn")?.addEventListener("click", () => this.showSelect());
    document.getElementById("resume-btn")?.addEventListener("click", () => this.setPaused(false));
    document.getElementById("pause-restart-btn")?.addEventListener("click", () => this.startRun());
    document.getElementById("win-restart-btn")?.addEventListener("click", () => this.startRun());
    document.getElementById("lose-restart-btn")?.addEventListener("click", () => this.startRun());
    document.getElementById("pause-change-btn")?.addEventListener("click", () => this.showSelect());
    document.getElementById("win-change-btn")?.addEventListener("click", () => this.showSelect());
    document.getElementById("lose-change-btn")?.addEventListener("click", () => this.showSelect());
    document.getElementById("select-back-btn")?.addEventListener("click", () => this.showTitle());
    document.getElementById("pause-btn")?.addEventListener("click", () => this.setPaused(true));
    document.getElementById("mute-btn")?.addEventListener("click", () => this.toggleMute());
    document.querySelectorAll<HTMLButtonElement>("[data-character]").forEach((card) => {
      card.addEventListener("click", () => {
        const id = card.getAttribute("data-character");
        if (!isCharacterId(id)) return;
        this.character = id;
        this.selectIndex = CHARACTER_ORDER.indexOf(id);
        this.startRun();
      });
    });
  }

  async boot() {
    try {
      await loadBitmaps32();
    } catch (err) {
      console.error(err);
    }
    loadPack();
    this.showTitle();
    requestAnimationFrame((t) => this.loop(t));
  }

  showTitle() {
    this.state = "title";
    this.level = buildLevel();
    this.resetWorld(false);
    this.setOverlay("title-screen", true);
    this.setOverlay("select-screen", false);
    this.setOverlay("pause-screen", false);
    this.setOverlay("win-screen", false);
    this.setOverlay("lose-screen", false);
    document.getElementById("hud")?.classList.add("hidden");
    document.getElementById("touch")?.classList.add("hidden");
  }

  showSelect() {
    if (this.studioOpen) return;
    this.audio.unlock();
    this.state = "select";
    this.paused = false;
    this.selectIndex = Math.max(0, CHARACTER_ORDER.indexOf(this.character));
    this.level = this.level ?? buildLevel();
    this.resetWorld(false);
    this.setOverlay("title-screen", false);
    this.setOverlay("select-screen", true);
    this.setOverlay("pause-screen", false);
    this.setOverlay("win-screen", false);
    this.setOverlay("lose-screen", false);
    document.getElementById("hud")?.classList.add("hidden");
    document.getElementById("touch")?.classList.add("hidden");
    this.syncSelectCards();
  }

  startRun() {
    if (this.studioOpen) return;
    this.audio.unlock();
    this.audio.start();
    this.level = buildLevel();
    this.resetWorld(true);
    this.state = "play";
    this.setOverlay("title-screen", false);
    this.setOverlay("select-screen", false);
    this.setOverlay("pause-screen", false);
    this.setOverlay("win-screen", false);
    this.setOverlay("lose-screen", false);
    document.getElementById("hud")?.classList.remove("hidden");
    document.getElementById("touch")?.classList.remove("hidden");
    this.syncAttackButton();
    this.syncHud();
  }

  resetWorld(playing: boolean) {
    const s = this.level.start;
    this.player = {
      x: s.x,
      y: s.y,
      w: 28,
      h: 56,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      coyote: 0,
      jumpBuf: 0,
      jumping: false,
      biteT: 0,
      biteCd: 0,
      invuln: 0,
      anim: 0,
      dead: false,
      character: this.character,
      spitSpawned: false,
    };
    this.camX = 0;
    this.health = 3;
    if (playing) this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.elapsed = 0;
    this.particles = [];
    this.floaters = [];
    this.projectiles = [];
    this.shake = 0;
    this.hitstop = 0;
    this.flagSlide = 0;
    this.flagScore = 0;
    this.paused = false;
  }

  setPaused(paused: boolean) {
    if (this.studioOpen) return;
    if (this.state !== "play" && this.state !== "pause") return;
    this.paused = paused;
    this.state = paused ? "pause" : "play";
    this.setOverlay("pause-screen", paused);
  }

  setStudioOpen(open: boolean) {
    this.studioOpen = open;
    this.input.setEnabled(!open);
    document.body.classList.toggle("studio-open", open);
    if (open) {
      document.getElementById("touch")?.classList.add("hidden");
    } else if (this.state === "play") {
      document.getElementById("touch")?.classList.remove("hidden");
    }
  }

  toggleMute() {
    const muted = this.audio.toggleMute();
    const btn = document.getElementById("mute-btn");
    if (btn) btn.textContent = muted ? "SOUND OFF" : "SOUND ON";
  }

  setOverlay(id: string, on: boolean) {
    document.getElementById(id)?.classList.toggle("visible", on);
  }

  loop(ts: number) {
    const dt = Math.min(0.033, (ts - this.last) / 1000 || 0.016);
    this.last = ts;
    this.time += dt;
    const playing = this.state === "play" || this.state === "flag";
    if (!this.studioOpen) this.handleGlobalInput();
    if (!this.studioOpen && playing && (this.state === "play" || this.state === "flag")) {
      if (this.hitstop > 0) this.hitstop -= dt;
      else this.update(dt);
    } else if (this.state === "title" || this.state === "select") {
      this.camX = (Math.sin(this.time * 0.15) * 0.5 + 0.5) * 180;
      if (this.state === "select") this.drawSelectPreviews();
    }
    this.draw();
    this.input.endFrame();
    requestAnimationFrame((t) => this.loop(t));
  }

  handleGlobalInput() {
    if (this.input.pressedCode("KeyM")) this.toggleMute();
    if (this.input.pressedCode("KeyR") && this.state !== "title" && this.state !== "select") this.startRun();
    if ((this.input.pressedCode("Escape") || this.input.pressedCode("KeyP")) && (this.state === "play" || this.state === "pause")) {
      this.setPaused(this.state === "play");
    }
    if (this.state === "title" && (this.input.jumpPressed() || this.input.pressedCode("Enter"))) this.showSelect();
    if (this.state === "select") {
      if (this.input.leftPressed()) this.cycleSelect(-1);
      if (this.input.rightPressed()) this.cycleSelect(1);
      if (this.input.confirmPressed()) this.startRun();
      if (this.input.pressedCode("Escape")) this.showTitle();
    }
    if ((this.state === "win" || this.state === "lose") && (this.input.jumpPressed() || this.input.pressedCode("Enter"))) {
      this.startRun();
    }
  }

  cycleSelect(dir: number) {
    this.selectIndex = (this.selectIndex + dir + CHARACTER_ORDER.length) % CHARACTER_ORDER.length;
    this.character = CHARACTER_ORDER[this.selectIndex];
    this.syncSelectCards();
  }

  syncSelectCards() {
    document.querySelectorAll<HTMLElement>("[data-character]").forEach((card) => {
      card.classList.toggle("selected", card.getAttribute("data-character") === this.character);
    });
  }

  drawSelectPreviews() {
    document.querySelectorAll<HTMLCanvasElement>("canvas[data-preview]").forEach((canvas) => {
      const id = canvas.getAttribute("data-preview");
      if (!isCharacterId(id)) return;
      drawCharacterPreview(canvas, id, this.time);
    });
  }

  syncAttackButton() {
    const btn = document.querySelector<HTMLElement>("[data-touch='bite']");
    if (btn) btn.textContent = characterById(this.character).button;
  }

  update(dt: number) {
    this.elapsed += dt;
    this.shake = Math.max(0, this.shake - dt * 18);
    if (this.state === "flag") {
      this.updateFlag(dt);
      this.updateParticles(dt);
      return;
    }

    this.updatePlayer(dt);
    this.updateBlocks(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updatePickups();
    this.updateParticles(dt);
    this.updateCamera();
    this.checkHazards();
    this.syncHud();
  }

  playerBox() {
    const p = this.player;
    return { x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h };
  }

  updatePlayer(dt: number) {
    const p = this.player;
    const input = this.input;
    p.anim += dt;
    p.biteCd = Math.max(0, p.biteCd - dt);
    p.biteT = Math.max(0, p.biteT - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (this.comboTimer <= 0) this.combo = 0;

    let wish = 0;
    if (input.left()) wish -= 1;
    if (input.right()) wish += 1;
    if (wish !== 0) p.facing = wish;

    const accel = p.grounded ? PHYS.accel : PHYS.airAccel;
    if (wish !== 0) p.vx += wish * accel * dt;
    else if (p.grounded) {
      const fr = PHYS.friction * dt;
      if (Math.abs(p.vx) <= fr) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * fr;
    } else {
      p.vx -= Math.sign(p.vx) * Math.min(Math.abs(p.vx), PHYS.airDrag * dt);
    }
    p.vx = clamp(p.vx, -PHYS.maxSpeed, PHYS.maxSpeed);

    if (input.jumpPressed()) p.jumpBuf = PHYS.buffer;
    else p.jumpBuf = Math.max(0, p.jumpBuf - dt);

    if (p.grounded) p.coyote = PHYS.coyote;
    else p.coyote = Math.max(0, p.coyote - dt);

    if (p.jumpBuf > 0 && p.coyote > 0) {
      p.vy = PHYS.jumpVel;
      p.grounded = false;
      p.coyote = 0;
      p.jumpBuf = 0;
      p.jumping = true;
      this.audio.jump();
      this.burst(p.x, p.y, 6, "#cbb8a0", 40);
    }

    if (p.jumping && !input.jumpHeld() && p.vy < 0) {
      p.vy *= PHYS.jumpCut;
      p.jumping = false;
    }

    const holdingJump = p.jumping && input.jumpHeld() && p.vy < 0;
    p.vy += (holdingJump ? PHYS.holdGravity : PHYS.gravity) * dt;
    p.vy = Math.min(p.vy, PHYS.maxFall);

    if (input.bitePressed() && p.biteCd <= 0) this.startBite();

    this.moveAndCollide(dt);
    if (p.biteT > 0) {
      this.maybeSpawnSpit();
      this.resolveBite();
    }
  }

  startBite() {
    const p = this.player;
    const def = characterById(this.character);
    p.biteT = def.attackTime;
    p.biteCd = def.cooldown;
    p.spitSpawned = false;
    p.vx += p.facing * def.lunge;
    if (def.id === "werewolf") this.audio.swipe();
    else if (def.id === "swampthing") this.audio.spit();
    else this.audio.bite();
    const burstColor = def.id === "werewolf" ? "#e0a24a" : def.id === "swampthing" ? "#4ad4ff" : "#d31232";
    this.burst(p.x + p.facing * 24, p.y - 28, 10, burstColor, 90);
  }

  maybeSpawnSpit() {
    const p = this.player;
    const def = characterById(this.character);
    if (!def.ranged || p.spitSpawned) return;
    const elapsed = def.attackTime - p.biteT;
    if (elapsed < 0.09) return;
    p.spitSpawned = true;
    this.projectiles.push({
      kind: "water",
      owner: "player",
      x: p.x + p.facing * 30,
      y: p.y - 46,
      vx: p.facing * 460,
      vy: 0,
      facing: p.facing,
      anim: 0,
      life: 1.6,
    });
  }

  defeatEnemy(e: any, color: string) {
    const p = this.player;
    e.alive = false;
    this.combo += 1;
    this.comboTimer = 2.2;
    const gain = 200 * this.combo;
    this.score += gain;
    this.floaters.push({ x: e.x, y: e.y - 40, text: `+${gain}`, color: "#ffd0d8", life: 0.8, max: 0.8 });
    this.burst(e.x, e.y - 20, 16, color, 140);
    this.hitstop = 0.07;
    this.shake = 7;
    if (this.health < 3) {
      this.health += 1;
      this.floaters.push({ x: p.x, y: p.y - 70, text: "LIFE", color: "#ff8aa0", life: 0.8, max: 0.8 });
    }
  }

  resolveBite() {
    const p = this.player;
    const def = characterById(this.character);
    if (!def.melee) return;
    const box = {
      x: p.facing > 0 ? p.x + 6 : p.x - (def.reach + 6),
      y: p.y - 84,
      w: def.reach,
      h: def.hitH,
    };
    const color = def.id === "werewolf" ? "#e0a24a" : "#d31232";
    for (const e of this.level.enemies) {
      if (!e.alive) continue;
      const eb = this.enemyBox(e);
      if (!aabb(box, eb)) continue;
      this.defeatEnemy(e, color);
    }
  }

  moveAndCollide(dt: number) {
    const p = this.player;
    p.x += p.vx * dt;
    this.collideAxis("x");
    const wasGrounded = p.grounded;
    p.grounded = false;
    const prevBottom = p.y;
    p.y += p.vy * dt;
    this.collideAxis("y", prevBottom);
    if (p.grounded && !wasGrounded && p.vy >= 0) this.audio.land();
    p.x = clamp(p.x, 16, this.level.width - 16);
  }

  collideAxis(axis: "x" | "y", prevBottom = 0) {
    const p = this.player;
    const box = this.playerBox();
    const x0 = Math.floor(box.x / TILE);
    const x1 = Math.floor((box.x + box.w - 0.01) / TILE);
    const y0 = Math.floor(box.y / TILE);
    const y1 = Math.floor((box.y + box.h - 0.01) / TILE);

    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const ch = tileAt(this.level, tx, ty);
        const solid = isSolid(ch) || ch === "?";
        const oneWay = isOneWay(ch);
        if (!solid && !oneWay) continue;
        const tile = { x: tx * TILE, y: ty * TILE, w: TILE, h: oneWay ? 18 : TILE };
        if (oneWay) tile.y = ty * TILE + 10;
        const pb = this.playerBox();
        if (!aabb(pb, tile)) continue;

        if (oneWay) {
          if (axis !== "y" || p.vy < 0) continue;
          if (prevBottom > tile.y + 6) continue;
          p.y = tile.y;
          p.vy = 0;
          p.grounded = true;
          p.jumping = false;
          continue;
        }

        if (axis === "x") {
          if (p.vx > 0) p.x = tile.x - p.w / 2;
          else if (p.vx < 0) p.x = tile.x + tile.w + p.w / 2;
          p.vx = 0;
        } else if (p.vy > 0) {
          p.y = tile.y;
          p.vy = 0;
          p.grounded = true;
          p.jumping = false;
        } else if (p.vy < 0) {
          p.y = tile.y + tile.h + p.h;
          p.vy = 0;
          if (ch === "?") this.bumpBlock(tx, ty);
        }
      }
    }
  }

  bumpBlock(tx: number, ty: number) {
    const key = `${tx},${ty}`;
    const block = this.level.blocks[key];
    if (!block || block.used) {
      this.audio.bump();
      return;
    }
    block.used = true;
    block.bump = 10;
    this.level.map[ty][tx] = "U";
    this.audio.bump();
    const px = tx * TILE + TILE / 2;
    const py = ty * TILE;
    if (block.loot === "health" && this.health < 3) {
      this.level.pickups.push({
        type: "health",
        x: px,
        y: py - 10,
        taken: false,
        bob: 0,
        pop: 0.45,
        vy: -180,
      });
    } else {
      this.score += 100;
      this.audio.pickup();
      this.floaters.push({ x: px, y: py - 8, text: "+100", color: "#ffd0d8", life: 0.7, max: 0.7 });
      this.burst(px, py, 8, "#d31232", 80);
    }
  }

  updateBlocks(dt: number) {
    for (const block of Object.values(this.level.blocks) as Array<{ bump: number }>) {
      if (block.bump > 0) block.bump = Math.max(0, block.bump - dt * 40);
    }
  }

  enemyBox(e: any) {
    return { x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h };
  }

  updateEnemies(dt: number) {
    const p = this.player;
    for (const e of this.level.enemies) {
      if (!e.alive) continue;
      e.t += dt;
      e.throwCd -= dt;
      if (e.type === "villager" || e.type === "skeleton") {
        e.x += e.vx * dt;
        if (e.x < e.min || e.x > e.max) {
          e.vx *= -1;
          e.x = clamp(e.x, e.min, e.max);
        }
        if (e.throwCd <= 0 && Math.abs(e.x - p.x) < 420) {
          e.throwCd = e.type === "skeleton" ? 2.1 : 2.4;
          const dir = p.x >= e.x ? 1 : -1;
          this.projectiles.push({
            kind: e.type === "skeleton" ? "bone" : "garlic",
            x: e.x + dir * 16,
            y: e.y - 28,
            vx: dir * (e.type === "skeleton" ? 180 : 150),
            vy: e.type === "skeleton" ? -80 : -40,
            rot: 0,
            life: 3,
          });
        }
      } else if (e.type === "bat") {
        e.x = e.originX + Math.sin(e.t * 1.4) * e.range;
        e.y = e.originY + Math.sin(e.t * 3.2) * 28;
        e.facing = Math.cos(e.t * 1.4) >= 0 ? 1 : -1;
      } else if (e.type === "gargoyle") {
        e.x = e.originX + Math.sin(e.t * 0.9) * e.range;
        e.y = e.originY + Math.abs(Math.sin(e.t * 1.6)) * 70;
        e.facing = Math.cos(e.t * 0.9) >= 0 ? 1 : -1;
      }

      if (p.invuln <= 0 && aabb(this.playerBox(), this.enemyBox(e))) this.hurtPlayer(e.x);
    }
  }

  waterHitsWall(pr: any) {
    const tx = Math.floor(pr.x / TILE);
    const ty = Math.floor(pr.y / TILE);
    const ch = tileAt(this.level, tx, ty);
    return isSolid(ch) || ch === "?";
  }

  updateProjectiles(dt: number) {
    for (const pr of this.projectiles) {
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.kind === "water") {
        pr.anim = (pr.anim || 0) + dt;
        const box = { x: pr.x - 18, y: pr.y - 14, w: 36, h: 28 };
        let hit = this.waterHitsWall(pr);
        if (!hit) {
          for (const e of this.level.enemies) {
            if (!e.alive) continue;
            if (!aabb(box, this.enemyBox(e))) continue;
            this.defeatEnemy(e, "#4ad4ff");
            this.audio.splash();
            this.burst(pr.x, pr.y, 14, "#7ae7ff", 120);
            hit = true;
            break;
          }
        } else {
          this.audio.splash();
          this.burst(pr.x, pr.y, 10, "#7ae7ff", 90);
        }
        if (hit || pr.x < this.camX - 40 || pr.x > this.camX + VIEW_WORLD_W + 40) pr.life = 0;
        continue;
      }
      pr.vy += 420 * dt;
      pr.rot = (pr.rot || 0) + dt * 8;
      if (this.player.invuln <= 0 && aabb(this.playerBox(), { x: pr.x - 8, y: pr.y - 8, w: 16, h: 16 })) {
        this.hurtPlayer(pr.x);
        pr.life = 0;
      }
    }
    this.projectiles = this.projectiles.filter((pr) => pr.life > 0 && pr.y < VIEW_H + 40);
  }

  updatePickups() {
    const box = this.playerBox();
    for (const p of this.level.pickups) {
      if (p.taken) continue;
      if (p.pop) {
        p.pop -= 1 / 60;
        p.y += (p.vy || 0) / 60;
        p.vy = (p.vy || 0) + 18;
        if (p.y > 13 * TILE - 8) {
          p.y = 13 * TILE - 8;
          p.vy = 0;
        }
      }
      const pb = { x: p.x - 12, y: p.y - 12, w: 24, h: 24 };
      if (!aabb(box, pb)) continue;
      p.taken = true;
      if (p.type === "blood") {
        this.score += 100;
        this.audio.pickup();
        this.floaters.push({ x: p.x, y: p.y - 10, text: "+100", color: "#ffd0d8", life: 0.6, max: 0.6 });
      } else if (p.type === "relic") {
        this.score += 500;
        this.audio.relic();
        this.floaters.push({ x: p.x, y: p.y - 10, text: "+500", color: "#ffe08a", life: 0.7, max: 0.7 });
      } else if (p.type === "health") {
        this.health = Math.min(3, this.health + 1);
        this.audio.relic();
        this.floaters.push({ x: p.x, y: p.y - 10, text: "LIFE", color: "#ff8aa0", life: 0.7, max: 0.7 });
      }
    }
  }

  hurtPlayer(fromX: number) {
    const p = this.player;
    if (p.invuln > 0 || this.state !== "play") return;
    this.health -= 1;
    this.combo = 0;
    p.invuln = 1.25;
    p.vx = (p.x < fromX ? -1 : 1) * 220;
    p.vy = -260;
    this.audio.hurt();
    this.shake = 8;
    this.burst(p.x, p.y - 30, 12, "#8a1020", 100);
    if (this.health <= 0) this.lose();
  }

  checkHazards() {
    const p = this.player;
    if (p.y > VIEW_H + 40) {
      this.health = 0;
      this.lose();
      return;
    }
    if (this.state === "play" && p.x > this.level.flag.x - 8 && p.x < this.level.flag.x + 28) {
      this.beginFlag();
    }
  }

  beginFlag() {
    this.state = "flag";
    const height = clamp((13 * TILE - this.player.y) / (8 * TILE), 0.15, 1);
    this.flagScore = Math.round(500 + height * 1500);
    this.score += this.flagScore;
    this.player.vx = 0;
    this.player.x = this.level.flag.x + 16;
    this.audio.relic();
  }

  updateFlag(dt: number) {
    const p = this.player;
    if (p.y < 13 * TILE) {
      p.y = Math.min(13 * TILE, p.y + 420 * dt);
      this.flagSlide = Math.min(this.level.flag.h - 40, this.flagSlide + 420 * dt);
    } else {
      p.x += 180 * dt;
      p.facing = 1;
      if (p.x > this.level.gate.x + 40) this.win();
    }
    this.updateCamera();
  }

  win() {
    if (this.state === "win") return;
    this.state = "win";
    this.audio.win();
    const stats = document.getElementById("win-stats");
    if (stats) stats.textContent = `Score ${this.score}  ·  Time ${this.elapsed.toFixed(1)}s  ·  Flag bonus ${this.flagScore}`;
    this.setOverlay("win-screen", true);
    document.getElementById("touch")?.classList.add("hidden");
  }

  lose() {
    if (this.state === "lose") return;
    this.state = "lose";
    this.audio.lose();
    const stats = document.getElementById("lose-stats");
    if (stats) stats.textContent = `Score ${this.score}  ·  The graveyard reset is instant.`;
    this.setOverlay("lose-screen", true);
    document.getElementById("touch")?.classList.add("hidden");
  }

  updateCamera() {
    const target = this.player.x - VIEW_WORLD_W * 0.38 + this.player.facing * 50;
    this.camX += (clamp(target, 0, Math.max(0, this.level.width - VIEW_WORLD_W)) - this.camX) * 0.12;
  }

  burst(x: number, y: number, n: number, color: string, speed: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random());
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 40,
        life: 0.35 + Math.random() * 0.25,
        max: 0.6,
        size: 2 + Math.random() * 3,
        color,
      });
    }
  }

  updateParticles(dt: number) {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 500 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) {
      f.life -= dt;
      f.y -= 28 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }

  syncHud() {
    const pips = document.getElementById("health-pips");
    if (pips) {
      pips.innerHTML = "";
      for (let i = 0; i < 3; i++) {
        const d = document.createElement("span");
        d.className = "pip" + (i < this.health ? " on" : "");
        pips.appendChild(d);
      }
    }
    const score = document.getElementById("score-label");
    if (score) score.textContent = `SCORE ${this.score}`;
    const combo = document.getElementById("combo-label");
    if (!combo) return;
    if (this.combo > 1) {
      combo.textContent = `COMBO x${this.combo}`;
      combo.classList.remove("hidden");
    } else combo.classList.add("hidden");
  }

  draw() {
    const buf = this.buffer.ctx;
    buf.imageSmoothingEnabled = false;
    buf.save();
    if (this.shake > 0) {
      buf.translate(Math.round(((Math.random() - 0.5) * this.shake) / 3), Math.round(((Math.random() - 0.5) * this.shake) / 3));
    }
    drawBackground(buf, this.camX, this.time);
    if (this.level) {
      drawTiles(buf, this.level, this.camX, this.time);
      drawFlagAndGate(buf, this.level, this.camX, this.time, this.flagSlide || 0);
      for (const p of this.level.pickups) drawPickup(buf, p, this.camX, this.time);
      for (const e of this.level.enemies) drawEnemy(buf, e, this.camX, this.time);
      for (const pr of this.projectiles || []) drawProjectile(buf, pr, this.camX, this.time);
      if (this.player && this.state !== "title" && this.state !== "select") {
        drawPlayer(buf, this.player, this.camX, this.time);
      } else if (this.player) {
        drawPlayer(
          buf,
          {
            ...this.player,
            x: 250,
            y: 13 * TILE,
            facing: 1,
            grounded: true,
            vx: 0,
            vy: 0,
            biteT: 0,
            invuln: 0,
            anim: this.time,
            character: this.state === "select" ? this.character : "vampire",
          },
          0,
          this.time,
        );
      }
      drawParticles(buf, this.particles || [], this.camX);
      drawFloaters(buf, this.floaters || [], this.camX);
      if (this.state !== "title" && this.state !== "select") drawHud(buf, this);
    }
    buf.restore();

    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.buffer.canvas, 0, 0, BUF_W, BUF_H, 0, 0, this.canvas.width, this.canvas.height);
  }

  getSnapshot() {
    return {
      state: this.state,
      character: this.character,
      attack: characterById(this.character).button,
      score: this.score,
      health: this.health,
      projectiles: (this.projectiles || []).map((pr: any) => pr.kind),
      x: this.player?.x,
      y: this.player?.y,
      vx: this.player?.vx,
      vy: this.player?.vy,
      grounded: this.player?.grounded,
      biteT: this.player?.biteT,
      camX: this.camX,
      enemiesAlive: this.level?.enemies.filter((e: any) => e.alive).length,
      studioOpen: this.studioOpen,
    };
  }
}
