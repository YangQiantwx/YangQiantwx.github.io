/* A moving point cloud. Each frame samples the same positions on the skin.
   The 19 signed-short XYZ frames in stride.bin are interleaved by point. */
const FRAMES = 19;
const POINTS = 7400;

// Reverse scripts/delivery.py's lossless packing. Keep the original file for
// browsers without gzip streams. Each decoded frame has the original XYZ order.
async function motionData() {
  const packed = "DecompressionStream" in window;
  const res = await fetch(packed ? "assets/stride-delta.bin?v=e63b0d36" : "assets/stride.bin");
  if (!res.ok) throw new Error("Motion data unavailable");
  if (!packed) return res.arrayBuffer();
  const stream = res.body.pipeThrough(new DecompressionStream("gzip"));
  const data = new Uint8Array(await new Response(stream).arrayBuffer());
  const stride = POINTS * 3;
  const size = FRAMES * stride;
  if (data.length !== size * 2) throw new Error("Incomplete motion data");
  const frames = new Int16Array(size);
  for (let coordinate = 0, i = 0; coordinate < stride; coordinate++) {
    let value = 0;
    for (let j = coordinate; j < size; j += stride, i++) {
      value += data[i] | (data[i + size] << 8);
      frames[j] = value;
    }
  }
  return frames.buffer;
}

const VERTEX = `
  precision highp float;
  attribute vec3 before, start, end, after;
  attribute vec4 seed;
  uniform vec4 view;    // projection scale, center, angle
  uniform vec4 layer;   // frame fraction, trail distance, point scale, opacity
  uniform float night;
  varying vec4 color;

  void main() {
    float u = layer.x;
    vec3 p = start + .5*u * ((end-before) + u*((2.*before-5.*start+4.*end-after)
             + u*(3.*(start-end)+after-before)));
    p *= 32767. / 24000.;
    float lag = layer.y;
    float z = p.x*cos(view.w) - p.z*sin(view.w);
    float x = p.z*cos(view.w) + p.x*sin(view.w);
    float spread = lag * (.08 + .18*lag);
    vec2 dust = (seed.xy - .5) * (.12 + seed.w * seed.w * 1.4);
    vec2 xy = vec2(x-lag, p.y) + dust*spread;
    xy.x -= seed.z*seed.z*lag*.15;
    gl_Position = vec4(xy*view.xy + vec2(view.z,.035),0.,1.);
    float near = smoothstep(-.34,.3,z + .08*(seed.y-.5));
    float r = (.56+.7*seed.x+.55*seed.w) * (1.-.24*min(1.,lag));
    gl_PointSize = max(1., layer.z*r);
    vec3 back = mix(vec3(.08,.42,1.),vec3(.12,.35,.88),night);
    vec3 front = mix(vec3(.023,.01,.26),vec3(.86,.97,1.),night);
    vec3 ink = mix(back,front,near);
    vec3 tail = mix(vec3(.12,.16,.99),vec3(.08,.8,1.),smoothstep(.08,1.2,lag));
    if(lag>0.) ink = mix(tail,ink,.22*(1.-min(lag,1.)));
    color=vec4(ink,layer.w*(.56+.44*seed.y)*(1.-smoothstep(.89,1.,max(abs(gl_Position.x),abs(gl_Position.y)))));
  }`;
const FRAGMENT = `
  precision mediump float;
  varying vec4 color;
  void main(){
    float edge = 1. - smoothstep(.27,.5,distance(gl_PointCoord,vec2(.5)));
    gl_FragColor = vec4(color.rgb, color.a*edge);
  }`;

// No animation is necessary for navigation or reading. Keep the poster if
// WebGL, data transfer or context recovery isn't available.
function makeRenderer(canvas, bytes) {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: false,
    depth: false,
    powerPreference: "low-power",
  });
  if (!gl) throw new Error("WebGL unavailable");
  const program = gl.createProgram();
  for (const [type, code] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const [view, layer, night] = ["view", "layer", "night"].map((key) =>
    gl.getUniformLocation(program, key),
  );
  const [a, b, c, d, r] = ["before", "start", "end", "after", "seed"].map((name) => {
    const n = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(n);
    return n;
  });
  const count = bytes.byteLength / (FRAMES * 3 * 2);
  if (count !== POINTS) throw new Error("Incomplete motion data");
  function upload(data) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  }
  let s = 97;
  upload(
    Float32Array.from({ length: count * 4 }, () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    }),
  );
  gl.vertexAttribPointer(r, 4, gl.FLOAT, false, 0, 0);
  upload(bytes);
  function sample(attr, f) {
    gl.vertexAttribPointer(attr, 3, gl.SHORT, true, 0, ((f + FRAMES * 2) % FRAMES) * count * 6);
  }
  return function draw(time, angle, dark) {
    const w = canvas.width,
      h = canvas.height;
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const scale = Math.min(h / 1.88, w / 2.95);
    gl.uniform4f(view, (2 * scale) / w, (2 * scale) / h, 0.366, angle);
    gl.uniform1f(night, dark ? 1 : 0);
    for (let i = 9; i >= 0; i--) {
      const lag = i * 0.13;
      const tick = time * FRAMES - lag * 4.7;
      const k = Math.floor(tick);
      sample(a, k - 1);
      sample(b, k);
      sample(c, k + 1);
      sample(d, k + 2);
      gl.uniform4f(
        layer,
        tick - k,
        lag,
        scale * 0.0115,
        i === 0 ? 0.99 : 0.64 * Math.exp(-lag * 1.85),
      );
      gl.drawArrays(gl.POINTS, 0, Math.floor(count * (i === 0 ? 1 : 0.41 - lag * 0.16)));
    }
  };
}

