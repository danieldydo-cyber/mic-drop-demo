// Mic DJ 3D visualizer
let audioCtx = null;
let analyser = null;
let source = null;
let freqData = null;
let timeData = null;
let raf = null;

const btn = document.getElementById('btn-toggle');
const btnDrop = document.getElementById('btn-drop');
const thresholdInput = document.getElementById('threshold');
const sensitivityInput = document.getElementById('sensitivity');
const bpmInput = document.getElementById('bpm');
const countInput = document.getElementById('count');
const container = document.getElementById('three-container');
const micIcon = document.getElementById('mic-icon');

// three.js setup
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x000814, 0.0012);
const camera = new THREE.PerspectiveCamera(60, 2, 0.1, 2000);
camera.position.set(0, 40, 160);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio || 1);
renderer.setSize(container.clientWidth, container.clientHeight);
container.appendChild(renderer.domElement);

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 40;
controls.maxDistance = 600;

let particlesMesh = null;
let basePositions = null;
let particleCount = parseInt(countInput.value, 10);

function makeParticles(count){
  if (particlesMesh){
    scene.remove(particlesMesh);
    particlesMesh.geometry.dispose();
    particlesMesh.material.dispose();
    particlesMesh = null;
  }
  particleCount = count;
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  basePositions = new Float32Array(count * 3);

  for (let i=0;i<count;i++){
    const phi = Math.acos(2*Math.random()-1);
    const theta = Math.random()*Math.PI*2;
    const r = 30 + Math.pow(Math.random(),1.5)*80;
    const x = Math.sin(phi)*Math.cos(theta)*r;
    const y = Math.sin(phi)*Math.sin(theta)*r*0.5;
    const z = Math.cos(phi)*r;
    positions[i*3] = x;
    positions[i*3+1] = y;
    positions[i*3+2] = z;
    basePositions[i*3] = positions[i*3];
    basePositions[i*3+1] = positions[i*3+1];
    basePositions[i*3+2] = positions[i*3+2];
    sizes[i] = 4 + Math.random()*6;
    const c = new THREE.Color();
    c.setHSL(0.6 + Math.random()*0.4, 0.7, 0.5);
    colors[i*3]=c.r; colors[i*3+1]=c.g; colors[i*3+2]=c.b;
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes,1));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors,3));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: window.devicePixelRatio || 1 },
      uGlobalScale: { value: 1 }
    },
    vertexShader: `
      attribute float aSize;
      attribute vec3 color;
      varying vec3 vColor;
      uniform float uTime;
      uniform float uGlobalScale;
      void main(){
        vColor = color;
        vec4 mvPosition = modelViewMatrix * vec4(position,1.0);
        gl_PointSize = aSize * (uGlobalScale) * (300.0 / -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      void main(){
        float r = length(gl_PointCoord - vec2(0.5));
        if (r > 0.5) discard;
        gl_FragColor = vec4(vColor, 1.0 - r*1.2);
      }
    `,
    transparent: true,
    depthWrite: false,
    vertexColors: true
  });

  particlesMesh = new THREE.Points(geometry, material);
  scene.add(particlesMesh);
}

makeParticles(particleCount);

// lights
const hemi = new THREE.HemisphereLight(0x99ccff, 0x220022, 0.8);
scene.add(hemi);
const dir = new THREE.DirectionalLight(0xffffff, 0.6);
dir.position.set(50,80,60);
scene.add(dir);

// resize handling
function onWindowResize(){
  const w = container.clientWidth;
  const h = container.clientHeight;
  camera.aspect = w/h;
  camera.updateProjectionMatrix();
  renderer.setSize(w,h);
}
window.addEventListener('resize', onWindowResize);

// audio helpers
async function ensureAudio(){
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
}

async function startMic(){
  await ensureAudio();
  try{
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    source = audioCtx.createMediaStreamSource(stream);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 2048;
    freqData = new Uint8Array(analyser.frequencyBinCount);
    timeData = new Uint8Array(analyser.fftSize);
    const gain = audioCtx.createGain();
    source.connect(gain);
    gain.connect(analyser);
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    if (!raf) animate();
  } catch (e){
    console.error('mic error', e);
    alert('Could not access microphone. Check permissions.');
  }
}

function stopMic(){
  if (source && source.mediaStream){
    source.mediaStream.getTracks().forEach(t=>t.stop());
  }
  source = null;
  analyser = null;
  freqData = null;
  timeData = null;
  if (raf){
    cancelAnimationFrame(raf);
    raf = null;
  }
}

