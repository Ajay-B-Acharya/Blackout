'use strict';
// Fog uses the world height of the ray reconstructed from view-space vertices.
// The per-vertex value is interpolated perspective-correctly on long road triangles.
function heightFog() {
  T.ShaderChunk.fog_pars_vertex += '\n#ifdef USE_FOG\n varying float vAltitude;\n#endif\n';
  T.ShaderChunk.fog_pars_fragment += '\n#ifdef USE_FOG\n varying float vAltitude;\n#endif\n';
  T.ShaderChunk.fog_vertex += `
  #ifdef USE_FOG
   vAltitude=cameraPosition.y+dot(viewMatrix[1].xyz,mvPosition.xyz);
  #endif
 `;
  T.ShaderChunk.fog_fragment = `
 #ifdef USE_FOG
  float path=max(0.,vFogDepth-6.);
  float profile=0.49+0.61*exp(-max(0.,vAltitude)*0.053);
  float fogFactor=1.-exp(-fogDensity*fogDensity*path*path*profile);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogFactor);
 #endif`;
}
const post = {};
const screenVS = `varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`;
function screenPass(uniforms, body) {
  const material = new T.ShaderMaterial({
    vertexShader: screenVS,
    fragmentShader: 'varying vec2 coord;\n' + body,
    depthTest: false,
    depthWrite: false,
    uniforms,
  });
  return new T.Mesh(new T.PlaneGeometry(2, 2), material);
}
function drawPass(mesh, target) {
  renderer.setRenderTarget(target);
  renderer.render(mesh, post.ortho);
}
function prepareEffects(w, h) {
  if (!post.base) {
    post.ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
    post.hdr = renderer.extensions.has('EXT_color_buffer_float');
    post.base = new T.WebGLRenderTarget(w, h, {
      type: post.hdr ? T.HalfFloatType : undefined,
      depthTexture: new T.DepthTexture(w, h),
    });
    post.fog = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
    post.mist = screenPass(
      {
        depthTex: { value: post.base.depthTexture },
        clock: { value: 0 },
        inv: { value: camera.projectionMatrixInverse },
        cam: { value: camera.matrixWorld },
      },
      `uniform sampler2D depthTex;uniform float clock;uniform mat4 inv,cam;
  void main(){
    vec4 ray=inv*vec4(coord*2.-1.,texture2D(depthTex,coord).x*2.-1.,1.);
    vec3 d=mat3(cam)*(ray.xyz/ray.w);float dist=min(length(d),92.);
    vec3 stop=normalize(d)*dist;float vapour=0.;
    for(int i=0;i<7;i++){
      vec3 q=cam[3].xyz+stop*((float(i)+.5)/7.);
      float bands=sin(q.x*.37+clock+.56*sin(q.z*.85+clock))+sin(q.z*.32-.55*clock+sin(q.x*.4));
      vapour+=smoothstep(-1.25,1.86,bands)*exp(-max(0.,q.y)*.16);
    }
    gl_FragColor=vec4(vec3(vapour*dist*.00044),1.);
  }`,
    );
    initBloom();
    post.compose = screenPass(
      {
        bloomTex: { value: post.glare.texture },
        base: { value: post.base.texture },
        haze: { value: post.fog.texture },
        vol: { value: 0 },
      },
      `uniform sampler2D base,haze,bloomTex;uniform float vol;
   void main(){
    vec3 c=texture2D(base,coord).rgb+texture2D(bloomTex,coord).rgb*.54;
    c+=texture2D(haze,coord).r*vol*vec3(.54,.71,.87);
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
    );
  }
  post.base.setSize(w, h);
  post.fog.setSize(Math.ceil(w / 5), Math.ceil(h / 5));
}
function renderWorld(w, h, darkness) {
  if (quality === 0) {
    reflectionPass();
    renderer.render(scene, camera);
    return;
  }
  prepareEffects(w, h);
  reflectionPass();
  renderer.setRenderTarget(post.base);
  renderer.render(scene, camera);
  post.mist.material.uniforms.clock.value = settings.reduced ? 0 : worldTime * 0.19;
  if (quality === 2) drawPass(post.mist, post.fog);
  bloom(w, h);
  post.compose.material.uniforms.vol.value = quality === 2 ? 0.57 - 0.455 * darkness : 0;
  drawPass(post.compose, null);
}

// Slot ranges are fixed, so a burst of sparks never starves the rain or dust.
function weatherPool() {
  const r = seeded(441),
    count = 642;
  const particles = Array.from({ length: count }, (_, i) => ({
    type: i < 450 ? 0 : i < 510 ? 1 : i < 542 ? 2 : i < 566 ? 3 : i < 602 ? 4 : 5,
    p: v3(),
    v: v3(),
    age: 10,
    life: 1,
    scale: 1,
  }));
  const mat = new T.ShaderMaterial({
    uniforms: { gain: { value: 1 } },
    depthWrite: false,
    transparent: true,
    vertexShader: `varying vec3 info; varying vec2 st;
   void main(){
    info=instanceColor;st=uv*2.-1.;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
    fragmentShader: `varying vec3 info; varying vec2 st;uniform float gain;
    void main(){
      float t=info.x,r=length(st),a=info.y;
      vec3 col=vec3(.52,.78,.94)*gain;
      if(t<.5)a*=.26*max(0.,1.-r);
      else if(t<1.5){col=vec3(.72,.61,.47)*gain;a*=.36*max(0.,1.-r);}
      else if(t<2.5){col=vec3(.13,.17,.2)*gain;a*=.18*(1.-smoothstep(.05,.93,r+.059*sin(st.x*14.+sin(st.y*9.))));}
      else if(t<3.5){col=vec3(.105,.135,.15)*gain;a*=.79;}
      else if(t<4.5)a*=.152*(1.-smoothstep(.02,.23,abs(r-.77)));
      else {col=vec3(4.3,1.96,.36);a*=max(0.,1.-r);}
      gl_FragColor=vec4(col,a);
      #include <colorspace_fragment>
    }`,
  });
  const mesh = at(scene, new T.InstancedMesh(flat, mat, count));
  mesh.frustumCulled = false;
  const dummy = new T.Object3D(),
    data = new T.Color(),
    dir = v3();
  function spawn(o) {
    const t = o.type,
      p = o.p,
      v = o.v;
    o.age = 0;
    o.scale = 0.65 + r() * 0.8;
    const d = 2 + r() * 25;
    p.copy(camera.position).addScaledVector(dir, d);
    p.x += (r() - 0.5) * d * 1.6;
    p.z += (r() - 0.5) * d * 1.6;
    p.y = r() * 7;
    if (!t) {
      o.life = 0.81;
      v.set(-2.1, -15.6, 0.38);
      p.y += 2;
    }
    if (t === 1) {
      o.life = 3;
      v.set(-1.6, 0.18, r() * 0.37);
    }
    if (t === 2) {
      o.life = 5 + r() * 4;
      p.y = 0.4;
      v.set(-0.58, 0.82, 0.08);
    }
    if (t === 3) {
      o.life = 3.4;
      v.set(-1, -1.8, 0.29);
      p.y += 3;
    }
    if (t === 4) {
      o.life = 0.41;
      p.y = 0.033;
      v.set(0, 0, 0);
    }
    if (t === 5) {
      const near = bots.find(
        (b) =>
          b.root.visible &&
          b.root.position.distanceToSquared(camera.position) < 1950 &&
          lens.containsPoint(b.root.position),
      );
      if (!near || (!firing && Math.sin(worldTime * 2.7) < 0.62)) {
        o.life = 0.1;
        p.y = -3;
        return;
      }
      p.copy(near.root.position);
      p.y = 7.11;
      p.x += 1.56;
      o.life = 0.49 + r() * 0.51;
      v.set((r() - 0.5) * 4, r() * 2, (r() - 0.5) * 4);
    }
    if (!lens.containsPoint(p)) {
      o.life = 0.13;
      p.y = -5;
    }
  }
  return function (dt, darkness) {
    mesh.visible = !settings.reduced && !player.inside;
    if (!mesh.visible) return;
    camera.getWorldDirection(dir);
    mesh.count = 0;
    mat.uniforms.gain.value = 1 - 0.82 * darkness;
    const wet = Math.max(0, Math.cos(worldTime * 0.091));
    const limit = [0.21, 0.59, 1][quality];
    for (let i = 0; i < count; i++) {
      const o = particles[i],
        t = o.type;
      if (((i * 73) % 101) / 101 > limit * (t === 0 || t === 4 ? wet : 1)) continue;
      if (
        o.age >= o.life ||
        (o.p.y < 0 && o.age > 0.16) ||
        o.p.distanceToSquared(camera.position) > 1681
      )
        spawn(o);
      o.age += dt;
      if (t === 5) o.v.y -= dt * 10;
      o.p.addScaledVector(o.v, dt);
      if (o.p.y < 0 || !lens.containsPoint(o.p)) continue;
      const f = clamp(o.age / o.life, 0, 1),
        s = o.scale;
      dummy.position.copy(o.p);
      dummy.quaternion.copy(camera.quaternion);
      if (t === 0) {
        dummy.scale.set(0.022 * s, 0.51 * s, 1);
        dummy.rotateZ(-0.13);
      }
      if (t === 1) dummy.scale.setScalar(0.048 * s);
      if (t === 2) dummy.scale.setScalar(s * (2 + f * 7));
      if (t === 3) {
        dummy.rotateZ(o.age * 5);
        dummy.scale.set(0.036 * s, 0.079 * s, 1);
      }
      if (t === 4) {
        dummy.rotation.set(-PI / 2, 0, 0);
        dummy.scale.setScalar(s * (0.04 + f * 0.23));
      }
      if (t === 5) {
        dummy.scale.set(0.036, 0.152, 1);
        dummy.rotateZ(o.v.x * 0.38);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(mesh.count, dummy.matrix);
      mesh.setColorAt(mesh.count++, data.setRGB(t, Math.sin(f * PI), 0));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
}

// In offscreen passes opaque emitters write a zero in the otherwise unused
// coverage channel. Reflective glass, white road paint and signs stay unmarked.
function bloomSource(m) {
  const prior = m.onBeforeCompile;
  m.onBeforeCompile = function (s, r) {
    prior.call(this, s, r);
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      '#include <opaque_fragment>\ngl_FragColor.a=0.;',
    );
  };
  m.customProgramCacheKey = () => m.name + '-luminous';
}
function initBloom() {
  const target = () => new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  post.glare = target();
  post.buffer = target();
  post.extract = screenPass(
    { src: { value: post.base.texture }, offset: { value: new T.Vector2() } },
    `uniform sampler2D src;uniform vec2 offset;
 vec3 source(vec2 p){vec4 e=texture2D(src,p);return min(e.rgb,vec3(2.))*max(0.,1.-e.a);}
 void main(){
  vec2 a=offset,b=vec2(-a.x,a.y);
  vec3 light=source(coord+a)+source(coord-a)+source(coord+b)+source(coord-b);
  gl_FragColor=vec4(.18*light,1.);
 }`,
  );
  post.blur = screenPass(
    { src: { value: null }, dir: { value: new T.Vector2() } },
    `uniform sampler2D src;uniform vec2 dir;
 void main(){
  vec3 c=texture2D(src,coord).rgb*.227;
  c+=(texture2D(src,coord+dir*1.385).rgb+texture2D(src,coord-dir*1.385).rgb)*.316;
  c+=(texture2D(src,coord+dir*3.231).rgb+texture2D(src,coord-dir*3.231).rgb)*.0705;
  gl_FragColor=vec4(c,1.);
 }`,
  );
}
function bloom(w, h) {
  const a = Math.ceil(w / 4),
    b = Math.ceil(h / 4);
  post.glare.setSize(a, b);
  post.buffer.setSize(a, b);
  post.extract.material.uniforms.offset.value.set(1 / w, 1 / h);
  drawPass(post.extract, post.glare);
  const u = post.blur.material.uniforms;
  u.src.value = post.glare.texture;
  u.dir.value.set(1.28 / a, 0);
  drawPass(post.blur, post.buffer);
  u.src.value = post.buffer.texture;
  u.dir.value.set(0, 1.28 / b);
  drawPass(post.blur, post.glare);
}

// Linear lighting, one filmic transform on the display pass, then the sRGB OETF.
function film() {
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.outputColorSpace = T.SRGBColorSpace;
  T.ShaderChunk.tonemapping_fragment = `
 #ifdef TONE_MAPPING
  vec3 filmSignal=max(gl_FragColor.rgb,vec3(0.));
  float light=dot(filmSignal,vec3(.2126,.7152,.0722));
  float toe=1.-smoothstep(.005,.23,light);
  filmSignal=mix(vec3(light),filmSignal,.942);
  filmSignal*=mix(vec3(1.034,1.,.963),vec3(.884,1.035,1.097),toe);
  filmSignal+=toe*vec3(.004,.007,.011);
  gl_FragColor.rgb=toneMapping(filmSignal);
 #endif`;
}
