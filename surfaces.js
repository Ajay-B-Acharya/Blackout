'use strict';
const finishes = new Map(),
  surfaces = new Map();
// A periodic height field supplies normals. RGB color is sRGB, data textures are linear.
function field(seed, n = 256) {
  const r = seeded(seed),
    a = new Float32Array(n * n);
  for (let step = 64; step >= 1; step /= 2) {
    const w = n / step,
      g = Float32Array.from({ length: w * w }, () => r() - 0.5);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const i = Math.floor(x / step),
          j = Math.floor(y / step),
          tx = x / step - i,
          ty = y / step - j;
        const row = (v) => g[i + v * w] * (1 - tx) + g[((i + 1) % w) + v * w] * tx;
        a[x + y * n] += (row(j) * (1 - ty) + row((j + 1) % w) * ty) * 0.29;
      }
  }
  return a;
}
function surfaceSet(kind) {
  if (surfaces.has(kind)) return surfaces.get(kind);
  const n = 256,
    r = seeded(kind.length * 217),
    a = field(kind.charCodeAt(0) * 23);
  const rust = kind === 'steel',
    weave = kind === 'cloth',
    chipped = kind === 'paint' || rust;
  const data = (draw, linear = false) => {
    const t = texture(n, n, (c) => {
      const img = c.createImageData(n, n);
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const i = x + y * n;
          img.data.set([...draw(x, y, i), 255], i * 4);
        }
      c.putImageData(img, 0, 0);
    });
    t.wrapS = t.wrapT = T.RepeatWrapping;
    if (linear) t.colorSpace = T.NoColorSpace;
    t.anisotropy = 2;
    return t;
  };
  if (chipped || kind === 'cement')
    for (let j = 0; j < (chipped ? 165 : 23); j++) {
      let x = r() * n,
        y = r() * n,
        angle = r() * PI;
      const len = chipped ? r() * 31 : 13 + r() * 65;
      for (let i = 0; i < len; i++) {
        a[(x & 255) + (y & 255) * n] -= chipped ? 0.28 : 0.46;
        angle += (r() - 0.5) * (chipped ? 0.09 : 0.97);
        x += Math.cos(angle);
        y += Math.sin(angle);
      }
    }
  for (let i = 0; i < a.length; i++)
    a[i] += weave ? ((i % 2) ^ ((i >> 8) % 2)) * 0.19 : (r() - 0.5) * 0.12;
  const map = data((x, y, i) => {
    const c = clamp(226 + a[i] * 109, 108, 255);
    return rust && a[i] < -0.197 ? [246, c * 0.68, c * 0.45] : [c, c, c];
  });
  const normalMap = data((x, y, i) => {
    const dx = a[((x + 1) % n) + y * n] - a[((x + 255) % n) + y * n],
      dy = a[x + ((y + 1) % n) * n] - a[x + ((y + 255) % n) * n];
    const s = 127 / Math.hypot(dx, dy, 0.48);
    return [128 - dx * s, 128 + dy * s, 128 + 0.48 * s];
  }, true);
  const roughnessMap = data((x, y, i) => [0, 213 - a[i] * 107, 0], true);
  const params = { map, normalMap, roughnessMap };
  surfaces.set(kind, params);
  return params;
}
function coating(kind, custom = null) {
  if (!custom && finishes.has(kind)) return finishes.get(kind);
  const [metalness, roughness, depth] = {
    steel: [0.48, 0.79, 0.38],
    paint: [0.34, 0.49, 0.21],
    cloth: [0.016, 0.99, 0.58],
    cement: [0.025, 0.99, 0.65],
    road: [0.06, 0.96, 0.72],
    glass: [0.42, 0.28, 0.04],
  }[kind];
  const maps = surfaceSet(kind);
  const m = new T.MeshStandardMaterial({
    ...maps,
    map: custom || maps.map,
    metalness,
    roughness,
    vertexColors: !custom,
  });
  m.normalScale.setScalar(depth);
  m.name = kind;
  if (custom && kind === 'cement' && custom.image.width === 768) {
    m.aoMap = bakeFacadeAO(custom);
    m.aoMapIntensity = 0.83;
  }
  if (!custom) finishes.set(kind, m);
  return m;
}
function makePavement() {
  const t = roadTexture();
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(24, 24);
  t.offset.set(0.5, 0.5);
  const g = new T.PlaneGeometry(864, 864);
  asphalt = coating('road', t);
  asphalt.normalMap.repeat.set(196, 196);
  asphalt.roughnessMap.repeat.set(89, 89);
  const road = at(scene, new T.Mesh(g, asphalt));
  road.rotation.x = -PI / 2;
  puddles(road);
  bakeStreetAO();
}

