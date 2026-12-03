(() => {
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const rhoEl = document.getElementById('rho');
  const rhoVal = document.getElementById('rhoVal');
  const autoRotEl = document.getElementById('autoRot');
  const resetBtn = document.getElementById('reset');

  let sigma = 10, beta = 8 / 3, rho = 28;
  let x = 0.1, y = 0, z = 0;
  let pts = [];
  let yaw = 0.6, pitch = 0.35;
  let drag = null;

  function reset() {
    x = 0.1; y = 0; z = 0;
    pts = [];
  }
  rhoEl.oninput = () => { rho = Number(rhoEl.value); rhoVal.textContent = rho.toFixed(1); reset(); };
  resetBtn.onclick = reset;

  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, yaw, pitch };
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    yaw = drag.yaw + (e.clientX - drag.x) * 0.008;
    pitch = Math.max(-1.4, Math.min(1.4, drag.pitch + (e.clientY - drag.y) * 0.008));
  };
  canvas.onpointerup = canvas.onpointercancel = () => { drag = null; };

  function resize() {
    const dpr = Math.max(1, devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  addEventListener('resize', resize);
  resize();

  function step() {
    const dt = 0.006;
    const dx = sigma * (y - x);
    const dy = x * (rho - z) - y;
    const dz = x * y - beta * z;
    x += dx * dt; y += dy * dt; z += dz * dt;
    pts.push([x, y, z - 25]);
    if (pts.length > 2200) pts.shift();
  }

  function project(p, w, h) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x1 = p[0] * cy - p[2] * sy;
    const z1 = p[0] * sy + p[2] * cy;
    const y2 = p[1] * cp - z1 * sp;
    const z2 = p[1] * sp + z1 * cp;
    const fov = 95;
    const scale = (Math.min(w, h) * 0.95) / (fov + z2);
    return [w / 2 + x1 * scale, h / 2 - y2 * scale];
  }

  function frame() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) step();
    if (autoRotEl.checked && !drag) yaw += 0.004;

    if (pts.length > 2) {
      for (let i = 1; i < pts.length; i++) {
        const a = project(pts[i - 1], w, h);
        const b = project(pts[i], w, h);
        const ratio = i / pts.length;
        ctx.strokeStyle = `hsla(${200 + ratio * 120}, 92%, 66%, ${0.12 + ratio * 0.85})`;
        ctx.lineWidth = 1.1 + ratio * 1.1;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
      }
      const head = project(pts[pts.length - 1], w, h);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(head[0], head[1], 3.5, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(frame);
  }
  frame();
})();
