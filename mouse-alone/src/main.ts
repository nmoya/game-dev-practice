import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
import { waypoint } from './world/route.ts';
import { outlets, pipeExit, pipeMaze } from './world/pipes.ts';
import { house } from './world/house.ts';
import { createLighting } from './world/lighting.ts';
import { physics } from './world/physics.ts';
import { game } from './config/game.ts';
import { createMouse } from './player/mouse.ts';
import { cheese, cheesePickup } from './world/cheese.ts';
import { FollowCamera } from './camera/follow.ts';

const play = document.querySelector<HTMLButtonElement>('#play')!;
const map = document.querySelector<HTMLButtonElement>('#map')!;
const back = document.querySelector<HTMLButtonElement>('#back')!;
const menu = document.querySelector('main')!;
const hud = document.querySelector('aside')!;
const objective = document.querySelector('small')!;
const label = document.querySelector('strong')!;
const arrow = document.querySelector('i')!;
const canvas = document.querySelector('canvas')!;

async function boot() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const camera = new T.PerspectiveCamera(58, 1, 0.04, 3000);
  const follow = new FollowCamera();
  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize', resize);
  await R.init();
  const scene = new T.Scene();
  scene.background = new T.Color(0xdce9f5);
  const haze = new T.FogExp2(0xb9a899, 0.0016);
  const { root, levels, lamps, overview: setOverview, updateFixtures } = house();
  const lighting = createLighting(root, lamps);
  const { inside, destinations } = outlets(levels);
  const home = physics(root);
  const pipes = pipeMaze();
  let body = home;
  let reachedBedroom = false;
  let canTakeCheese = false;
  const mouse = createMouse();
  const target = cheese();
  scene.add(root, mouse.root, target);
  mouse.root.position.set(...game.spawn);
  mouse.root.position.y = 0.64;
  mouse.root.rotation.y = 2.28;
  const portrait = new T.PointLight(0xffddb4, 0, 8);
  portrait.position.copy(mouse.root.position).add(new T.Vector3(-1.5, 2.4, 2));
  scene.add(portrait);
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 48),
    new T.MeshBasicMaterial({ color: 0x2a1320, opacity: 0.28, transparent: true }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.54, 0.96, 1);
  scene.add(shadow);
  const keys = new Set<string>();
  type State = 'intro' | 'playing' | 'paused' | 'won' | 'house' | 'review';
  let state: State = 'intro',
    previous: State = 'intro';
  let jump = false;
  function show(next: State) {
    state = next;
    const overview = next === 'house' || next === 'review';
    hud.hidden = next !== 'playing';
    menu.hidden = overview || !hud.hidden;
    back.hidden = next !== 'house';
    setOverview(next === 'house');
    target.visible = !overview && next !== 'won';
    mouse.root.visible = !overview;
    scene.fog = overview ? null : haze;
    renderer.shadowMap.enabled = !overview;
    renderer.toneMapping = overview ? T.NoToneMapping : T.AgXToneMapping;
    renderer.toneMappingExposure = 1.6;
    lighting.overview(overview);
    portrait.intensity = next === 'intro' ? 22 : 0;
    keys.clear();
    jump = false;
    if (next !== 'playing') document.exitPointerLock?.();
    play.textContent = next === 'paused' ? 'Resume' : next === 'won' ? 'Play again' : 'Start game';
    menu.classList.toggle('won', next === 'won');
    if (next === 'won') play.focus();
  }
  show('intro');
  play.disabled = false;
  map.hidden = false;
  play.onclick = () => {
    if (state === 'won') {
      location.reload();
      return;
    }
    if (state === 'intro') mouse.root.rotation.y = 0;
    show('playing');
    canvas.requestPointerLock?.()?.catch(() => {});
  };
  map.onclick = () => {
    previous = state;
    show('house');
  };
  back.onclick = () => show(previous);
  const review = import.meta.env.DEV
    ? (await import('./review/editor.ts')).createReview(renderer, scene, levels, (active) => {
        if (active) previous = state;
        show(active ? 'review' : previous);
      })
    : undefined;
  function pause() {
    if (state === 'playing') show('paused');
  }
  document.addEventListener('pointerlockchange', () => {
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
    keys.add(e.code);
    if (e.code === 'Space' && !e.repeat) jump = true;
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('mousemove', (e) => {
    if (state === 'playing' && (document.pointerLockElement || e.buttons === 1))
      follow.rotate(e.movementX, e.movementY);
  });
  addEventListener('wheel', (e) => {
    if (state === 'playing') follow.zoom(e.deltaY);
  });
  function tick() {
    const key = (name: string) => Number(keys.has(name));
    const direction = new T.Vector3(key('KeyD') - key('KeyA'), 0, key('KeyS') - key('KeyW'))
      .normalize()
      .applyAxisAngle(new T.Vector3(0, 1, 0), follow.yaw);
    const pos = body.move(direction, keys.has('ShiftLeft') || keys.has('ShiftRight'), jump);
    jump = false;
    if (direction.lengthSq()) mouse.root.rotation.y = Math.atan2(-direction.x, -direction.z);
    if (body === home && inside(pos)) {
      body = pipes.body;
      pos.copy(pipes.spawn);
      body.place(pos);
      pipes.scene.add(mouse.root, shadow);
      mouse.root.rotation.y = follow.yaw = 0;
      follow.pitch = 0.28;
    } else if (body === pipes.body) {
      const exit = pipeExit(pos);
      if (exit) {
        body = home;
        reachedBedroom = exit === 'bedroom';
        pos.copy(destinations[exit]);
        body.place(pos, exit === 'water' ? 32 : 0);
        scene.add(mouse.root, shadow);
        mouse.root.rotation.y = follow.yaw = exit === 'vent' ? Math.PI / 2 : -Math.PI / 2;
        follow.pitch = 0.28;
      }
    }
    mouse.root.position.copy(pos);
    if (body === pipes.body) return;
    updateFixtures(pos);
    const pickup = cheesePickup(reachedBedroom, pos.distanceTo(target.position), keys.has('KeyE'));
    canTakeCheese = pickup === 'ready';
    if (pickup === 'won') show('won');
  }
  let last = performance.now(),
    accumulator = 0;
  renderer.setAnimationLoop((now) => {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (state === 'review') {
      shadow.visible = false;
      review!.render(elapsed);
      return;
    }
    if (state === 'playing') accumulator += elapsed;
    while (accumulator >= game.step && state === 'playing') {
      tick();
      accumulator -= game.step;
    }
    const pos = mouse.root.position;
    mouse.animate(
      now / 1000,
      ['KeyW', 'KeyS', 'KeyA', 'KeyD'].some((k) => keys.has(k)),
    );
    const ground = body.clearance(pos, new T.Vector3(0, -1, 0), 2) + 0.2;
    shadow.position.set(pos.x, pos.y - ground + 0.016, pos.z);
    shadow.rotation.z = mouse.root.rotation.y;
    shadow.visible = ground < 1 && state !== 'house';
    camera.clearViewOffset();
    if (state === 'house') {
      const center = new T.Vector3(177, 130, 320);
      camera.position
        .set(1, 0.83, 0.62)
        .normalize()
        .multiplyScalar(Math.max(1100, 800 / camera.aspect))
        .add(center);
      camera.lookAt(center);
    } else if (state === 'intro') {
      camera.position.copy(pos).add(new T.Vector3(0, 0.78, 3.55));
      camera.lookAt(pos);
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        -innerWidth * 0.205,
        -innerHeight * 0.035,
        innerWidth,
        innerHeight,
      );
    } else {
      follow.follow(camera, mouse.root, body.clearance, elapsed);
      if (body === pipes.body) {
        pipes.lamp.position.copy(pos).add(new T.Vector3(0, 2, 0));
        objective.textContent = 'Pipe maze';
        label.textContent = 'Find the bedroom AC';
        arrow.hidden = true;
        renderer.render(pipes.scene, camera);
        return;
      }
      arrow.hidden = false;
      const { name, point } = waypoint(pos, levels[3], reachedBedroom);
      objective.textContent = name;
      const delta = point.sub(pos);
      label.textContent = canTakeCheese ? 'E · Take cheese' : `${(delta.length() * 0.05).toFixed(1)} m`;
      arrow.style.transform = `rotate(${Math.atan2(delta.x, -delta.z) + follow.yaw}rad)`;
    }
    if (state !== 'house') lighting.update(pos, camera);
    renderer.render(scene, camera);
  });
}
boot().catch((error) => {
  console.error(error);
  play.textContent = 'Unable to load game';
  document.querySelector('p')!.textContent = String(error);
});
