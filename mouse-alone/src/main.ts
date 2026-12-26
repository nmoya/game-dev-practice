import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
import { explorationHint } from './ui/hint.ts';
import { outlets, pipeMaze } from './world/pipes.ts';
import { startRun } from './world/run.ts';
import { house } from './world/house.ts';
import { houseMotion } from './world/house-motion.ts';
import { houseRenderer, mouseShadow } from './world/house-renderer.ts';
import { createLighting } from './world/lighting.ts';
import { physics } from './world/physics.ts';
import { game } from './config/game.ts';
import { createMouse } from './player/mouse.ts';
import { cheese, feast, mattressLanding } from './world/cheese.ts';
import { createClues, nearbyClue } from './world/clues.ts';
import { Entrance } from './camera/entrance.ts';
import { sound } from './audio/sound.ts';

const play = document.querySelector<HTMLButtonElement>('#play')!;
const restart = document.querySelector<HTMLButtonElement>('#restart')!;
const map = document.querySelector<HTMLButtonElement>('#map')!;
const back = document.querySelector<HTMLButtonElement>('#back')!;
const menu = document.querySelector('main')!;
const hud = document.querySelector('aside')!;
const hint = document.querySelector('#hint')!;
const drag = document.querySelector<HTMLElement>('#drag')!;
const canvas = document.querySelector('canvas')!;

