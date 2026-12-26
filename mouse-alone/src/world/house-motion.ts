import type { Group } from 'three';

export function houseMotion(levels: Group[]) {
  const cats = levels[2].getObjectsByProperty('name', 'White cat').map((cat) => {
    const flank = cat.getObjectByName('Sleeping flank')!;
    const tail = cat.getObjectByName('Curled tail')!;
    return { flank, tail, height: flank.scale.y, center: flank.position.y };
  });
  const crowns = levels[3].getObjectsByProperty('name', 'Arching leaves');

  return (seconds: number) => {
    for (let i = 0; i < cats.length; i++) {
      const { flank, tail, height, center } = cats[i];
      const breath = 0.035 * (1 - Math.cos(seconds * (1.8 + i * 0.2) + i * 2));
      flank.scale.y = height + breath;
      flank.position.y = center + breath;
      const twitch = (seconds + i * 3.7) % 9;
      tail.rotation.x = twitch > 8 ? -0.045 * Math.sin(Math.PI * (twitch - 8)) ** 2 : 0;
    }
    for (let i = 0; i < crowns.length; i++) {
      const phase = seconds * 1.15 + i * 0.7;
      crowns[i].rotation.x = 0.022 * Math.sin(phase) + 0.008 * Math.sin(phase * 2.3);
    }
  };
}
