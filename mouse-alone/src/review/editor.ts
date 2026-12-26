import * as T from 'three';
import { floors } from '../world/domus/example-home/room-layout.ts';
import { roomVertices } from '../world/domus/plan-geometry.ts';
import { game, rise } from '../config/game.ts';
import './review.css';

const labels = ['Entrance', 'Living floor', 'Bedroom floor', 'Roof'];
const colors = {
  Add: '#97e1a9',
  Move: '#93ceff',
  Remove: '#ff9385',
  Modify: '#ffca68',
  General: '#d3baff',
};
type Kind = keyof typeof colors;

function roomAt(index: number, local: T.Vector3) {
  const context = document.createElement('canvas').getContext('2d')!;
  return (
    floors[index].rooms.find(({ outline }) => {
      context.beginPath();
      for (const [x, z] of roomVertices(outline)) context.lineTo(x, z);
      return context.isPointInPath(local.x, local.z);
    })?.label ?? labels[index]
  );
}

function describe(hit: T.Intersection, level: T.Group, index: number, camera: T.PerspectiveCamera) {
  const path = [];
  for (let node = hit.object; node !== level; node = node.parent!) {
    path.unshift(node.name || `${node.type}[${node.parent!.children.indexOf(node)}]`);
  }
  const matrix = hit.object.matrixWorld.clone();
  if (hit.object instanceof T.InstancedMesh && hit.instanceId !== undefined) {
    const instance = new T.Matrix4();
    hit.object.getMatrixAt(hit.instanceId, instance);
    matrix.multiply(instance);
  }
  const local = level.worldToLocal(hit.point.clone());
  return {
    level: index,
    floor: floors[index].label,
    room: roomAt(index, local),
    path,
    instance: hit.instanceId,
    position: hit.point.toArray(),
    localPosition: local.toArray(),
    normal: hit.face?.normal
      .clone()
      .applyNormalMatrix(new T.Matrix3().getNormalMatrix(matrix))
      .toArray(),
    camera: {
      position: camera.position.toArray(),
      rotation: camera.quaternion.toArray(),
      aspect: camera.aspect,
      fov: camera.fov,
    },
  };
}

function capture(canvas: HTMLCanvasElement, ndc: T.Vector2) {
  const image = document.createElement('canvas');
  image.width = Math.min(1280, canvas.width);
  image.height = (image.width * canvas.height) / canvas.width;
  const ctx = image.getContext('2d')!;
  ctx.drawImage(canvas, 0, 0, image.width, image.height);
  ctx.beginPath();
  ctx.arc(((1 + ndc.x) * image.width) / 2, ((1 - ndc.y) * image.height) / 2, 10, 0, Math.PI * 2);
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#ffca68';
  ctx.stroke();
  return image.toDataURL('image/jpeg', 0.88);
}

