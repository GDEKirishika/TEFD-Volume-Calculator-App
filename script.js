// ── Unit system ──────────────────────────────────────────────────────────────
// All conversions go through metres³ as the base unit.
const UNIT_TO_METRES = { mm: 1e-3, cm: 1e-2, m: 1, in: 0.0254, ft: 0.3048 };

let currentUnit = 'cm';

function setUnit(unit) {
    currentUnit = unit;
    document.querySelectorAll('.unit-pill').forEach(p => {
        p.classList.toggle('active', p.dataset.unit === unit);
    });
    document.querySelectorAll('.unit-label').forEach(el => {
        el.textContent = unit;
    });
    // Re-run calculation silently if we already have a result
    if (document.getElementById('resultPanel').classList.contains('visible')) {
        calculate();
    }
}

// Convert a volume in user-unit³ to m³, then produce a conversion table
function buildConversions(volumeInUnit, unit) {
    const f = UNIT_TO_METRES[unit];
    const m3 = volumeInUnit * Math.pow(f, 3);
    const results = [];

    // Always show m³
    results.push({ label: 'm³',  value: fmt(m3) });

    // cm³ / mL — only omit if unit IS cm
    const cm3 = m3 * 1e6;
    if (unit !== 'cm') results.push({ label: 'cm³', value: fmt(cm3) });

    // Litres
    results.push({ label: 'L', value: fmt(m3 * 1e3) });

    // in³ — skip if already in inches
    const in3 = m3 / Math.pow(0.0254, 3);
    if (unit !== 'in') results.push({ label: 'in³', value: fmt(in3) });

    // ft³ — skip if already in feet
    const ft3 = m3 / Math.pow(0.3048, 3);
    if (unit !== 'ft') results.push({ label: 'ft³', value: fmt(ft3) });

    return results;
}

function fmt(n) {
    if (Math.abs(n) >= 1e9)  return n.toExponential(3);
    if (Math.abs(n) >= 1e6)  return n.toLocaleString('en-US', { maximumFractionDigits: 0 });
    if (Math.abs(n) >= 100)  return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
    if (Math.abs(n) >= 1)    return n.toFixed(4);
    if (Math.abs(n) >= 0.01) return n.toFixed(6);
    return n.toExponential(4);
}

// ── Three.js globals ──────────────────────────────────────────────────────────
let scene, camera, renderer, shapeGroup;
let controls;
let autoRotate = true;

function setupScene() {
    const canvas = document.getElementById('canvas3d');
    const container = canvas.parentElement;
    const w = container.clientWidth;
    const h = container.clientHeight;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000008);

    camera = new THREE.PerspectiveCamera(55, w / h, 0.1, 2000);
    camera.position.set(18, 14, 18);
    camera.lookAt(0, 0, 0);

    renderer = new THREE.WebGLRenderer({ antialias: true, canvas });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    addLights();
    addGrid();
    setupOrbitControls();

    window.addEventListener('resize', handleResize);
    animate();
}