async function boot() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const camera = new T.PerspectiveCamera(58, 1, 0.04, 3000);
  const entrance = new Entrance();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let overviewRendered = false;
  function resize() {
    overviewRendered = false;
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize', resize);
  canvas.addEventListener('webglcontextrestored', resize);
  await R.init();
  const scene = new T.Scene();
  scene.background = new T.Color(0xdce9f5);
  const haze = new T.FogExp2(0xb9a899, 0.0016);
  const { root, levels, lamps, overview: setOverview, updateFixtures } = house();
  const renderHouse = houseRenderer(renderer, scene, levels);
  const lighting = createLighting(root, lamps);
  const openings = outlets(levels);
  const audio = sound(root);
  const clues = createClues(openings);
  let houseTime = 0;
  let nearby: ReturnType<typeof nearbyClue>;
  const home = physics(root);
  const animateHouse = houseMotion(levels);
  const pipes = pipeMaze();
  let pipeTime = 0;
  let ending: ReturnType<typeof feast> | undefined;
  const mouse = createMouse();
  const target = cheese();
  let { follow, passage } = startRun(home, pipes, openings, mouse.root, target);
  scene.add(root, mouse.root, target, clues.root);
  const portrait = new T.PointLight(0xffddb4, 0, 8);
  portrait.position.copy(mouse.root.position).add(new T.Vector3(-1.5, 2.4, 2));
  scene.add(portrait);
  const shadow = mouseShadow();
  scene.add(shadow);
  const keys = new Set<string>();
  type State = 'intro' | 'playing' | 'paused' | 'won' | 'house' | 'review';
  let state: State = 'intro',
    previous: State = 'intro';
  let jump = false;
  let last = performance.now(),
    accumulator = 0;
  function show(next: State) {
    if (next === 'playing') audio.resume();
    else if (next !== 'won') audio.pause();
    state = next;
    last = performance.now();
    overviewRendered = false;
    camera.near = next === 'house' ? 10 : 0.04;
    const overview = next === 'house' || next === 'review';
    canvas.style.opacity = String(overview ? 1 : (ending?.opacity ?? passage.opacity));
    hud.hidden = next !== 'playing' || !entrance.settled || !!ending;
    menu.hidden = overview || next === 'playing';
    back.hidden = next !== 'house';
    setOverview(next === 'house');
    target.visible = !overview && target.scale.x > 0;
    clues.root.visible = !overview && !ending;
    mouse.root.visible = !overview;
    scene.fog = overview ? null : haze;
    renderer.shadowMap.enabled = next !== 'house';
    renderer.toneMapping = overview ? T.NoToneMapping : T.AgXToneMapping;
    renderer.toneMappingExposure = 1.45;
    lighting.overview(overview);
    portrait.intensity = 0;
    keys.clear();
    jump = false;
    if (next !== 'playing') document.exitPointerLock?.();
    play.textContent = next === 'paused' ? 'Resume' : next === 'won' ? 'Play again' : 'Start game';
    restart.hidden = next !== 'paused';
    menu.classList.toggle('won', next === 'won');
    if (next === 'house') back.focus();
    else if (!menu.hidden) play.focus();
  }
  play.disabled = false;
  map.hidden = false;
  show('intro');
  function recover() {
    audio.dispose();
    ending = undefined;
    accumulator = houseTime = pipeTime = 0;
    if (!entrance.settled) entrance.advance(game.introDuration);
    ({ follow, passage } = startRun(home, pipes, openings, mouse.root, target));
    scene.add(mouse.root, shadow);
    mouse.animate(game.step, home.motion);
    nearby = nearbyClue(mouse.root.position, openings);
    updateFixtures(mouse.root.position);
    show('playing');
  }
  async function lockPointer() {
    try {
      await canvas.requestPointerLock?.();
    } catch {
      drag.hidden = false;
    }
  }
  restart.onclick = () => {
    recover();
    return lockPointer();
  };
  play.onclick = () => {
    if (state === 'won') {
      audio.dispose();
      location.reload();
      return;
    }
    show('playing');
    return lockPointer();
  };
  map.onclick = () => {
    previous = state;
    show('house');
  };
  back.onclick = () => show(previous);
  const review = import.meta.env.DEV
    ? (await import('./review/editor.ts')).createReview(canvas, renderHouse, levels, (active) => {
        if (active) previous = state;
        show(active ? 'review' : previous);
      })
    : undefined;
  function pause() {
    if (state === 'playing') show('paused');
  }
  document.addEventListener('pointerlockchange', () => {
    drag.hidden = document.pointerLockElement === canvas;
    if (!document.pointerLockElement) pause();
  });
  addEventListener('blur', pause);
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape') {
      if (state === 'house') show(previous);
      else pause();
      return;
    }
    if (state !== 'playing') return;
    if (e.code === 'KeyM' && !e.repeat) audio.setMuted(!audio.muted);
    if (e.code === 'BracketLeft') audio.setVolume(audio.volume - 0.1);
    if (e.code === 'BracketRight') audio.setVolume(audio.volume + 0.1);
    if (ending || e.repeat) return;
    keys.add(e.code);
    if (entrance.settled && !passage.active && e.code === 'Space') jump = true;
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('mousemove', (e) => {
    if (
      state === 'playing' &&
      !ending &&
      entrance.settled &&
      !passage.active &&
      (document.pointerLockElement || e.buttons === 1)
    )
      follow.rotate(e.movementX, e.movementY);
  });
  addEventListener('wheel', (e) => {
    if (state === 'playing' && !ending && entrance.settled && !passage.active) follow.zoom(e.deltaY);
  });
  function tick() {
    const { body } = passage;
    if (ending) {
      const pose = ending.step(mouse.root.position);
      mouse.animate(game.step, body.motion, 0, false, pose);
      audio.tick(mouse.root.position, follow.yaw, false, body.motion, false);
      if (pose.bite) audio.munch();
      canvas.style.opacity = String(ending.opacity);
      if (!ending.opacity) show('won');
      return;
    }
    if (body === pipes.body) pipeTime += game.step;
    if (passage.active) {
      passage.step();
      if (body !== passage.body) {
        const atHome = passage.body === home;
        (atHome ? scene : pipes.scene).add(mouse.root, shadow);
        nearby = atHome ? nearbyClue(mouse.root.position, openings) : undefined;
      }
      canvas.style.opacity = String(passage.opacity);
      mouse.animate(game.step, passage.body.motion, 0, false);
      audio.tick(
        mouse.root.position,
        follow.yaw,
        passage.body === pipes.body,
        { ...passage.body.motion, speed: 0 },
        false,
      );
      if (
        !passage.active &&
        mattressLanding(
          passage.reachedBedroom,
          passage.body.motion.grounded,
          mouse.root.position,
          openings.destinations.bedroom,
        )
      ) {
        ending = feast(home, follow, target);
        hud.hidden = true;
        clues.root.visible = false;
      }
      return;
    }
    const facing = mouse.root.rotation.y;
    const key = (name: string) => Number(keys.has(name));
    const direction = new T.Vector3(key('KeyD') - key('KeyA'), 0, key('KeyS') - key('KeyW'))
      .normalize()
      .applyAxisAngle(new T.Vector3(0, 1, 0), follow.yaw);
    const pos = body.move(direction, keys.has('ShiftLeft') || keys.has('ShiftRight'), jump);
    jump = false;
    if (direction.lengthSq()) {
      const turn = Math.atan2(-direction.x, -direction.z) - mouse.root.rotation.y;
      mouse.root.rotation.y += T.MathUtils.clamp(
        Math.atan2(Math.sin(turn), Math.cos(turn)),
        -game.turnRate * game.step,
        game.turnRate * game.step,
      );
    }
    mouse.root.position.copy(pos);
    passage.enter();
    nearby = body === home ? nearbyClue(pos, openings) : undefined;
    const sniff = nearby !== undefined && nearby !== 'cold';
    mouse.animate(game.step, body.motion, mouse.root.rotation.y - facing, sniff);
    audio.tick(pos, follow.yaw, body === pipes.body, body.motion, sniff);
    if (body === pipes.body) return;
    houseTime += game.step;
    updateFixtures(pos);
  }
  renderer.setAnimationLoop((now) => {
    const seconds = Math.max(0, (now - last) / 1000);
    const elapsed = Math.min(0.1, seconds);
    last = now;
    if (overviewRendered) return;
    if (state === 'review') {
      shadow.visible = false;
      review!.render(elapsed);
      return;
    }
    const opening = !entrance.settled;
    if (state === 'playing') {
      if (opening) {
        entrance.advance(reducedMotion.matches ? game.introDuration : seconds);
        hud.hidden = !entrance.settled;
      } else accumulator += elapsed;
    }
    while (accumulator >= game.step && state === 'playing') {
      tick();
      accumulator -= game.step;
      if (passage.body.fell) recover();
    }
    const { body } = passage;
    const pos = mouse.root.position;
    camera.clearViewOffset();
    if (state !== 'house') {
      follow.follow(camera, mouse.root, body.clearance, state === 'playing' ? elapsed : 0);
      if (ending) camera.lookAt(ending.focus(pos));
      if (opening) {
        entrance.frame(camera, mouse.root, portrait);
        if (state !== 'paused') mouse.animate(seconds);
      }
    }
    const ground = body.rayDistance(pos, new T.Vector3(0, -1, 0), 2);
    shadow.position.set(pos.x, pos.y - ground + 0.016, pos.z);
    shadow.rotation.z = mouse.root.rotation.y;
    shadow.material.opacity = 0.42 * (1 - T.MathUtils.smoothstep(ground, game.radius, 1));
    shadow.visible = ground < 1 && state !== 'house';
    if (state === 'house') {
      const center = new T.Vector3(177, 130, 320);
      camera.position
        .set(1, 0.83, 0.62)
        .normalize()
        .multiplyScalar(Math.max(1100, 800 / camera.aspect))
        .add(center);
      camera.lookAt(center);
    } else if (entrance.settled) {
      const clue = explorationHint(pos.y, body === pipes.body, nearby);
      if (hint.textContent !== clue) hint.textContent = clue;
      if (body === pipes.body) {
        pipes.update(pos, pipeTime);
        renderer.render(pipes.scene, camera);
        return;
      }
    }
    if (state === 'playing' && entrance.settled) {
      clues.update(houseTime);
      animateHouse(houseTime);
    }
    if (state !== 'house') lighting.update(pos, camera);
    renderHouse(camera);
    overviewRendered = state === 'house';
  });
}
boot().catch((error) => {
  console.error(error);
  play.textContent = 'Unable to load game';
  document.querySelector('p')!.textContent = String(error);
});