// Rasterize each foundation footprint once into a shared city-space occlusion
// atlas. The soft penumbra affects skylight, never emissive light.
function bakeStreetAO() {
  const size = 1024;
  const ao = texture(size, size, (c) => {
    c.fillStyle = 'white';
    c.fillRect(0, 0, size, size);
    c.save();
    c.translate(512, 512);
    c.scale(size / 432, size / 432);
    for (const b of blocks) {
      const x = (b.y - 5) * BLOCK,
        z = (5 - b.x) * BLOCK;
      c.save();
      c.translate(x, z);
      c.rotate(-(b.yaw || 0));
      for (let j = 15; j >= 0; j--) {
        c.fillStyle = 'rgba(0,0,0,' + (0.015 + (15 - j) * 0.005) + ')';
        const pad = 0.2 + j * j * 0.029;
        c.fillRect(-b.l * 36 - pad, -b.w * 36 - pad, b.l * 72 + pad * 2, b.w * 72 + pad * 2);
      }
      c.restore();
    }
    c.restore();
  });
  ao.colorSpace = T.NoColorSpace;
  // Ground plane spans -432..432, centered at the world origin.
  ao.repeat.set(2, 2);
  ao.offset.set(-0.5 - 180 / 432, -0.5 + 180 / 432);
  asphalt.aoMap = ao;
  asphalt.aoMapIntensity = 0.87;
}
function bakeFacadeAO(tex) {
  const im = tex.image;
  const ao = texture(im.width, im.height, (c) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, im.width, im.height);
    for (let x = 0; x < im.width; x += 128)
      for (let y = 0; y < im.height; y += 128) {
        const g = c.createLinearGradient(x, y + 10, x, y + 94);
        g.addColorStop(0, '#4b4b4b');
        g.addColorStop(0.22, '#a4a4a4');
        g.addColorStop(0.82, '#dadada');
        g.addColorStop(1, '#eeeeee');
        c.fillStyle = g;
        c.fillRect(x + 10, y + 10, 108, 84);
        c.fillStyle = '#898989';
        c.fillRect(x, y, 128, 4);
        c.fillStyle = '#686868';
        c.fillRect(x + 10, y + 10, 6, 81);
      }
  });
  ao.colorSpace = T.NoColorSpace;
  ao.wrapT = ao.wrapS = T.RepeatWrapping;
  return ao;
}
// Approximate short-range occlusion from opposing solid angles at the center
// of each rigid component. This is baked into vertex colors only during assembly.
function contactBake(parts) {
  const spheres = parts.map((m) => ({ p: m.position, r: Math.min(0.8, m.scale.length() * 0.28) }));
  return parts.map((m, k) => {
    let shade = 0;
    const a = spheres[k];
    for (let j = 0; j < spheres.length; j++) {
      if (k === j) continue;
      const b = spheres[j],
        d = a.p.distanceToSquared(b.p);
      if (d > 5 * (a.r + b.r) ** 2) continue;
      shade += (b.r * b.r) / (0.0001 + d + b.r * b.r + a.r * a.r);
    }
    return Math.max(0.64, 1 - 0.082 * shade);
  });
}

