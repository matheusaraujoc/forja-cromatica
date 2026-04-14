/* ==========================================
   FORJA CROMÁTICA — Conversor 3D de Cores
   Motor de Cores + Cena 3D (Three.js r128)
   ========================================== */

// =====================
// COLOR STATE
// =====================
let RGB = { r: 180, g: 120, b: 220 };
let colorHistory = [];

// =====================
// CONVERSION FUNCTIONS
// =====================

function rgbToCmyk(r, g, b) {
    const r1 = r / 255, g1 = g / 255, b1 = b / 255;
    const k = 1 - Math.max(r1, g1, b1);
    if (k === 1) return { c: 0, m: 0, y: 0, k: 100 };
    return {
        c: Math.round((1 - r1 - k) / (1 - k) * 100),
        m: Math.round((1 - g1 - k) / (1 - k) * 100),
        y: Math.round((1 - b1 - k) / (1 - k) * 100),
        k: Math.round(k * 100)
    };
}

function cmykToRgb(c, m, y, k) {
    c /= 100; m /= 100; y /= 100; k /= 100;
    return {
        r: Math.round(255 * (1 - c) * (1 - k)),
        g: Math.round(255 * (1 - m) * (1 - k)),
        b: Math.round(255 * (1 - y) * (1 - k))
    };
}

function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let h, s, l = (mx + mn) / 2;
    if (mx === mn) {
        h = s = 0;
    } else {
        const d = mx - mn;
        s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
        if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        else if (mx === g) h = ((b - r) / d + 2) / 6;
        else h = ((r - g) / d + 4) / 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToRgb(h, s, l) {
    h /= 360; s /= 100; l /= 100;
    if (s === 0) {
        const v = Math.round(l * 255);
        return { r: v, g: v, b: v };
    }
    const hue2rgb = (p, q, t) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return {
        r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
        g: Math.round(hue2rgb(p, q, h) * 255),
        b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255)
    };
}

function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h, s = mx === 0 ? 0 : d / mx, v = mx;
    if (mx === mn) {
        h = 0;
    } else {
        if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        else if (mx === g) h = ((b - r) / d + 2) / 6;
        else h = ((r - g) / d + 4) / 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), v: Math.round(v * 100) };
}

function hsvToRgb(h, s, v) {
    h /= 360; s /= 100; v /= 100;
    const i = Math.floor(h * 6), f = h * 6 - i;
    const p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
    let r, g, b;
    switch (i % 6) {
        case 0: r = v; g = t; b = p; break;
        case 1: r = q; g = v; b = p; break;
        case 2: r = p; g = v; b = t; break;
        case 3: r = p; g = q; b = v; break;
        case 4: r = t; g = p; b = v; break;
        case 5: r = v; g = p; b = q; break;
    }
    return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) };
}