function addLights() {
    scene.add(new THREE.AmbientLight(0xffffff, 0.25));

    const sun = new THREE.DirectionalLight(0xffffff, 1.0);
    sun.position.set(25, 35, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    const bluePoint = new THREE.PointLight(0x3b82f6, 2.0, 80);
    bluePoint.position.set(-18, 12, -8);
    scene.add(bluePoint);

    const violetPoint = new THREE.PointLight(0x8b5cf6, 1.5, 70);
    violetPoint.position.set(14, -6, 18);
    scene.add(violetPoint);

    const cyanFill = new THREE.PointLight(0x06b6d4, 0.8, 60);
    cyanFill.position.set(0, 20, 0);
    scene.add(cyanFill);
}

function addGrid() {
    const grid = new THREE.GridHelper(60, 24, 0x1e2040, 0x0e1020);
    grid.position.y = 0;
    scene.add(grid);
}

function setupOrbitControls() {
    const sph = { theta: Math.PI / 4, phi: Math.PI / 3.2, radius: 30 };

    function updateCam() {
        const x = sph.radius * Math.sin(sph.phi) * Math.cos(sph.theta);
        const y = sph.radius * Math.cos(sph.phi);
        const z = sph.radius * Math.sin(sph.phi) * Math.sin(sph.theta);
        camera.position.set(x, y, z);
        if (shapeGroup) {
            const c = new THREE.Box3().setFromObject(shapeGroup).getCenter(new THREE.Vector3());
            camera.lookAt(c);
        } else {
            camera.lookAt(0, 0, 0);
        }
    }

    let dragging = false, last = { x: 0, y: 0 };

    const el = renderer.domElement;

    el.addEventListener('mousedown', e => {
        dragging = true; autoRotate = false;
        last = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('mousemove', e => {
        if (!dragging) return;
        sph.theta -= (e.clientX - last.x) * 0.007;
        sph.phi = Math.max(0.05, Math.min(Math.PI - 0.05, sph.phi + (e.clientY - last.y) * 0.007));
        last = { x: e.clientX, y: e.clientY };
        updateCam();
    });
    window.addEventListener('mouseup', () => { dragging = false; });

    el.addEventListener('wheel', e => {
        e.preventDefault();
        sph.radius = Math.max(4, Math.min(200, sph.radius * (1 + e.deltaY * 0.0008)));
        updateCam();
    }, { passive: false });

    el.addEventListener('touchstart', e => {
        dragging = true; autoRotate = false;
        last = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }, { passive: true });
    el.addEventListener('touchmove', e => {
        if (!dragging) return;
        sph.theta -= (e.touches[0].clientX - last.x) * 0.007;
        sph.phi = Math.max(0.05, Math.min(Math.PI - 0.05, sph.phi + (e.touches[0].clientY - last.y) * 0.007));
        last = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        updateCam();
    }, { passive: true });
    el.addEventListener('touchend', () => { dragging = false; });

    controls = { sph, updateCam };
    updateCam();
}

function handleResize() {
    const container = document.getElementById('canvas3d').parentElement;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
}

// ── Parametric geometry ───────────────────────────────────────────────────────

// True elliptical frustum with per-vertex normals and closed caps
function buildFrustumGeometry(h, a1, b1, a2, b2, twistDeg) {
    const twistRad = twistDeg * Math.PI / 180;
    const R = 80, H = 40;
    const pos = [], nor = [], idx = [];

    // Side surface
    for (let j = 0; j <= H; j++) {
        const t = j / H;
        const y = t * h;
        const a = a1 + (a2 - a1) * t;
        const b = b1 + (b2 - b1) * t;
        const da = (a2 - a1) / h, db = (b2 - b1) / h;
        const tw = t * twistRad;

        for (let i = 0; i <= R; i++) {
            const theta = (i / R) * Math.PI * 2;
            const cosT = Math.cos(theta + tw), sinT = Math.sin(theta + tw);
            pos.push(a * cosT, y, b * sinT);

            // Analytic normal via cross product of partial derivatives
            const dPdt = new THREE.Vector3(
                da * cosT - a * (twistRad / h) * sinT,
                1,
                db * sinT + b * (twistRad / h) * cosT
            );
            const dPdTheta = new THREE.Vector3(-a * sinT, 0, b * cosT);
            const n = new THREE.Vector3().crossVectors(dPdt, dPdTheta).normalize();
            nor.push(n.x, n.y, n.z);
        }
    }

    for (let j = 0; j < H; j++) {
        for (let i = 0; i < R; i++) {
            const a = j * (R + 1) + i, b = a + 1;
            const c = (j + 1) * (R + 1) + i, d = c + 1;
            idx.push(a, c, b, b, c, d);
        }
    }

    // Bottom cap (y = 0)
    const bc = pos.length / 3;
    pos.push(0, 0, 0); nor.push(0, -1, 0);
    for (let i = 0; i <= R; i++) {
        const theta = (i / R) * Math.PI * 2;
        pos.push(a1 * Math.cos(theta), 0, b1 * Math.sin(theta));
        nor.push(0, -1, 0);
    }
    for (let i = 0; i < R; i++) idx.push(bc, bc + i + 2, bc + i + 1);

    // Top cap (y = h, with twist applied)
    const tc = pos.length / 3;
    pos.push(0, h, 0); nor.push(0, 1, 0);
    for (let i = 0; i <= R; i++) {
        const theta = (i / R) * Math.PI * 2 + twistRad;
        pos.push(a2 * Math.cos(theta), h, b2 * Math.sin(theta));
        nor.push(0, 1, 0);
    }
    for (let i = 0; i < R; i++) idx.push(tc, tc + i + 1, tc + i + 2);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal',   new THREE.Float32BufferAttribute(nor, 3));
    geo.setIndex(idx);
    return geo;
}

// Proper hemisphere (h_dome = r → full spherical cap)
function buildHemisphereGeometry(r) {
    const R = 80, V = 40;
    const pos = [], nor = [], idx = [];

    for (let j = 0; j <= V; j++) {
        const phi = (j / V) * (Math.PI / 2); // 0 = equator, π/2 = pole (pointing up)
        const sinP = Math.sin(phi), cosP = Math.cos(phi);
        for (let i = 0; i <= R; i++) {
            const theta = (i / R) * Math.PI * 2;
            const x = r * sinP * Math.cos(theta);
            const y = r * cosP;  // at equator (phi=0): y=r; wait — let me flip:
            // We want equator at y=0, pole at y=r (up)
            // phi=0 → pole (y=r), phi=π/2 → equator (y=0)
            // Actually phi going from 0→π/2:
            //   phi=0:   sinP=0, cosP=1 → y=r (top), x=z=0 ✓
            //   phi=π/2: sinP=1, cosP=0 → y=0 (equator ring) ✓
            const z = r * sinP * Math.sin(theta);
            pos.push(x, y, z);
            nor.push(x / r, y / r, z / r);
        }
    }

    for (let j = 0; j < V; j++) {
        for (let i = 0; i < R; i++) {
            const a = j * (R + 1) + i, b = a + 1;
            const c = (j + 1) * (R + 1) + i, d = c + 1;
            idx.push(a, b, d, a, d, c);
        }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal',   new THREE.Float32BufferAttribute(nor, 3));
    geo.setIndex(idx);
    return geo;
}

function drawShape(h, a1, b1, a2, b2, r, twist) {
    if (shapeGroup) {
        shapeGroup.traverse(o => {
            if (o.geometry) o.geometry.dispose();
            if (o.material)  o.material.dispose();
        });
        scene.remove(shapeGroup);
    }
    shapeGroup = new THREE.Group();

    // Frustum mesh
    const fGeo = buildFrustumGeometry(h, a1, b1, a2, b2, twist);
    const fMat = new THREE.MeshStandardMaterial({
        color: 0x3b82f6, metalness: 0.35, roughness: 0.45, side: THREE.FrontSide
    });
    const fMesh = new THREE.Mesh(fGeo, fMat);
    fMesh.castShadow = true; fMesh.receiveShadow = true;
    shapeGroup.add(fMesh);

    // Frustum edge glow
    const fEdge = new THREE.LineSegments(
        new THREE.EdgesGeometry(fGeo, 25),
        new THREE.LineBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.12 })
    );
    shapeGroup.add(fEdge);

    // Dome mesh — equator sits at y = h (top of frustum), pole points up
    const dGeo = buildHemisphereGeometry(r);
    const dMat = new THREE.MeshStandardMaterial({
        color: 0x8b5cf6, metalness: 0.45, roughness: 0.35, side: THREE.FrontSide
    });
    const dMesh = new THREE.Mesh(dGeo, dMat);
    dMesh.castShadow = true;
    // The hemisphere: at phi=π/2 (equator) y=0 in local space → position at frustum top
    dMesh.position.set(0, h, 0);
    shapeGroup.add(dMesh);

    // Dome edge
    const dEdge = new THREE.LineSegments(
        new THREE.EdgesGeometry(dGeo, 25),
        new THREE.LineBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.12 })
    );
    dEdge.position.set(0, h, 0);
    shapeGroup.add(dEdge);

    // Center group vertically on scene origin
    const box = new THREE.Box3().setFromObject(shapeGroup);
    const center = box.getCenter(new THREE.Vector3());
    shapeGroup.position.y = -center.y;
    scene.add(shapeGroup);

    // Fit camera
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    if (controls) {
        controls.sph.radius = Math.max(10, maxDim * 2.8);
        controls.updateCam();
    }
}