// Linear radiance panorama, prefiltered once into a roughness-dependent environment.
function makeSky() {
  const w = 512,
    h = 256,
    buffer = new Float32Array(w * h * 4),
    clouds = field(3765);
  function noise(u, v) {
    const x = Math.floor(u),
      y = Math.floor(v),
      fx = u - x,
      fy = v - y;
    const row = (j) =>
      clouds[(x & 255) + (j & 255) * 256] * (1 - fx) + clouds[((x + 1) & 255) + (j & 255) * 256] * fx;
    return row(y) * (1 - fy) + row(y + 1) * fy;
  }
  const direction = v3(),
    zenith = new T.Color('#506679'),
    edge = new T.Color('#becfda'),
    radiance = new T.Color();
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const phi = (j / h - 0.5) * PI,
        a = (i / w - 0.5) * 2 * PI,
        y = Math.sin(phi);
      direction.set(Math.cos(phi) * Math.cos(a), y, Math.cos(phi) * Math.sin(a));
      const cloud = noise(i * 0.5, y * 168) + noise(i, y * 193) * 0.43;
      const sunDot = Math.max(0, direction.dot(sunlight));
      if (y > 0) {
        radiance
          .copy(edge)
          .lerp(zenith, Math.pow(y, 0.52))
          .multiplyScalar(1.19 + cloud * 0.84);
        const spec = (Math.pow(sunDot, 9) * 1.7 + Math.pow(sunDot, 188) * 6) * (1.25 + cloud);
        radiance.r += spec;
        radiance.g += spec * 0.92;
        radiance.b += spec * 0.79;
      } else radiance.setRGB(0.041, 0.065, 0.082).multiplyScalar(1.06 + cloud);
      const k = (i + j * w) * 4;
      radiance.toArray(buffer, k);
      buffer[k + 3] = 1;
    }
  const hdr = new T.DataTexture(buffer, w, h, T.RGBAFormat, T.FloatType);
  hdr.mapping = T.EquirectangularReflectionMapping;
  hdr.needsUpdate = true;
  if (
    renderer.extensions.has('EXT_color_buffer_float') &&
    renderer.extensions.has('OES_texture_float_linear')
  ) {
    const prefilter = new T.PMREMGenerator(renderer),
      probe = prefilter.fromEquirectangular(hdr);
    scene.environment = probe.texture;
    prefilter.dispose();
  }
  hdr.dispose();
  const view = texture(w, h, (c) => {
    const data = c.createImageData(w, h);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const dst = (j * w + i) * 4,
          src = ((h - j - 1) * w + i) * 4;
        for (let k = 0; k < 3; k++) data.data[dst + k] = Math.pow(buffer[src + k], 1 / 2.2) * 246;
        data.data[dst + 3] = 255;
      }
    c.putImageData(data, 0, 0);
  });
  const mesh = new T.SphereGeometry(355, 54, 32);
  const uv = mesh.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  sky = at(
    scene,
    new T.Mesh(mesh, new T.MeshBasicMaterial({ map: view, side: T.DoubleSide, fog: false })),
  );
}
function emitMaterial(vertexColors) {
  const m = new T.MeshStandardMaterial({
    color: 0x000000,
    emissive: 0xffffff,
    emissiveIntensity: 3.15,
    vertexColors,
    roughness: 0.77,
  });
  m.name = 'emitter';
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
   #include <emissivemap_fragment>
   #ifdef USE_COLOR
    totalEmissiveRadiance*=vColor.rgb;
   #endif`,
    );
  };
  bloomSource(m);
  return m;
}
let spill;
function luminous(darkness) {
  if (!spill) {
    spill = at(scene, new T.PointLight(0xff9859, 0, 12, 1.65));
    for (const m of landmarks) {
      m.signs = [];
      m.root.traverse((o) => {
        if (o.isMesh && o.material.map && !o.material.transparent) m.signs.push(o);
      });
    }
    const lamp = new T.MeshStandardMaterial({
      emissive: 0xd4f5ff,
      emissiveIntensity: 3.2,
      color: 0x202830,
    });
    lamp.name = 'streetlight';
    bloomSource(lamp);
    for (const l of powerLights) l.children.find((m) => m.isMesh).material = lamp;
  }
  let best = 16,
    active = null;
  for (const m of landmarks) {
    if (!m.root.visible) continue;
    const live = m.litGroup.visible;
    for (const s of m.signs) s.material.color.setScalar(live ? 1 : 0.19);
    const dist = m.root.position.distanceTo(camera.position);
    if (live && dist < best) {
      active = m;
      best = dist;
    }
  }
  let light = null;
  for (let i = 0; i < powerLights.length; i++) {
    const l = powerLights[i],
      pos = l.parent.position;
    const blink =
      !settings.reduced &&
      i % 5 === 0 &&
      Math.sin(worldTime * 3 + i) > 0.9 &&
      Math.cos(worldTime * 31) < -0.15;
    l.visible = l.visible && !blink && pos.distanceToSquared(camera.position) < (quality ? 5041 : 1764);
    const d = pos.distanceTo(camera.position);
    if (l.visible && !active && d < best) {
      light = l;
      best = d;
    }
  }
  spill.intensity = 0;
  if (quality) {
    if (active) {
      spill.color.set(active.type === 'tower' ? 0xff7037 : 0x45ffdb);
      spill.position.copy(active.root.position);
      spill.position.y = 2.86;
      spill.intensity = 31 * clamp((16 - best) / 6, 0, 1);
    } else if (light) {
      spill.position.copy(light.parent.position);
      spill.position.y = 5.94;
      spill.position.x -= 2.35;
      spill.color.set(0xcbe9ff);
      spill.intensity = 28 * clamp((16 - best) / 7, 0, 1);
    }
  }
  if (ride) {
    pool.position.set(
      ride.y * BLOCK + Math.sin(ride.angle) * 5,
      1.03,
      -ride.x * BLOCK - Math.cos(ride.angle) * 5,
    );
    pool.intensity = 17 + 32 * darkness;
  }
}
// Directional sky rim and warm spill from a nearby beacon.
const edgeSky = { value: 1 },
  edgeLamp = { value: new T.Vector3() },
  edgePower = { value: 0 };
