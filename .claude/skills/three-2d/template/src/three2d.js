// three2d.js: Deterministic 2D orthographic Three.js renderer matching ReelMimic's renderAt/renderSheet contract.
(function () {
  const W = 1920, H = 1080;
  let renderer = null, scene = null, camera = null;
  const texCache = new Map();

  function ensure() {
    if (renderer) return;
    const THREE = window.THREE;
    const canvas = document.getElementById('gl') || document.getElementById('out');
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, alpha: false });
    renderer.setSize(W, H, false);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    camera = new THREE.OrthographicCamera(0, W, H, 0, -100, 100);
    camera.position.set(0, 0, 50);
    scene = new THREE.Scene();
  }

  function clear() {
    ensure();
    while (scene.children.length) {
      const ch = scene.children[0];
      scene.remove(ch);
      if (ch.geometry) ch.geometry.dispose();
      if (ch.material) {
        if (ch.material.map && !ch.material.map.__cached) ch.material.map.dispose();
        ch.material.dispose();
      }
    }
  }

  // Stage coordinates: (0,0) top-left, (1920,1080) bottom-right. Orthographic Three.js uses Y-up, so y -> H - y.
  function applyCamera(cam = {}) {
    ensure();
    const cx = cam.x ?? W / 2, cy = cam.y ?? H / 2, zoom = cam.zoom || 1, rot = cam.rot || 0;
    const hw = W / (2 * zoom), hh = H / (2 * zoom);
    camera.left = -hw; camera.right = hw;
    camera.top = hh; camera.bottom = -hh;
    camera.position.set(cx, H - cy, 50);
    camera.rotation.set(0, 0, -rot);
    camera.updateProjectionMatrix();
  }

  function bgGradient(topHex, bottomHex) {
    ensure();
    const THREE = window.THREE;
    const key = `grad:${topHex}:${bottomHex}`;
    let tex = texCache.get(key);
    if (!tex) {
      const c = document.createElement('canvas'); c.width = 4; c.height = 256;
      const g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, topHex); gr.addColorStop(1, bottomHex);
      g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
      tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.__cached = true;
      texCache.set(key, tex);
    }
    const geo = new THREE.PlaneGeometry(W * 4, H * 4);
    const mat = new THREE.MeshBasicMaterial({ map: tex, depthWrite: false });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(W / 2, H / 2, -50);
    scene.add(m);
  }

  function roundRectPath(g, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + rr, y);
    g.arcTo(x + w, y, x + w, y + h, rr);
    g.arcTo(x + w, y + h, x, y + h, rr);
    g.arcTo(x, y + h, x, y, rr);
    g.arcTo(x, y, x + w, y, rr);
    g.closePath();
  }

  function rect(x, y, w, h, opts = {}) {
    ensure();
    const THREE = window.THREE;
    const r = opts.radius || 0, sw = opts.strokeWidth || 0;
    const color = opts.color || '#ffffff', stroke = opts.stroke || '';
    const key = `rect:${Math.round(w)}:${Math.round(h)}:${r}:${color}:${stroke}:${sw}`;
    let tex = texCache.get(key);
    if (!tex) {
      const pad = sw * 2 + 4, cw = Math.max(4, Math.ceil(w + pad)), ch = Math.max(4, Math.ceil(h + pad));
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const g = c.getContext('2d');
      roundRectPath(g, pad / 2, pad / 2, w, h, r);
      g.fillStyle = color; g.fill();
      if (stroke && sw > 0) { g.strokeStyle = stroke; g.lineWidth = sw; g.stroke(); }
      tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.__cached = true;
      texCache.set(key, tex);
    }
    const geo = new THREE.PlaneGeometry(tex.image.width, tex.image.height);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: opts.opacity ?? 1, depthWrite: false });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, H - y, opts.z ?? 0);
    if (opts.rot) m.rotation.z = -opts.rot;
    scene.add(m);
    return m;
  }

  function circle(x, y, r, opts = {}) {
    ensure();
    const THREE = window.THREE;
    const sw = opts.strokeWidth || 0, color = opts.color || '#ffffff', stroke = opts.stroke || '';
    const key = `circ:${Math.round(r)}:${color}:${stroke}:${sw}`;
    let tex = texCache.get(key);
    if (!tex) {
      const sz = Math.max(4, Math.ceil((r + sw + 2) * 2));
      const c = document.createElement('canvas'); c.width = sz; c.height = sz;
      const g = c.getContext('2d');
      g.beginPath(); g.arc(sz / 2, sz / 2, r, 0, Math.PI * 2);
      if (color !== 'none') { g.fillStyle = color; g.fill(); }
      if (stroke && sw > 0) { g.strokeStyle = stroke; g.lineWidth = sw; g.stroke(); }
      tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.__cached = true;
      texCache.set(key, tex);
    }
    const geo = new THREE.PlaneGeometry(tex.image.width, tex.image.height);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: opts.opacity ?? 1, depthWrite: false });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, H - y, opts.z ?? 0);
    scene.add(m);
    return m;
  }

  function polygon(points, opts = {}) {
    ensure();
    const THREE = window.THREE;
    const shape = new THREE.Shape();
    points.forEach(([px, py], i) => { if (i === 0) shape.moveTo(px, -py); else shape.lineTo(px, -py); });
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    const mat = new THREE.MeshBasicMaterial({ color: opts.color || '#ffffff', transparent: true, opacity: opts.opacity ?? 1, depthWrite: false });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(opts.x ?? 0, H - (opts.y ?? 0), opts.z ?? 0);
    if (opts.scale != null) m.scale.setScalar(opts.scale);
    if (opts.rot) m.rotation.z = -opts.rot;
    scene.add(m);
    return m;
  }

  function text(str, x, y, opts = {}) {
    ensure();
    const THREE = window.THREE;
    const size = opts.size || 64, font = opts.font || `700 ${size}px system-ui, sans-serif`;
    const color = opts.color || '#ffffff', bg = opts.bg || '', pad = opts.pad ?? 20, r = opts.radius ?? 14;
    const key = `txt:${str}:${font}:${color}:${bg}:${pad}:${r}`;
    let tex = texCache.get(key);
    if (!tex) {
      const m = document.createElement('canvas').getContext('2d');
      m.font = font;
      const w = Math.ceil(m.measureText(str).width + pad * 2 + 8), h = Math.ceil(size * 1.35 + pad * 2);
      const c = document.createElement('canvas'); c.width = Math.max(8, w); c.height = Math.max(8, h);
      const g = c.getContext('2d');
      if (bg) { roundRectPath(g, 2, 2, c.width - 4, c.height - 4, r); g.fillStyle = bg; g.fill(); }
      g.font = font; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(str, c.width / 2, c.height / 2);
      tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.__cached = true;
      texCache.set(key, tex);
    }
    const geo = new THREE.PlaneGeometry(tex.image.width, tex.image.height);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: opts.opacity ?? 1, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, H - y, opts.z ?? 5);
    if (opts.rot) mesh.rotation.z = -opts.rot;
    scene.add(mesh);
    return mesh;
  }

  function particles(seed, count, t, opts = {}) {
    const r = window.rnd ? window.rnd(seed) : () => Math.random();
    const color = opts.color || '#ffffff', minR = opts.minR ?? 4, maxR = opts.maxR ?? 14, speed = opts.speed ?? 40;
    for (let i = 0; i < count; i++) {
      const bx = r() * W, by = r() * H, rad = minR + r() * (maxR - minR), ph = r() * Math.PI * 2;
      const px = ((bx + t * speed * (0.4 + r() * 0.8)) % (W + 80)) - 40;
      const py = by + Math.sin(t * 2 + ph) * 24;
      circle(px, py, rad, { color, opacity: opts.opacity ?? (0.25 + r() * 0.45), z: opts.z ?? -5 });
    }
  }

  function renderFrame(t) {
    ensure();
    clear();
    const list = typeof SHOTS !== 'undefined' ? SHOTS : [];
    const s = list.find((x) => t >= x.start && t < x.end) || list[list.length - 1];
    if (s) {
      const cam = typeof window.Score !== 'undefined' && window.Score.cam ? window.Score.cam(s.id, t) : { x: W / 2, y: H / 2, zoom: 1, rot: 0 };
      applyCamera(cam);
      s.draw(t, t - s.start, s.end - s.start, cam);
    } else {
      applyCamera({});
    }
    renderer.render(scene, camera);
  }

  window.T2D = { clear, applyCamera, bgGradient, rect, circle, polygon, text, particles };
  window.gpuInfo = () => { ensure(); const gl = renderer.getContext(); return gl.getParameter(gl.RENDERER) || 'webgl'; };
  window.renderAt = (t, type = 'image/jpeg', q = 0.92) => {
    renderFrame(t);
    return (document.getElementById('gl') || document.getElementById('out')).toDataURL(type, q);
  };
  window.renderSheet = (ts, cols = 3, w = 640, crop = null) => {
    const h = Math.round(w * (crop ? crop[3] / crop[2] : H / W));
    const rows = Math.ceil(ts.length / cols);
    const c = document.createElement('canvas'); c.width = cols * w; c.height = rows * h;
    const g = c.getContext('2d'), src = document.getElementById('gl') || document.getElementById('out'), ms = [];
    ts.forEach((t, i) => {
      const t0 = performance.now();
      renderFrame(t);
      ms.push(Math.round(performance.now() - t0));
      const x = (i % cols) * w, y = Math.floor(i / cols) * h;
      if (crop) g.drawImage(src, crop[0], crop[1], crop[2], crop[3], x, y, w, h);
      else g.drawImage(src, 0, 0, W, H, x, y, w, h);
    });
    return { url: c.toDataURL('image/jpeg', 0.9), ms };
  };

  window.addEventListener('load', () => {
    const scrub = document.getElementById('scrub'), tt = document.getElementById('tt');
    if (scrub && typeof PROJECT !== 'undefined') {
      scrub.max = String(PROJECT.duration || 6);
      scrub.addEventListener('input', () => { renderFrame(+scrub.value); if (tt) tt.textContent = `${(+scrub.value).toFixed(2)} s`; });
    }
    renderFrame(0);
    if (tt) tt.textContent = '0.00 s';
    window.ready = true;
  });
})();
