'use strict';
const modes = ['Auto', 'Low', 'Medium', 'High'];
let budget = 1,
  quality = 1,
  slow = 0,
  sampleStart = 0,
  frames = 0,
  lastMode,
  autoLevel = 1;
const mobileGPU = matchMedia('(pointer:coarse)').matches;
function resolution() {
  const now = performance.now();
  if (lastMode !== settings.graphics) {
    lastMode = settings.graphics;
    budget = mobileGPU ? 0.93 : 1;
    slow = frames = 0;
    sampleStart = now;
    autoLevel = mobileGPU ? 0 : 1;
  }
  const auto = settings.graphics === 'Auto';
  quality = auto ? autoLevel : Math.max(0, modes.indexOf(settings.graphics) - 1);
  if (frames === 0 || now - sampleStart > 2800) {
    sampleStart = now;
    frames = 0;
  }
  if (++frames > 9 && now - sampleStart > 900) {
    const fps = (frames * 1000) / (now - sampleStart);
    if (fps < 35) {
      budget = Math.max(0.62, budget * 0.87);
      slow++;
    } else {
      if (fps > 53) budget = Math.min(1, budget + 0.045);
      slow = 0;
    }
    if (auto && slow >= 2 && quality > 0) {
      autoLevel--;
      slow = 0;
      budget = 1;
    }
    sampleStart = now;
    frames = 0;
  }
  const max = [880, 1240, 1640][quality];
  return (
    Math.min(
      devicePixelRatio,
      1.65,
      max / Math.max(innerWidth, innerHeight),
      Math.sqrt((max * max * 0.6) / (innerWidth * innerHeight)),
    ) * budget
  );
}
const blocks3D = [],
  batches = new Map(),
  lens = new T.Frustum(),
  vp = new T.Matrix4();
let batching = false;
function collectStatic(root, b) {
  root.updateMatrixWorld(true);
  const record = {
    lot: b,
    center: root.position.clone(),
    bounds: new T.Box3(),
    near: [],
    medium: [],
    far: [],
  };
  const radius = b ? 19 : 4;
  record.bounds.min.set(root.position.x - radius, -1, root.position.z - radius);
  record.bounds.max.set(root.position.x + radius, b ? b.h * 0.223 + 18 : 10, root.position.z + radius);
  function queue(m, level) {
    const raw = !m.material.map;
    const type = m.material.isMeshBasicMaterial ? 'bulb' : b ? 'cement' : 'steel';
    const key = (raw ? type : m.material.id) + '-' + m.geometry.id;
    if (!batches.has(key)) {
      const mat = raw ? (type === 'bulb' ? emitMaterial(false) : coating(type).clone()) : m.material;
      mat.vertexColors = false;
      batches.set(key, { geo: m.geometry, mat, count: 0, bulb: type === 'bulb' && raw });
    }
    const batch = batches.get(key);
    batch.count++;
    const elevation =
      b && !b.yaw && m.parent !== root && m.position.z > 5 && m.parent.position.lengthSq() === 0;
    const normal = elevation ? (Math.round(m.parent.rotation.y / (Math.PI / 2)) + 4) % 4 : -1;
    level.push({ batch, transform: m.matrixWorld, color: m.material.color, normal });
  }
  const remove = [];
  root.traverse((m) => {
    if (!m.isMesh || m.material.transparent || powerLights.includes(m.parent)) return;
    if (m.geometry !== cube && m.geometry !== flat && m.geometry !== cyl) return;
    const major = m.scale.lengthSq() > 24 || m.material.map;
    queue(m, major ? record.medium : record.near);
    remove.push(m);
  });
  remove.forEach((m) => m.removeFromParent());
  if (b) {
    const proxy = box(root, '#283844', 0, 2, 0, b.l * 72, 4, b.w * 72);
    proxy.updateMatrixWorld();
    queue(proxy, record.far);
    proxy.removeFromParent();
  }
  if (!b && root.parent !== scene) {
    record.perimeter = true;
    record.medium.push(...record.near);
    record.near.length = 0;
  }
  blocks3D.push(record);
}
function finalizeStatic() {
  for (const b of batches.values()) {
    const m = (b.mesh = new T.InstancedMesh(b.geo, b.mat, b.count));
    m.frustumCulled = false; // Each source cell is culled before upload.
    m.name = b.bulb ? 'beacons' : 'static';
    scene.add(m);
  }
  for (const parent of pieces) {
    parent.traverse((o) => {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    });
  }
}
function emit(entries) {
  for (const e of entries) {
    const pos = e.transform.elements,
      eye = camera.position;
    if (
      (e.normal === 0 && pos[14] > eye.z + 1) ||
      (e.normal === 1 && pos[12] > eye.x + 1) ||
      (e.normal === 2 && pos[14] < eye.z - 1) ||
      (e.normal === 3 && pos[12] < eye.x - 1)
    )
      continue;
    const mesh = e.batch.mesh;
    mesh.setMatrixAt(mesh.count, e.transform);
    mesh.setColorAt(mesh.count++, e.color);
  }
}
function visibility() {
  lens.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const b of batches.values()) b.mesh.count = 0;
  const far = [108, 128, 145][quality],
    near = [32, 45, 53][quality];
  for (const b of blocks3D) {
    if (b.lot?.fallen) continue;
    if (b.perimeter) {
      emit(b.medium);
      continue;
    }
    const d = b.center.distanceToSquared(camera.position);
    if (d > far * far || (d > 34 * 34 && !lens.intersectsBox(b.bounds))) continue;
    if (d < near * near) emit(b.near);
    if (d < (near + 27) ** 2) emit(b.medium);
    else emit(b.far);
  }
  for (const { mesh } of batches.values()) {
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) continue;
    for (const a of [mesh.instanceMatrix, mesh.instanceColor]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, mesh.count * a.itemSize);
      a.needsUpdate = true;
    }
  }
}