export function createReview(
  canvas: HTMLCanvasElement,
  renderHouse: (camera: T.PerspectiveCamera) => void,
  levels: T.Group[],
  toggle: (active: boolean) => void,
) {
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 3000);
  camera.rotation.order = 'YXZ';
  const keys = new Set<string>();
  const ray = new T.Raycaster();
  const launch = document.createElement('button');
  launch.id = 'review-launch';
  launch.textContent = 'Review house';
  document.querySelector('#restart')!.after(launch);
  const ui = document.createElement('section');
  ui.id = 'review';
  ui.hidden = true;
  ui.innerHTML = `
    <header>
      <div><strong>House review</strong>
        <select aria-label="Floor">${labels.map((label, i) => `<option value="${i}">${i + 1} · ${label}</option>`).join('')}</select>
        <button id="reset">Reset view</button>
      </div>
      <div><button id="notes"></button><button id="finish" class="gold">Finish review</button></div>
    </header>
    <div id="pins"></div>
    <div id="entries" hidden></div>
    <output></output>
    <dialog>
      <form>
        <strong></strong>
        <img alt="Pinned location">
        <select aria-label="Change type">${Object.keys(colors)
          .map((k) => `<option>${k}</option>`)
          .join('')}</select>
        <textarea required maxlength="2000" rows="4" placeholder="What should change here?" aria-label="Description"></textarea>
        <div><button type="button" id="delete">Delete</button><button type="button" id="cancel">Cancel</button><button class="gold">Save note</button></div>
      </form>
    </dialog>`;
  document.body.append(ui);
  const find = <E extends HTMLElement = HTMLButtonElement>(selector: string) =>
    ui.querySelector<E>(selector)!;
  const floor = find<HTMLSelectElement>('header select');
  const dialog = find<HTMLDialogElement>('dialog');
  const text = find<HTMLTextAreaElement>('textarea');
  const kind = find<HTMLSelectElement>('form select');
  const entries = find<HTMLDivElement>('#entries');
  const finish = find('#finish');
  const hint = find<HTMLOutputElement>('output');
  const help =
    'Drag to look  ·  Scroll to zoom  ·  WASD fly  ·  Q/E down/up  ·  Shift fast  ·  Click to pin';
  type Note = ReturnType<typeof describe> & {
    id: number;
    type: Kind;
    description: string;
    screenshot: string;
  };
  const notes: Note[] = [];
  let pins: HTMLButtonElement[] = [];
  let index = game.floor;
  let nextId = 1;
  let drag: { x: number; y: number; moved: boolean } | undefined;

  function select(i: number) {
    index = i;
    floor.value = String(i);
    levels.forEach((level, j) => {
      level.visible = i === j;
      const lid = level.getObjectByName('Ceiling');
      if (lid) lid.visible = false;
    });
    const center = new T.Box3().setFromObject(levels[i]).getCenter(new T.Vector3());
    center.y = levels[i].position.y;
    camera.position.copy(center).add(new T.Vector3(0, 265, 160));
    camera.lookAt(center);
    hint.value = help;
  }
  function refresh() {
    find('#notes').textContent = `Notes (${notes.length})`;
    entries.textContent = notes.length ? '' : 'Click a surface to leave your first note.';
    pins = notes.map((note) => {
      const pin = document.createElement('button');
      pin.hidden = true;
      pin.textContent = String(note.id);
      pin.title = note.description;
      pin.style.background = colors[note.type];
      const row = document.createElement('button');
      row.textContent = `${note.id} · ${note.type} · ${note.room}\n${note.description}`;
      row.style.borderLeft = `3px solid ${colors[note.type]}`;
      row.onclick = () => {
        select(note.level);
        camera.position.fromArray(note.camera.position);
        camera.quaternion.fromArray(note.camera.rotation);
        entries.hidden = true;
      };
      pin.onclick = () => edit(note);
      entries.append(row);
      return pin;
    });
    find<HTMLDivElement>('#pins').replaceChildren(...pins);
  }
  function edit(note: Note) {
    keys.clear();
    const existing = notes.includes(note);
    find<HTMLElement>('form strong').textContent = `#${note.id} · ${note.room}`;
    find<HTMLImageElement>('img').src = note.screenshot;
    kind.value = note.type;
    text.value = note.description;
    find('#delete').hidden = !existing;
    find('#delete').onclick = () => {
      notes.splice(notes.indexOf(note), 1);
      dialog.close();
      refresh();
    };
    find('#cancel').onclick = () => dialog.close();
    find<HTMLFormElement>('form').onsubmit = (e) => {
      e.preventDefault();
      if (!text.value.trim()) return;
      note.type = kind.value as Kind;
      note.description = text.value.trim();
      if (!existing) {
        notes.push(note);
        nextId++;
      }
      dialog.close();
      refresh();
    };
    dialog.showModal();
    text.focus();
  }
  launch.onclick = () => {
    toggle(true);
    ui.hidden = false;
    entries.hidden = true;
    select(game.floor);
    refresh();
  };
  floor.onchange = () => select(Number(floor.value));
  find('#reset').onclick = () => select(index);
  find('#notes').onclick = () => (entries.hidden = !entries.hidden);
  finish.onclick = async () => {
    if (notes.length) {
      ui.inert = true;
      hint.value = 'Saving review…';
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}__reviews`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(notes),
        });
        if (!response.ok) throw new Error();
        const path = await response.text();
        launch.title = path;
        launch.textContent = `Saved ${notes.length} · New review`;
        notes.length = 0;
        nextId = 1;
        refresh();
      } catch {
        hint.value = 'Could not save. Your notes are still here. Check the dev server and retry.';
        return;
      } finally {
        ui.inert = false;
      }
    }
    ui.hidden = true;
    levels.forEach((level) => (level.visible = true));
    keys.clear();
    toggle(false);
  };

  const active = () => !ui.hidden && !dialog.open && !ui.inert;
  addEventListener('keydown', (e) => {
    if (!active() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape') finish.click();
    else if (/^Digit[1-4]$/.test(e.code)) select(Number(e.code.slice(-1)) - 1);
    else keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => {
    keys.clear();
    drag = undefined;
  });
  addEventListener('beforeunload', (e) => {
    if (notes.length || dialog.open) e.preventDefault();
  });
  canvas.addEventListener('wheel', (e) => {
    if (!active() || e.ctrlKey) return;
    const cursor = new T.Vector2((2 * e.clientX) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight);
    ray.setFromCamera(cursor, camera);
    const delta = e.deltaY * (e.deltaMode === 0 ? 1 : 16);
    camera.position.addScaledVector(ray.ray.direction, T.MathUtils.clamp(-delta * 0.12, -24, 24));
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (!active() || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, moved: false };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!active() || !drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
    drag.moved = true;
    camera.rotation.y -= e.movementX * 0.004;
    camera.rotation.x = T.MathUtils.clamp(
      camera.rotation.x - e.movementY * 0.004,
      -Math.PI / 2,
      Math.PI / 2,
    );
  });
  canvas.addEventListener('lostpointercapture', () => (drag = undefined));
  canvas.addEventListener('pointerup', (e) => {
    if (!active() || !drag || drag.moved) return;
    const ndc = new T.Vector2((2 * e.clientX) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight);
    renderHouse(camera);
    ray.setFromCamera(ndc, camera);
    const meshes: T.Object3D[] = [];
    levels[index].traverseVisible((obj) => {
      if (obj instanceof T.Mesh) meshes.push(obj);
    });
    const hit = ray.intersectObjects(meshes, false)[0];
    if (!hit) {
      hint.value = 'Click a surface on the selected floor to place a pin.';
      return;
    }
    hint.value = help;
    edit({
      ...describe(hit, levels[index], index, camera),
      id: nextId,
      type: 'Add',
      description: '',
      screenshot: capture(canvas, ndc),
    });
  });

  function render(dt: number) {
    const held = (code: string) => Number(keys.has(code));
    const motion = new T.Vector3(
      held('KeyD') - held('KeyA'),
      0,
      held('KeyS') - held('KeyW'),
    ).applyQuaternion(camera.quaternion);
    motion.y += held('KeyE') - held('KeyQ');
    camera.position.addScaledVector(
      motion.normalize(),
      dt * (held('ShiftLeft') || held('ShiftRight') ? 200 : 60),
    );
    camera.aspect = innerWidth / innerHeight;
    camera.near = Math.max(0.1, (camera.position.y - levels[index].position.y - rise) / 50);
    camera.updateProjectionMatrix();
    renderHouse(camera);
    notes.forEach((note, i) => {
      const p = new T.Vector3().fromArray(note.position).project(camera);
      pins[i].hidden = index !== note.level || Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) > 1;
      pins[i].style.left = `${50 + 50 * p.x}%`;
      pins[i].style.top = `${50 - 50 * p.y}%`;
    });
  }
  return { render };
}