function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function hexToRgb(hex) {
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    if (hex.length !== 6) return null;
    const n = parseInt(hex, 16);
    if (isNaN(n)) return null;
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

// =====================
// UI HELPERS
// =====================

function setSlider(sys, ch, val, suffix) {
    suffix = suffix || '';
    const sl = document.querySelector('input[type="range"][data-s="' + sys + '"][data-c="' + ch + '"]');
    const tv = document.querySelector('input[type="text"][data-s="' + sys + '"][data-c="' + ch + '"]');
    if (sl) sl.value = val;
    if (tv) tv.value = val + suffix;
}

function getSliderVal(sys, ch) {
    var sl = document.querySelector('input[type="range"][data-s="' + sys + '"][data-c="' + ch + '"]');
    return sl ? parseInt(sl.value) : 0;
}

function setTrackBg(id, gradient) {
    var el = document.getElementById(id);
    if (el) el.style.background = gradient;
}

// =====================
// UPDATE ALL SYSTEMS
// =====================

function updateAll(source) {
    var r = RGB.r, g = RGB.g, b = RGB.b;
    var cmyk = rgbToCmyk(r, g, b);
    var hsl = rgbToHsl(r, g, b);
    var hsv = rgbToHsv(r, g, b);
    var hex = rgbToHex(r, g, b);

    if (source !== 'rgb') {
        setSlider('rgb', 'r', r);
        setSlider('rgb', 'g', g);
        setSlider('rgb', 'b', b);
    }
    if (source !== 'cmyk') {
        setSlider('cmyk', 'c', cmyk.c, '%');
        setSlider('cmyk', 'm', cmyk.m, '%');
        setSlider('cmyk', 'y', cmyk.y, '%');
        setSlider('cmyk', 'k', cmyk.k, '%');
    }
    if (source !== 'hsl') {
        setSlider('hsl', 'h', hsl.h, '°');
        setSlider('hsl', 's', hsl.s, '%');
        setSlider('hsl', 'l', hsl.l, '%');
    }
    if (source !== 'hsv') {
        setSlider('hsv', 'h', hsv.h, '°');
        setSlider('hsv', 's', hsv.s, '%');
        setSlider('hsv', 'v', hsv.v, '%');
    }

    document.getElementById('hexCode').textContent = hex;
    document.getElementById('hexIn').value = hex;

    updateTracks();
    updateHarmonies(hsl);
    update3DColor(r, g, b);
}

// =====================
// SLIDER TRACK GRADIENTS
// =====================

function updateTracks() {
    var r = RGB.r, g = RGB.g, b = RGB.b;
    var hsl = rgbToHsl(r, g, b);
    var hsv = rgbToHsv(r, g, b);
    var hueG = 'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)';

    // RGB
    setTrackBg('tr-r', 'linear-gradient(to right, rgb(0,' + g + ',' + b + '), rgb(255,' + g + ',' + b + '))');
    setTrackBg('tr-g', 'linear-gradient(to right, rgb(' + r + ',0,' + b + '), rgb(' + r + ',255,' + b + '))');
    setTrackBg('tr-b', 'linear-gradient(to right, rgb(' + r + ',' + g + ',0), rgb(' + r + ',' + g + ',255))');

    // HSL
    setTrackBg('tr-hsl-h', hueG);
    setTrackBg('tr-hsl-s', 'linear-gradient(to right, hsl(' + hsl.h + ',0%,' + hsl.l + '%), hsl(' + hsl.h + ',100%,50%))');
    setTrackBg('tr-hsl-l', 'linear-gradient(to right, #000, hsl(' + hsl.h + ',' + hsl.s + '%,50%), #fff)');

    // HSV
    setTrackBg('tr-hsv-h', hueG);
    setTrackBg('tr-hsv-s', 'linear-gradient(to right, hsl(' + hsv.h + ',0%,' + (hsv.v / 2) + '%), hsl(' + hsv.h + ',100%,50%))');
    setTrackBg('tr-hsv-v', 'linear-gradient(to right, #000, hsl(' + hsv.h + ',100%,50%))');

    // CMYK
    setTrackBg('tr-c', 'linear-gradient(to right, rgb(' + r + ',' + g + ',' + b + '), rgb(0,' + g + ',' + b + '))');
    setTrackBg('tr-m', 'linear-gradient(to right, rgb(' + r + ',' + g + ',' + b + '), rgb(' + r + ',0,' + b + '))');
    setTrackBg('tr-y', 'linear-gradient(to right, rgb(' + r + ',' + g + ',' + b + '), rgb(' + r + ',' + g + ',0))');
    setTrackBg('tr-k', 'linear-gradient(to right, rgb(' + r + ',' + g + ',' + b + '), #000)');
}

// =====================
// COLOR HARMONIES
// =====================

function updateHarmonies(hsl) {
    var h = hsl.h, s = hsl.s, l = hsl.l;
    var hx = function (hh) {
        var rgb = hslToRgb(((hh % 360) + 360) % 360, s, l);
        return rgbToHex(rgb.r, rgb.g, rgb.b);
    };
    var cur = rgbToHex(RGB.r, RGB.g, RGB.b);

    renderHarmony('hComp', [cur, hx(h + 180)]);
    renderHarmony('hAnal', [hx(h - 30), cur, hx(h + 30)]);
    renderHarmony('hTri', [cur, hx(h + 120), hx(h + 240)]);
}

function renderHarmony(containerId, colors) {
    var el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = colors.map(function (c) {
        return '<div class="harm-sw" style="background:' + c + '" onclick="applyHex(\'' + c + '\')">' +
            '<div class="tip">' + c + '</div></div>';
    }).join('');
}

// =====================
// EVENT HANDLERS
// =====================

function initEvents() {
    // Range sliders
    var sliders = document.querySelectorAll('input[type="range"]');
    sliders.forEach(function (sl) {
        sl.addEventListener('input', function () {
            var sys = this.getAttribute('data-s');
            var ch = this.getAttribute('data-c');
            var val = parseInt(this.value);
            handleInput(sys, ch, val);
        });
        sl.addEventListener('mousedown', addToHistory);
        sl.addEventListener('touchstart', addToHistory);
    });

    // Text inputs
    var textInputs = document.querySelectorAll('input[type="text"].ch-val');
    textInputs.forEach(function (inp) {
        inp.addEventListener('change', function () {
            var val = parseInt(this.value);
            if (!isNaN(val)) {
                handleInput(this.getAttribute('data-s'), this.getAttribute('data-c'), val);
            }
        });
        inp.addEventListener('focus', function () {
            this.select();
        });
    });

    // Hex input
    document.getElementById('hexIn').addEventListener('input', function () {
        var v = this.value.trim();
        if (!v.startsWith('#')) v = '#' + v;
        var rgb = hexToRgb(v);
        if (rgb) {
            RGB = rgb;
            updateAll('hex');
        }
    });
}

function handleInput(sys, ch, val) {
    if (sys === 'rgb') {
        RGB[ch] = Math.max(0, Math.min(255, val));
    } else if (sys === 'cmyk') {
        RGB = cmykToRgb(getSliderVal('cmyk', 'c'), getSliderVal('cmyk', 'm'), getSliderVal('cmyk', 'y'), getSliderVal('cmyk', 'k'));
    } else if (sys === 'hsl') {
        RGB = hslToRgb(getSliderVal('hsl', 'h'), getSliderVal('hsl', 's'), getSliderVal('hsl', 'l'));
    } else if (sys === 'hsv') {
        RGB = hsvToRgb(getSliderVal('hsv', 'h'), getSliderVal('hsv', 's'), getSliderVal('hsv', 'v'));
    }
    updateAll(sys);
    highlightSystem(sys);
}

function highlightSystem(sys) {
    document.querySelectorAll('.sys-block').forEach(function (el) {
        el.classList.remove('active');
    });
    var block = document.getElementById('sys-' + sys);
    if (block) block.classList.add('active');
}

// =====================
// HEX ACTIONS
// =====================

function applyHex(hex) {
    var rgb = hexToRgb(hex);
    if (rgb) {
        addToHistory();
        RGB = rgb;
        updateAll('hex');
    }
}

function copyHex() {
    var hex = document.getElementById('hexCode').textContent;
    navigator.clipboard.writeText(hex).then(function () {
        var hint = document.querySelector('.hex-card .hint');
        if (hint) {
            hint.textContent = 'copiado ✓';
            setTimeout(function () { hint.textContent = 'clique para copiar'; }, 1200);
        }
    });
}

// =====================
// COLOR HISTORY
// =====================

function addToHistory() {
    var hex = rgbToHex(RGB.r, RGB.g, RGB.b);
    if (colorHistory[0] === hex) return;
    colorHistory.unshift(hex);
    if (colorHistory.length > 18) colorHistory.pop();
    renderHistory();
}

function renderHistory() {
    var grid = document.getElementById('histGrid');
    if (!grid) return;
    grid.innerHTML = colorHistory.map(function (c) {
        return '<div class="hist-chip" style="background:' + c + '" title="' + c + '" onclick="applyHex(\'' + c + '\')"></div>';
    }).join('');
}


// ====================================================
// THREE.JS 3D SCENE
// ====================================================

var scene, camera, renderer, crystal, wireframe, particles, pointLight, pointLight2;
var targetColor = new THREE.Color(0xB478DC);
var currentShape = 'icosa';
var clock = new THREE.Clock();
var mouseX = 0, mouseY = 0;

function init3D() {
    var canvas = document.getElementById('scene');
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x060609, 0.08);

    camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0, 5.5);

    // Lights
    scene.add(new THREE.AmbientLight(0x222233, 0.4));

    pointLight = new THREE.PointLight(0xB478DC, 2.5, 15);
    pointLight.position.set(2, 3, 4);
    scene.add(pointLight);

    pointLight2 = new THREE.PointLight(0xB478DC, 1.5, 12);
    pointLight2.position.set(-3, -2, 3);
    scene.add(pointLight2);

    var rim = new THREE.PointLight(0xffffff, 0.6, 10);
    rim.position.set(0, 4, -3);
    scene.add(rim);

    // Crystal + Particles + Stars
    createCrystal('icosa');
    createParticles();
    createStars();

    // Events
    window.addEventListener('resize', onResize);
    document.addEventListener('mousemove', function (e) {
        mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
        mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    });

    // Start render loop
    animate();
}