function initStride() {
  const host = document.querySelector(".motion");
  const canvas = host.querySelector("canvas");
  const control = host.querySelector(".motion-control");
  const toggle = control.querySelector("button");
  const slider = control.querySelector("input");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const abort = new AbortController();
  const { signal } = abort;
  const saveData = navigator.connection?.saveData;
  let playing = !reduced.matches && !saveData,
    visible = false;
  let phase = 0.855,
    yaw = -0.25,
    goal = yaw,
    raf,
    previous,
    dark;
  const fallback = () => {
    cancelAnimationFrame(raf);
    abort.abort();
    observer.disconnect();
    sizing.disconnect();
    host.classList.remove("ready");
    control.hidden = true;
  };
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  const sizing = new ResizeObserver(resize);
  let render, loading = false;
  async function start() {
    loading = true;
    try {
      render = makeRenderer(canvas, await motionData());
      resize();
      sizing.observe(canvas);
      host.classList.add("ready");
      slider.parentElement.hidden = false;
      control.hidden = false;
      schedule();
    } catch {
      fallback();
    }
  }
  function resize() {
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w;
    canvas.height = h;
    if (host.classList.contains("ready")) refresh();
  }
  function refresh() {
    if (!render) return;
    dark = document.documentElement.dataset.theme === "dark";
    render(phase, yaw, dark);
    slider.value = Math.round(phase * 1000);
    slider.setAttribute("aria-valuetext", Math.round(phase * 100) + "%");
    slider.style.setProperty("--t", phase * 100 + "%");
  }
  function frame(t) {
    const dt = previous ? Math.min(70, t - previous) : 0;
    previous = t;
    if (playing) phase = (phase + dt / 4100) % 1;
    yaw += (goal - yaw) * (1 - Math.exp(-dt / 110));
    refresh();
    if (playing || Math.abs(goal - yaw) > 0.001) raf = requestAnimationFrame(frame);
  }
  function schedule() {
    cancelAnimationFrame(raf);
    previous = 0;
    toggle.setAttribute("aria-label", playing ? "Pause runner" : "Play runner");
    toggle.classList.toggle("paused", !playing);
    if (!visible || document.hidden) return;
    if (!render) {
      if (playing && !loading) start();
      return;
    }
    if (playing || Math.abs(goal - yaw) > 0.001) raf = requestAnimationFrame(frame);
    else refresh();
  }
  slider.addEventListener(
    "input",
    () => {
      phase = slider.valueAsNumber / 1000;
      playing = false;
      schedule();
    },
    { signal },
  );
  toggle.addEventListener(
    "click",
    () => {
      playing = !playing;
      schedule();
    },
    { signal },
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse" || reduced.matches) return;
      goal = (e.offsetX / canvas.clientWidth - 0.5) * 0.86 - 0.25;
      if (!playing) {
        cancelAnimationFrame(raf);
        previous = performance.now();
        raf = requestAnimationFrame(frame);
      }
    },
    { signal },
  );
  canvas.addEventListener(
    "pointerleave",
    () => {
      goal = -0.25;
      schedule();
    },
    { signal },
  );
  canvas.addEventListener("webglcontextlost", fallback, { signal });
  document.addEventListener("visibilitychange", schedule, { signal });
  document.addEventListener("themechange", refresh, { signal });
  reduced.addEventListener(
    "change",
    () => {
      playing = !reduced.matches && !saveData;
      goal = yaw = -0.25;
      schedule();
    },
    { signal },
  );
  observer.observe(host);
  slider.parentElement.hidden = true;
  control.hidden = playing;
  schedule();
}
initStride();