// Snap the center of the local shadow projection in light-space texels.
const sunlight = v3(-0.38, 1, -0.42).normalize();
const axisX = v3()
    .crossVectors(v3(0, 1, 0), sunlight)
    .normalize(),
  axisY = v3().crossVectors(sunlight, axisX);
function initShadows() {
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  scene.add(sun.target);
  const s = sun.shadow;
  s.normalBias = 0.033;
  s.bias = -0.00024;
  Object.assign(s.camera, { near: 1, far: 124 });
  s.camera.updateProjectionMatrix();
  scene.traverse((m) => {
    if (!m.isMesh || !m.material.isMeshStandardMaterial) return;
    m.receiveShadow = true;
    m.castShadow = m.material !== asphalt && !m.isInstancedMesh;
  });
  for (const b of blocks3D)
    if (b.bounds.max.y > 10) {
      if (b.center.x < 0 || b.center.z > 0) continue;
      const pad = stain(scene, b.center.x, b.center.z, 32, 32, null, 0.52);
      pad.position.y = 0.169;
      pad.userData.contact = true;
      pieces.push(pad);
    }
}
function updateShadows() {
  const s = sun.shadow,
    side = [512, 896, 1152][quality],
    range = [17, 25, 32][quality];
  if (s.mapSize.x !== side || s.camera.right !== range) {
    s.map?.dispose();
    s.map = null;
    s.mapSize.set(side, side);
    Object.assign(s.camera, { left: -range, right: range, bottom: -range, top: range });
    s.camera.updateProjectionMatrix();
  }
  const aim = camera.getWorldDirection(v3()).multiplyScalar(9).add(camera.position);
  aim.y = 2;
  const unit = (2 * range) / side;
  for (const axis of [axisX, axisY]) {
    const f = aim.dot(axis);
    aim.addScaledVector(axis, Math.round(f / unit) * unit - f);
  }
  sun.target.position.copy(aim);
  sun.position.copy(aim).addScaledVector(sunlight, 81);
  sun.castShadow = renderer.shadowMap.enabled = quality > 0;
}
