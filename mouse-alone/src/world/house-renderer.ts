import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { floorContacts } from './floor-contacts.ts';

export function mouseShadow() {
  const mask = document.createElement('canvas');
  mask.width = mask.height = 64;
  const context = mask.getContext('2d')!;
  const gradient = context.createRadialGradient(32, 32, 4, 32, 32, 32);
  gradient.addColorStop(0, 'white');
  gradient.addColorStop(1, 'black');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.6, 2.5),
    new T.MeshBasicMaterial({
      color: 0x2a1320,
      alphaMap: new T.CanvasTexture(mask),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  return shadow;
}

export function houseRenderer(renderer: T.WebGLRenderer, scene: T.Scene, levels: T.Group[]) {
  if (!renderer.extensions.has('EXT_color_buffer_float')) {
    return (camera: T.PerspectiveCamera) => renderer.render(scene, camera);
  }
  const room = new RoomEnvironment();
  const generator = new T.PMREMGenerator(renderer);
  scene.environment = generator.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.19;
  generator.dispose();
  room.dispose();

  const size = new T.Vector2();
  const frame = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    type: T.HalfFloatType,
    samples: 2,
  });
  const inverseProjection = new T.Matrix4();
  const cameraWorld = new T.Matrix4();
  const floors = new T.Vector4();
  const contacts = floorContacts(levels);
  const output = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms: {
        image: { value: frame.texture },
        depth: { value: frame.depthTexture },
        resolution: { value: size },
        inverseProjection: { value: inverseProjection },
        cameraWorld: { value: cameraWorld },
        floors: { value: floors },
        contacts: { value: contacts.texture },
        region: { value: contacts.region },
      },
      depthTest: false,
      depthWrite: false,
      vertexShader: `void main() { gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: `
        uniform sampler2D image, depth, contacts;
        uniform vec4 region, floors;
        uniform vec2 resolution;
        uniform mat4 inverseProjection, cameraWorld;

        vec3 viewPosition(vec2 uv) {
          vec4 p = inverseProjection * vec4(vec3(uv, texture2D(depth, uv).r) * 2. - 1., 1.);
          return p.xyz / p.w;
        }

        float visibility(vec2 uv) {
          vec3 center = viewPosition(uv);
          vec3 normal = normalize(cross(dFdx(center), dFdy(center)));
          float pixel = -2. * center.z * inverseProjection[1][1] / resolution.y;
          float radius = clamp(4. / pixel, 2., 24.);
          float angle = 6.283185 * fract(dot(gl_FragCoord.xy, vec2(0.25, 0.4375)));
          vec2 direction = vec2(cos(angle), sin(angle));
          float blocked = 0.;
          for (int i = 0; i < 16; ++i) {
            vec2 offset = round(direction * (1. + radius * float(i) / 16.));
            vec3 delta = viewPosition(uv + offset / resolution) - center;
            float distanceToSample = max(length(delta), 0.001);
            float horizon = dot(normal, delta) / distanceToSample;
            blocked += max(horizon - 0.08, 0.) * (1. - smoothstep(0., 6., distanceToSample));
            direction = mat2(-0.737369, 0.67549, -0.67549, -0.737369) * direction;
          }
          vec3 world = (cameraWorld * vec4(center, 1.)).xyz;
          vec4 weights = 1. - smoothstep(vec4(0.35), vec4(1.3), abs(world.y - floors));
          vec4 footprints = texture2D(contacts, (world.xz - region.xy) / region.zw);
          float facingUp = max(0., (mat3(cameraWorld) * normal).y);
          float contact = dot(weights, footprints) * facingUp;
          return 1. - min(0.58, blocked * 1.65 / 16. + contact * 0.46);
        }

        void main() {
          vec2 uv = gl_FragCoord.xy / resolution;
          gl_FragColor = texture2D(image, uv);
          gl_FragColor.rgb *= visibility(uv);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  return (camera: T.PerspectiveCamera) => {
    renderer.getDrawingBufferSize(size);
    frame.setSize(size.x, size.y);
    inverseProjection.copy(camera.projectionMatrixInverse);
    levels.forEach((level, i) => floors.setComponent(i, level.position.y));
    renderer.setRenderTarget(frame);
    renderer.render(scene, camera);
    cameraWorld.copy(camera.matrixWorld);
    renderer.setRenderTarget(null);
    output.render(renderer);
  };
}
