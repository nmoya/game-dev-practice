import { Vector3, type Group } from 'three';
import { game, rise } from '../config/game.ts';
import { exits } from '../world/pipes.ts';
import { movementCues, spatial, surfaces, type Motion } from './cues.ts';

function mixer(ctx: AudioContext, root: Group) {
  const surface = surfaces(root);
  const movement = movementCues();
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  function gain(output: AudioNode, value = 0) {
    const node = ctx.createGain();
    node.gain.value = value;
    node.connect(output);
    return node;
  }
  const master = gain(ctx.destination);
  const play = gain(master, 1);
  const house = ctx.createBiquadFilter();
  house.type = 'lowpass';
  house.connect(play);
  const duct = gain(play);
  const targets = new Map<AudioParam, number>();
  function fade(param: AudioParam, value: number) {
    if (targets.get(param) === value) return;
    targets.set(param, value);
    param.setTargetAtTime(value, ctx.currentTime, 0.035);
  }
  function voice(output: AudioNode, hz: number, noisy: boolean) {
    if (!noisy) {
      const tone = ctx.createOscillator();
      tone.frequency.value = hz;
      tone.connect(output);
      return tone;
    }
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = hz;
    filter.connect(output);
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    source.connect(filter);
    return source;
  }
  function pulse(
    output: AudioNode,
    hz: number,
    volume: number,
    duration: number,
    end?: number,
    delay = 0,
  ) {
    const envelope = gain(output);
    const source = voice(envelope, hz, end === undefined);
    const start = ctx.currentTime + delay;
    const stop = start + duration;
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(volume, start + duration * 0.12);
    envelope.gain.exponentialRampToValueAtTime(0.00001, stop);
    if ('frequency' in source && end) {
      source.frequency.setValueAtTime(hz, start);
      source.frequency.exponentialRampToValueAtTime(end, stop);
    }
    source.start(start);
    source.stop(stop);
  }
  function loop(output: AudioNode, hz: number, noisy = true) {
    const level = gain(output);
    voice(level, hz, noisy).start();
    return level.gain;
  }
  const room = loop(house, 340);
  const wind = loop(house, 510);
  const air = loop(duct, 920);
  air.value = 0.075;
  const fixture = (name: string) => root.getObjectByName(name)!.getWorldPosition(new Vector3());
  function spot(output: AudioNode, point: Vector3, range: number) {
    const stereo = ctx.createStereoPanner();
    stereo.connect(output);
    const input = gain(stereo);
    return {
      input,
      update(position: Vector3, yaw: number) {
        const { level, pan } = spatial(point, position, yaw, range);
        fade(input.gain, level);
        fade(stereo.pan, pan);
        return level;
      },
    };
  }
  const fridge = spot(house, fixture('Tall kitchen fridge'), 94);
  const boiler = spot(house, fixture('Wall-mounted CV boiler'), 90);
  loop(fridge.input, 116, false).value = 0.032;
  loop(boiler.input, 430).value = 0.15;
  const windows = ['Living room casement', 'Bedroom casement', 'Storage casement'].map((name) =>
    spot(house, fixture(name), 110),
  );
  const vents = exits.map(({ id, x, z }) => {
    const vent = spot(duct, new Vector3(x, 1, z), game.audio.outletRange);
    if (id === 'vent') loop(vent.input, 2300).value = 0.13;
    if (id === 'bedroom') loop(vent.input, 185, false).value = 0.045;
    return { id, ...vent };
  });
  let birdDelay = 0;
  let dripDelay = 0;
  let time = 0;
  function tick(position: Vector3, yaw: number, inside: boolean, motion: Motion, sniffing: boolean) {
    time += game.step;
    const roof = inside ? 0 : Math.min(1, Math.max(0, (position.y - 2 * rise + 12) / 10));
    fade(room, inside ? 0.027 : 0.05 * (1 - roof));
    fade(wind, roof * (0.11 + 0.035 * Math.sin(time * 0.9)));
    fade(house.frequency, inside ? 260 : 16000);
    fade(duct.gain, inside ? 1 : 0);
    if (inside) {
      dripDelay -= game.step;
      for (const vent of vents) {
        const level = vent.update(position, yaw);
        if (vent.id === 'water' && level > 0 && dripDelay <= 0) {
          pulse(vent.input, 720, 0.12, 0.21, 1800);
          dripDelay = 1.4 + Math.random();
        }
      }
    } else {
      fridge.update(position, yaw);
      boiler.update(position, yaw);
      birdDelay -= game.step;
      for (const window of windows) {
        if (window.update(position, yaw) > 0.04 && birdDelay <= 0) {
          pulse(window.input, 2300, 0.05, 0.22, 3800);
          pulse(window.input, 3400, 0.04, 0.2, 2400, 0.17);
          birdDelay = 6 + Math.random() * 5;
        }
      }
    }
    const { step, land, sniff, squeak } = movement(motion, sniffing, game.step);
    if (step || land) {
      const material = surface(position, inside);
      const hz = { wood: 950, tile: 2600, fabric: 550, metal: 3200 }[material];
      pulse(play, hz * (0.94 + Math.random() * 0.12), land ? 0.23 : 0.14, land ? 0.16 : 0.078);
      if (material === 'metal') pulse(play, 1490, 0.035, 0.18, 1460);
      if (land || material === 'wood') pulse(play, 245, land ? 0.07 : 0.024, 0.09, 105);
    }
    if (sniff) {
      pulse(play, 3900, 0.076, 0.16);
      pulse(play, 3500, 0.065, 0.14, undefined, 0.16);
    }
    if (squeak) pulse(play, 1700, 0.035, 0.16, 3200);
  }
  return {
    tick,
    volume: (value: number) => fade(master.gain, value),
    munch() {
      fade(play.gain, 0);
      for (const delay of [0, 0.14, 0.36]) {
        pulse(master, 2150, 0.25, 0.13, undefined, delay);
        pulse(master, 370, 0.065, 0.12, 145, delay);
      }
    },
  };
}

export function sound(root: Group, create = () => new AudioContext()) {
  let context: AudioContext | undefined;
  let mix: ReturnType<typeof mixer> | undefined;
  let volume: number = game.audio.volume;
  let muted = false;
  function dispose() {
    void context?.close().catch(() => {});
    mix = context = undefined;
  }
  function setVolume(value: number) {
    volume = Math.max(0, Math.min(1, value));
    mix?.volume(muted ? 0 : volume);
  }
  return {
    resume() {
      try {
        context ??= create();
        mix ??= mixer(context, root);
        setVolume(volume);
        void context.resume().catch(dispose);
      } catch {
        dispose();
      }
    },
    pause: () => void context?.suspend().catch(dispose),
    dispose,
    tick: (...args: Parameters<ReturnType<typeof mixer>['tick']>) => mix?.tick(...args),
    munch: () => mix?.munch(),
    setVolume,
    get volume() {
      return volume;
    },
    get muted() {
      return muted;
    },
    setMuted(value: boolean) {
      muted = value;
      setVolume(volume);
    },
  };
}