function stellate(baseGeom, spikeLen) {
    var pos = baseGeom.attributes.position;
    var idx = baseGeom.index;
    var triCount = (idx ? idx.count : pos.count) / 3;
    var verts = [];

    var getVert = function (i) {
        var vi = idx ? idx.getX(i) : i;
        return new THREE.Vector3().fromBufferAttribute(pos, vi);
    };

    for (var t = 0; t < triCount; t++) {
        var a = getVert(t * 3);
        var b = getVert(t * 3 + 1);
        var c = getVert(t * 3 + 2);
        var center = a.clone().add(b).add(c).divideScalar(3);
        var normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
        var apex = center.clone().add(normal.multiplyScalar(spikeLen));

        verts.push(a.x, a.y, a.z, b.x, b.y, b.z, apex.x, apex.y, apex.z);
        verts.push(b.x, b.y, b.z, c.x, c.y, c.z, apex.x, apex.y, apex.z);
        verts.push(c.x, c.y, c.z, a.x, a.y, a.z, apex.x, apex.y, apex.z);
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.computeVertexNormals();
    return geo;
}

function organicCrystal(radius, detail) {
    var geo = new THREE.IcosahedronGeometry(radius, detail);
    var pos = geo.attributes.position;
    var v = new THREE.Vector3();
    for (var i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        var n1 = Math.sin(v.x * 3.1) * Math.cos(v.y * 2.7) * Math.sin(v.z * 3.4);
        var n2 = Math.sin(v.x * 1.5 + 1.3) * Math.cos(v.z * 1.8 + 2.1);
        var scale = 1 + n1 * 0.14 + n2 * 0.09;
        v.multiplyScalar(scale);
        pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
}

function createGeometry(type) {
    switch (type) {
        case 'icosa': return new THREE.IcosahedronGeometry(1.3, 0);
        case 'octa': return new THREE.OctahedronGeometry(1.4, 0);
        case 'dodeca': return new THREE.DodecahedronGeometry(1.2, 0);
        case 'estrela': return stellate(new THREE.IcosahedronGeometry(1.0, 0), 0.75);
        case 'espinho': return stellate(new THREE.IcosahedronGeometry(0.8, 1), 0.85);
        case 'organico': return organicCrystal(1.25, 4);
        default: return new THREE.IcosahedronGeometry(1.3, 0);
    }
}

function createCrystal(type) {
    // 1. Limpeza de memória (Evita o Memory Leak)
    if (crystal) {
        crystal.geometry.dispose();
        crystal.material.dispose();
        scene.remove(crystal);
    }
    if (wireframe) {
        wireframe.geometry.dispose();
        wireframe.material.dispose();
        scene.remove(wireframe);
    }

    // 2. Criação da nova geometria
    var geo = createGeometry(type);

    var mat = new THREE.MeshPhysicalMaterial({
        color: targetColor,
        metalness: 0.1,
        roughness: 0.08,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        envMapIntensity: 1.0
    });

    crystal = new THREE.Mesh(geo, mat);
    scene.add(crystal);

    var wireMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        wireframe: true,
        transparent: true,
        opacity: 0.08
    });
    wireframe = new THREE.Mesh(geo.clone(), wireMat);
    wireframe.scale.setScalar(1.01);
    scene.add(wireframe);
}