// ── Volume calculation ────────────────────────────────────────────────────────
// Elliptical frustum: V = h/3 · (A1 + √(A1·A2) + A2)   where Ai = π·ai·bi
// Spherical cap dome: h_dome = r  →  V = 2πr³/3
// Twist does NOT change volume.
function calcVolume(h, a1, b1, a2, b2, r) {
    const A1 = Math.PI * a1 * b1;
    const A2 = Math.PI * a2 * b2;
    const vFrustum = (h / 3) * (A1 + Math.sqrt(A1 * A2) + A2);
    const vDome = (2 * Math.PI * r * r * r) / 3; // 2πr³/3
    return { vFrustum, vDome, total: vFrustum + vDome };
}

// ── Main calculate ────────────────────────────────────────────────────────────
function calculate() {
    const get = id => parseFloat(document.getElementById(id).value);
    const h = get('h'), a1 = get('a1'), b1 = get('b1');
    const a2 = get('a2'), b2 = get('b2'), r = get('r');
    const twist = parseFloat(document.getElementById('twist').value) || 0;

    const panel = document.getElementById('resultPanel');
    const inner = document.getElementById('resultInner');

    if ([h, a1, b1, a2, b2, r].some(isNaN)) {
        panel.classList.add('visible');
        inner.innerHTML = `<div class="err-msg">⚠ Please enter valid numbers for all fields.</div>`;
        return;
    }
    if (h <= 0 || a1 <= 0 || b1 <= 0 || a2 <= 0 || b2 <= 0 || r <= 0) {
        panel.classList.add('visible');
        inner.innerHTML = `<div class="err-msg">⚠ All measurements must be positive values.</div>`;
        return;
    }

    const { vFrustum, vDome, total } = calcVolume(h, a1, b1, a2, b2, r);
    const u = currentUnit;
    const u3 = `${u}³`;
    const fPct = Math.round((vFrustum / total) * 100);
    const dPct = 100 - fPct;

    const conversions = buildConversions(total, u);

    const convRows = conversions.map(c => `
        <div class="conv-row">
            <span class="conv-unit">${c.label}</span>
            <span class="conv-val">${c.value}</span>
        </div>`).join('');

    inner.innerHTML = `
        <div class="result-hero anim">
            <div class="result-label-text">Total Volume</div>
            <div class="result-value">${fmt(total)}</div>
            <div class="result-unit-label">${u3}</div>
        </div>

        <div class="breakdown anim">
            <div class="breakdown-row">
                <div class="breakdown-color bc-blue"></div>
                <div class="breakdown-info">
                    <div class="breakdown-name">Elliptical Frustum</div>
                    <div class="breakdown-bar-track">
                        <div class="breakdown-bar-fill fill-blue" style="width:${fPct}%"></div>
                    </div>
                </div>
                <div class="breakdown-val">${fmt(vFrustum)} <span style="color:var(--text-3);font-size:10px">${u3}</span></div>
            </div>
            <div class="breakdown-row">
                <div class="breakdown-color bc-violet"></div>
                <div class="breakdown-info">
                    <div class="breakdown-name">Spherical Cap Dome</div>
                    <div class="breakdown-bar-track">
                        <div class="breakdown-bar-fill fill-violet" style="width:${dPct}%"></div>
                    </div>
                </div>
                <div class="breakdown-val">${fmt(vDome)} <span style="color:var(--text-3);font-size:10px">${u3}</span></div>
            </div>
        </div>

        <div class="section-label" style="margin-bottom:8px;margin-top:4px;">Unit conversions</div>
        <div class="conv-table anim">${convRows}</div>
    `;

    panel.classList.add('visible');

    drawShape(h, a1, b1, a2, b2, r, twist);
}

// ── Animation loop ────────────────────────────────────────────────────────────
let autoAngle = Math.PI / 4;
function animate() {
    requestAnimationFrame(animate);
    if (autoRotate && controls) {
        autoAngle += 0.004;
        controls.sph.theta = autoAngle;
        controls.updateCam();
    }
    renderer.render(scene, camera);
}

// ── Boot ──────────────────────────────────────────────────────────────────────
window.addEventListener('load', () => {
    // Unit pill clicks
    document.querySelectorAll('.unit-pill').forEach(pill => {
        pill.addEventListener('click', () => setUnit(pill.dataset.unit));
    });

    setupScene();
    setTimeout(calculate, 120);
});