btn.addEventListener('click', async ()=>{
  if (!analyser){
    await startMic();
    btn.textContent = 'Stop';
  } else {
    stopMic();
    btn.textContent = 'Start';
  }
});

btnDrop.addEventListener('click', ()=>{
  triggerDrop(1.0);
});

countInput.addEventListener('input', ()=>{
  makeParticles(parseInt(countInput.value,10));
});

// simple RMS
function rms(arr){
  let sum=0;
  for (let i=0;i<arr.length;i++){ const v = (arr[i]-128)/128; sum+=v*v; }
  return Math.sqrt(sum/arr.length);
}

let lastTrigger = 0;
function triggerDrop(strength){
  micIcon.classList.remove('drop');
  micIcon.style.transition='transform 0.18s ease, bottom 0.18s ease';
  micIcon.style.transform='translateY(-12px) scale(1.05)';
  setTimeout(()=>{
    micIcon.style.transition='transform 0.9s cubic-bezier(.2,.9,.2,1), bottom 0.9s cubic-bezier(.2,.9,.2,1)';
    micIcon.classList.add('drop');
  },180);
  // pulse particles
  const mat = particlesMesh.material;
  if (mat && mat.uniforms && mat.uniforms.uGlobalScale){
    mat.uniforms.uGlobalScale.value = 1 + 6*strength;
    setTimeout(()=>{ if (mat) mat.uniforms.uGlobalScale.value = 1; }, 600 + strength*400);
  }
}

// animation
let t0 = performance.now();
function animate(){
  raf = requestAnimationFrame(animate);
  const now = performance.now();
  const dt = (now - t0)/1000;
  t0 = now;

  controls.update();
  if (analyser){
    analyser.getByteFrequencyData(freqData);
    analyser.getByteTimeDomainData(timeData);
    const s = parseFloat(sensitivityInput.value) || 1;
    const rmsVal = rms(timeData) * s;
    const threshold = parseFloat(thresholdInput.value) || 0.2;
    const bpm = parseFloat(bpmInput.value) || 120;

    // trigger on loudness
    if (rmsVal > threshold && (now - lastTrigger) > 600){
      lastTrigger = now;
      triggerDrop(Math.min(1, (rmsVal - threshold)/(1-threshold)));
    }

    // update particles positions
    if (particlesMesh){
      const pos = particlesMesh.geometry.attributes.position.array;
      const N = particleCount;
      const bandSize = Math.floor(freqData.length / 8);
      let bandEnergy = 0;
      for (let b=0;b<bandSize;b++) bandEnergy += freqData[b];
      bandEnergy /= bandSize*255; // 0..1

      for (let i=0;i<N;i++){
        const ix = i*3;
        const baseX = basePositions[ix];
        const baseY = basePositions[ix+1];
        const baseZ = basePositions[ix+2];
        // use frequency to push radius
        const fi = Math.floor((i / N) * freqData.length);
        const f = freqData[fi] / 255;
        const push = 1 + (f * 6 * (0.5 + bandEnergy));
        pos[ix] = baseX * push * (1 + 0.02*Math.sin(now*0.001 + i));
        pos[ix+1] = baseY * push * (1 + 0.02*Math.cos(now*0.001 + i*1.2));
        pos[ix+2] = baseZ * push * (1 + 0.02*Math.sin(now*0.001 + i*0.7));
      }
      particlesMesh.geometry.attributes.position.needsUpdate = true;
      // color shift based on low-frequency energy
      const colors = particlesMesh.geometry.attributes.color.array;
      for (let i=0;i<N;i++){
        const fi = Math.floor((i / N) * freqData.length);
        const f = freqData[fi] / 255;
        const hue = 0.6 - f*0.5 - bandEnergy*0.2; // 0..1
        const col = new THREE.Color(); col.setHSL(hue, 0.75, 0.5 + f*0.2);
        colors[i*3] = col.r; colors[i*3+1] = col.g; colors[i*3+2] = col.b;
      }
      particlesMesh.geometry.attributes.color.needsUpdate = true;
      // subtle global scale animation
      if (particlesMesh.material.uniforms) particlesMesh.material.uniforms.uTime.value = now*0.001;
    }
  }

  renderer.render(scene, camera);
}

// start a small render so user sees something before mic
(function tinyRender(){
  renderer.render(scene, camera);
})();

// friendly gesture resume
window.addEventListener('click', async function resume(){
  if (audioCtx && audioCtx.state==='suspended') await audioCtx.resume();
});