function createParticles() {
    var count = 120;
    var geo = new THREE.BufferGeometry();
    var positions = new Float32Array(count * 3);

    for (var i = 0; i < count; i++) {
        var theta = Math.random() * Math.PI * 2;
        var phi = Math.acos(2 * Math.random() - 1);
        var rad = 2.2 + Math.random() * 2.5;
        positions[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = rad * Math.sin(phi) * Math.sin(theta);
        positions[i * 3 + 2] = rad * Math.cos(phi);
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    var mat = new THREE.PointsMaterial({
        color: 0xB478DC,
        size: 0.04,
        transparent: true,
        opacity: 0.6,
        sizeAttenuation: true
    });

    particles = new THREE.Points(geo, mat);
    scene.add(particles);
}

function createStars() {
    var count = 300;
    var geo = new THREE.BufferGeometry();
    var pos = new Float32Array(count * 3);
    for (var i = 0; i < count; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 40;
        pos[i * 3 + 1] = (Math.random() - 0.5) * 40;
        pos[i * 3 + 2] = -5 - Math.random() * 30;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.03, transparent: true, opacity: 0.4 });
    scene.add(new THREE.Points(geo, mat));
}

function update3DColor(r, g, b) {
    targetColor.setRGB(r / 255, g / 255, b / 255);
}

// =====================
// ANIMATION LOOP
// =====================

function animate() {
    requestAnimationFrame(animate);
    var t = clock.getElapsedTime();

    if (crystal) {
        crystal.material.color.lerp(targetColor, 0.08);
        crystal.material.emissive.copy(crystal.material.color).multiplyScalar(0.15);
        crystal.rotation.x = Math.sin(t * 0.3) * 0.2 + t * 0.08;
        crystal.rotation.y = t * 0.15;
        crystal.rotation.z = Math.cos(t * 0.2) * 0.1;
        var breathe = 1 + Math.sin(t * 1.2) * 0.03;
        crystal.scale.setScalar(breathe);
    }

    if (wireframe) {
        wireframe.rotation.copy(crystal.rotation);
        wireframe.scale.copy(crystal.scale).multiplyScalar(1.01);
    }

    pointLight.color.lerp(targetColor, 0.06);
    pointLight2.color.lerp(targetColor, 0.06);
    pointLight.position.x = Math.sin(t * 0.5) * 3;
    pointLight.position.y = Math.cos(t * 0.4) * 2.5;
    pointLight2.position.x = Math.cos(t * 0.3) * -2.5;
    pointLight2.position.y = Math.sin(t * 0.6) * -2;

    if (particles) {
        particles.rotation.y = t * 0.05;
        particles.rotation.x = Math.sin(t * 0.15) * 0.1;
        particles.material.color.lerp(targetColor, 0.04);
    }

    // Camera parallax
    camera.position.x += (mouseX * 0.4 - camera.position.x) * 0.03;
    camera.position.y += (-mouseY * 0.3 - camera.position.y) * 0.03;
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
}

function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// =====================
// SHAPE SELECTOR
// =====================

function setShape(type) {
    currentShape = type;
    document.querySelectorAll('.shape-btn').forEach(function (b) {
        b.classList.remove('active');
    });
    var btn = document.querySelector('.shape-btn[data-shape="' + type + '"]');
    if (btn) btn.classList.add('active');
    createCrystal(type);
}

// =====================
// INIT ON DOM READY
// =====================

document.addEventListener('DOMContentLoaded', function () {
    initEvents();
    init3D();
    updateAll('rgb');
});

function copySystem(sys, btnElement) {
    let text = '';

    // Calcula o formato correto baseado no estado atual
    if (sys === 'rgb') {
        text = `rgb(${RGB.r}, ${RGB.g}, ${RGB.b})`;
    } else if (sys === 'cmyk') {
        let cmyk = rgbToCmyk(RGB.r, RGB.g, RGB.b);
        text = `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`;
    } else if (sys === 'hsl') {
        let hsl = rgbToHsl(RGB.r, RGB.g, RGB.b);
        text = `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
    } else if (sys === 'hsv') {
        let hsv = rgbToHsv(RGB.r, RGB.g, RGB.b);
        text = `hsv(${hsv.h}, ${hsv.s}%, ${hsv.v}%)`;
    }

    // Copia para a área de transferência
    navigator.clipboard.writeText(text).then(function () {
        // Efeito visual de sucesso no botão
        if (btnElement) {
            let originalContent = btnElement.innerHTML;
            btnElement.classList.add('success');
            btnElement.innerHTML = '✓';

            setTimeout(function () {
                btnElement.classList.remove('success');
                btnElement.innerHTML = originalContent;
            }, 1200);
        }
    });
}