function rimMaterial(m) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { edgeSky, edgeLamp, edgePower });
    s.fragmentShader =
      'uniform float edgeSky, edgePower;uniform vec3 edgeLamp;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
     vec3 worldN=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
     float grazing=pow(clamp(1.-abs(dot(nonPerturbedNormal,normalize(vViewPosition))),0.,1.),3.);
     float cold=smoothstep(-.34,.9,dot(worldN,normalize(vec3(-.52,.79,-.45))));
     vec3 lampDelta=edgeLamp+(transpose(mat3(viewMatrix))*vViewPosition)-cameraPosition;
     float amber=clamp(dot(normalize(lampDelta),worldN),0.,1.)*edgePower/(1.+dot(lampDelta,lampDelta)*.024);
     outgoingLight+=grazing*(vec3(.09,.19,.27)*cold*edgeSky+vec3(.31,.104,.032)*amber);
     #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => m.name + '-edge';
}
function rimSources(darkness) {
  edgeSky.value = 1 - 0.51 * darkness;
  const source = nearest(player, robots);
  edgeLamp.value.set(source.y * BLOCK, 7.5, -source.x * BLOCK);
  edgePower.value = 1;
  if (spill.intensity > 0 && spill.color.r > spill.color.b) {
    edgeLamp.value.copy(spill.position);
    edgePower.value = 1.2;
  }
}
// One road surface. The normal/roughness mix changes only inside wet patches.
const water = {
  phase: { value: 0 },
  level: { value: 0 },
  mask: { value: null },
  reflected: { value: null },
  project: { value: new T.Matrix4() },
};
let mirror,
  roadMesh,
  mirrorTime = -1;
function puddles(road) {
  roadMesh = road;
  const a = field(456);
  const t = texture(256, 256, (c) => {
    const img = c.createImageData(256, 256);
    for (let i = 0; i < a.length; i++) {
      const v = clamp(118 + a[i] * 225, 0, 255);
      img.data.set([v, v, v, 255], i * 4);
    }
    c.putImageData(img, 0, 0);
  });
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.NoColorSpace;
  water.routes = { value: boulevardMap() };
  water.mask.value = t;
  water.reflected.value = t;
  asphalt.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, water);
    s.vertexShader =
      'varying vec2 street;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nstreet=position.xy;');
    s.fragmentShader =
      'varying vec2 street;uniform float phase,level;uniform sampler2D mask,reflected,routes;uniform mat4 project;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          vec4 roadPaint=texture2D(routes,street/432.+vec2(1./12.));
          diffuseColor.rgb=mix(diffuseColor.rgb,roadPaint.rgb,roadPaint.a*.929);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
     #include <roughnessmap_fragment>
     float wet=smoothstep(.499,.619,texture2D(mask,street*.048).r+.137*(texture2D(mask,street*.132).g-.5));
     wet*=1.-smoothstep(28.,62.,length(vViewPosition));
     roughnessFactor=mix(roughnessFactor,.168,wet);
     diffuseColor.rgb*=1.-wet*.55;`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
     #include <normal_fragment_maps>
     vec2 distortion=(texture2D(normalMap,street*.164+phase*vec2(.027,.011)).xy+
                      texture2D(normalMap,street.yx*.28-phase*vec2(.014,.039)).xy-1.);
     vec2 point=fract(street*.78)-.5;
     float radius=length(point);
     float ripple=sin(radius*89.-phase*6.)*(1.-smoothstep(.001,.45,radius));
     distortion+=point*ripple*.46;
     normal=normalize(mix(normal,nonPerturbedNormal+vec3(distortion*.073,0.),wet*.945));`,
        )
        .replace(
          '#include <opaque_fragment>',
          `
     float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
     float fresnel=.045+.955*pow(1.-facing,5.);
     if(level>.0&&wet>.005){
       vec4 h=project*vec4(street,0.,1.);
       vec2 tc=h.xy/max(.0001,h.w)+distortion*vec2(.006,.026);
       vec2 rim=smoothstep(vec2(0.),vec2(.07),min(tc,1.-tc));
       vec3 reflectedLightSample=texture2D(reflected,clamp(tc,.001,.999)).rgb;
       outgoingLight=mix(outgoingLight,reflectedLightSample,level*wet*rim.x*rim.y*(.29+.63*fresnel));
     }
     #include <opaque_fragment>`,
        );
  };
  asphalt.customProgramCacheKey = () => 'road-water';
}
function reflectionPass() {
  water.phase.value = settings.reduced ? 0 : worldTime;
  water.level.value = 0;
  if (quality !== 2 || !post.hdr || camera.rotation.x > 0.24) return;
  if (!mirror) {
    mirror = new T.Reflector(flat, {
      textureWidth: 416,
      textureHeight: 240,
      multisample: 0,
      clipBias: 0.002,
    });
    mirror.rotation.x = -PI / 2;
    mirror.updateMatrixWorld();
    water.project.value = mirror.material.uniforms.textureMatrix.value;
    water.reflected.value = mirror.getRenderTarget().texture;
  }
  if (worldTime - mirrorTime > 0.12) {
    roadMesh.visible = false;
    const omit = [];
    for (const { mesh, bulb } of batches.values())
      if (!bulb && mesh.visible) {
        mesh.visible = false;
        omit.push(mesh);
      }
    for (const m of [...fleet, ...bots, ...runners, ...landmarks, ...dropModels]) {
      if (m.root.visible && m.root.position.distanceToSquared(camera.position) > 50 ** 2) {
        m.root.visible = false;
        omit.push(m.root);
      }
    }
    for (const o of pieces)
      if (o.visible && o.position.distanceToSquared(camera.position) > 65 ** 2) {
        o.visible = false;
        omit.push(o);
      }
    try {
      mirror.onBeforeRender(renderer, scene, camera);
    } finally {
      roadMesh.visible = true;
      omit.forEach((o) => (o.visible = true));
    }
    mirrorTime = worldTime;
  }
  water.level.value = 1;
}
