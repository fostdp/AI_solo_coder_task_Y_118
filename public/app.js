const canvas = document.getElementById('simulationCanvas');
const ctx = canvas.getContext('2d');

let showParticles = true;
let showHeatLines = true;
let showBrownian = false;

let particles = [];
let fluidMolecules = [];
let heatLines = [];
let particleClusters = [];
let velocityVectors = [];

let params = {
  volumeFraction: 0.03,
  particleShape: 'sphere',
  particleMaterial: 'Al2O3',
  baseFluid: 'water',
  temperature: 298,
  particleSize: 20e-9
};

let properties = {
  thermalConductivity: 0.613,
  viscosity: 0.001002,
  thermalEnhancement: 0,
  prandtlNumber: 6.83,
  isAgglomerated: false,
  agglomerationDegree: 0,
  shapeFactor: 3.0,
  emtConductivity: 0,
  brownianConductivity: 0,
  fractalConductivity: 0,
  fractalDimension: 1.8,
  aspectRatio: 1.0,
  percolationThreshold: 0.1,
  aggregateSize: 20e-9,
  aggregationNumber: 1,
  brownianDiffusion: 0,
  reynoldsNumber: 0
};

function resizeCanvas() {
  const container = canvas.parentElement;
  canvas.width = container.clientWidth;
  canvas.height = container.clientHeight;
  initParticles();
  initFluidMolecules();
  initHeatLines();
}

function initParticles() {
  particles = [];
  particleClusters = [];
  const numParticles = Math.floor(params.volumeFraction * 200);
  const particleRadius = getParticleRadius();
  const isAgglomerated = properties.isAgglomerated;
  const aggDegree = properties.agglomerationDegree / 100;
  
  if (isAgglomerated && aggDegree > 0.1) {
    const numClusters = Math.floor(numParticles * aggDegree * 0.3);
    const particlesPerCluster = Math.floor(3 + Math.random() * 5);
    
    for (let c = 0; c < numClusters; c++) {
      const clusterCenterX = 100 + Math.random() * (canvas.width - 200);
      const clusterCenterY = 100 + Math.random() * (canvas.height - 200);
      const cluster = {
        x: clusterCenterX,
        y: clusterCenterY,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        particles: []
      };
      
      for (let i = 0; i < particlesPerCluster; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = particleRadius * (0.5 + Math.random() * 1.5);
        cluster.particles.push({
          offsetX: Math.cos(angle) * dist,
          offsetY: Math.sin(angle) * dist,
          radius: particleRadius * (0.7 + Math.random() * 0.6),
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.03
        });
      }
      particleClusters.push(cluster);
    }
    
    const remainingParticles = numParticles - numClusters * particlesPerCluster;
    for (let i = 0; i < remainingParticles; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 2,
        vy: (Math.random() - 0.5) * 2,
        radius: particleRadius,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.02,
        isSingle: true
      });
    }
  } else {
    for (let i = 0; i < numParticles; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 2,
        vy: (Math.random() - 0.5) * 2,
        radius: particleRadius,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.02,
        isSingle: true
      });
    }
  }
  
  initVelocityVectors();
}

function initFluidMolecules() {
  fluidMolecules = [];
  const numMolecules = 150;
  
  for (let i = 0; i < numMolecules; i++) {
    fluidMolecules.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 1.5,
      vy: (Math.random() - 0.5) * 1.5,
      radius: 3
    });
  }
}

function initHeatLines() {
  heatLines = [];
  const numLines = 12;
  
  for (let i = 0; i < numLines; i++) {
    const points = [];
    const startY = (canvas.height / (numLines + 1)) * (i + 1);
    
    for (let x = 0; x <= canvas.width; x += 15) {
      points.push({
        x: x,
        y: startY + Math.sin(x * 0.02 + i * 0.5) * 40
      });
    }
    
    heatLines.push({
      points: points,
      phase: Math.random() * Math.PI * 2,
      speed: 0.3 + Math.random() * 0.4,
      amplitude: 20 + Math.random() * 30
    });
  }
}

function initVelocityVectors() {
  velocityVectors = [];
  const gridSize = 60;
  
  for (let x = gridSize / 2; x < canvas.width; x += gridSize) {
    for (let y = gridSize / 2; y < canvas.height; y += gridSize) {
      velocityVectors.push({
        x: x,
        y: y,
        baseAngle: Math.random() * Math.PI * 2,
        magnitude: 10 + Math.random() * 15
      });
    }
  }
}

function getParticleRadius() {
  const baseRadius = 12;
  switch (params.particleShape) {
    case 'sphere': return baseRadius;
    case 'cylinder': return baseRadius * 0.8;
    case 'rod': return baseRadius * 0.5;
    case 'platelet': return baseRadius * 1.5;
    default: return baseRadius;
  }
}

function drawFluidBackground() {
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
  gradient.addColorStop(0, 'rgba(255, 100, 100, 0.1)');
  gradient.addColorStop(0.5, 'rgba(100, 150, 255, 0.05)');
  gradient.addColorStop(1, 'rgba(100, 100, 255, 0.1)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawFluidMolecules() {
  fluidMolecules.forEach(mol => {
    ctx.beginPath();
    ctx.arc(mol.x, mol.y, mol.radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(79, 195, 247, 0.6)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(79, 195, 247, 0.3)';
    ctx.stroke();
  });
}

function drawParticle(p, customRadius = null) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rotation);
  
  const r = customRadius || p.radius;
  
  switch (params.particleShape) {
    case 'sphere':
      const sphereGradient = ctx.createRadialGradient(-r*0.3, -r*0.3, 0, 0, 0, r);
      sphereGradient.addColorStop(0, '#ffab91');
      sphereGradient.addColorStop(0.5, '#ff7043');
      sphereGradient.addColorStop(1, '#e64a19');
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = sphereGradient;
      ctx.fill();
      break;
      
    case 'cylinder':
      const cylGradient = ctx.createLinearGradient(-r, 0, r, 0);
      cylGradient.addColorStop(0, '#ff7043');
      cylGradient.addColorStop(0.5, '#ffab91');
      cylGradient.addColorStop(1, '#ff7043');
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2, r * 0.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = cylGradient;
      ctx.fill();
      break;
      
    case 'rod':
      const rodGradient = ctx.createLinearGradient(-r*3, 0, r*3, 0);
      rodGradient.addColorStop(0, '#e64a19');
      rodGradient.addColorStop(0.5, '#ffab91');
      rodGradient.addColorStop(1, '#e64a19');
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 3, r * 0.4, 0, 0, Math.PI * 2);
      ctx.fillStyle = rodGradient;
      ctx.fill();
      break;
      
    case 'platelet':
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const x = Math.cos(angle) * r;
        const y = Math.sin(angle) * r * 0.5;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      const plateGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      plateGradient.addColorStop(0, '#ffab91');
      plateGradient.addColorStop(1, '#e64a19');
      ctx.fillStyle = plateGradient;
      ctx.fill();
      break;
  }
  
  ctx.restore();
}

function drawParticleCluster(cluster) {
  ctx.save();
  ctx.globalAlpha = 0.9;
  
  cluster.particles.forEach(p => {
    const particle = {
      x: cluster.x + p.offsetX,
      y: cluster.y + p.offsetY,
      rotation: p.rotation,
      radius: p.radius
    };
    drawParticle(particle);
  });
  
  ctx.restore();
}

function drawVelocityVectors(time) {
  ctx.save();
  ctx.strokeStyle = 'rgba(79, 195, 247, 0.4)';
  ctx.fillStyle = 'rgba(79, 195, 247, 0.6)';
  ctx.lineWidth = 1.5;
  
  velocityVectors.forEach(vec => {
    const angle = vec.baseAngle + Math.sin(time * 0.001 + vec.x * 0.01) * 0.5;
    const endX = vec.x + Math.cos(angle) * vec.magnitude;
    const endY = vec.y + Math.sin(angle) * vec.magnitude;
    
    ctx.beginPath();
    ctx.moveTo(vec.x, vec.y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    
    const arrowAngle = Math.atan2(endY - vec.y, endX - vec.x);
    ctx.beginPath();
    ctx.moveTo(endX, endY);
    ctx.lineTo(endX - 6 * Math.cos(arrowAngle - 0.4), endY - 6 * Math.sin(arrowAngle - 0.4));
    ctx.lineTo(endX - 6 * Math.cos(arrowAngle + 0.4), endY - 6 * Math.sin(arrowAngle + 0.4));
    ctx.closePath();
    ctx.fill();
  });
  
  ctx.restore();
}

function drawHeatLines(time) {
  heatLines.forEach((line, lineIndex) => {
    ctx.beginPath();
    
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
    gradient.addColorStop(0, 'rgba(255, 235, 59, 0.8)');
    gradient.addColorStop(0.3, 'rgba(255, 193, 7, 0.6)');
    gradient.addColorStop(0.6, 'rgba(255, 152, 0, 0.5)');
    gradient.addColorStop(1, 'rgba(244, 67, 54, 0.3)');
    
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    
    line.points.forEach((point, i) => {
      const wobble = Math.sin(point.x * 0.03 + time * line.speed + line.phase) * 15;
      const y = point.y + wobble;
      
      if (i === 0) {
        ctx.moveTo(point.x, y);
      } else {
        ctx.lineTo(point.x, y);
      }
    });
    
    ctx.stroke();
    
    const flowPos = (time * line.speed * 50) % canvas.width;
    line.points.forEach((point, i) => {
      if (i % 5 === 0) {
        const wobble = Math.sin(point.x * 0.03 + time * line.speed + line.phase) * 15;
        const arrowX = point.x;
        const arrowY = point.y + wobble;
        
        if (Math.abs(arrowX - flowPos) < 100) {
          ctx.beginPath();
          ctx.arc(arrowX, arrowY, 3, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 235, 59, ${0.8 - Math.abs(arrowX - flowPos) / 125})`;
          ctx.fill();
        }
      }
    });
  });
}

function updateParticles() {
  const speedMultiplier = showBrownian ? 1 : 0.1;
  const viscosityFactor = Math.min(Math.max(0.001 / properties.viscosity, 0.1), 2);
  
  particles.forEach(p => {
    if (showBrownian) {
      p.vx += (Math.random() - 0.5) * 0.5;
      p.vy += (Math.random() - 0.5) * 0.5;
    }
    
    p.vx *= 0.98 * viscosityFactor;
    p.vy *= 0.98 * viscosityFactor;
    
    p.x += p.vx * speedMultiplier;
    p.y += p.vy * speedMultiplier;
    p.rotation += p.rotationSpeed;
    
    if (p.x < p.radius || p.x > canvas.width - p.radius) {
      p.vx *= -1;
      p.x = Math.max(p.radius, Math.min(canvas.width - p.radius, p.x));
    }
    if (p.y < p.radius || p.y > canvas.height - p.radius) {
      p.vy *= -1;
      p.y = Math.max(p.radius, Math.min(canvas.height - p.radius, p.y));
    }
  });
  
  particleClusters.forEach(cluster => {
    if (showBrownian) {
      cluster.vx += (Math.random() - 0.5) * 0.2;
      cluster.vy += (Math.random() - 0.5) * 0.2;
    }
    
    cluster.vx *= 0.99 * viscosityFactor;
    cluster.vy *= 0.99 * viscosityFactor;
    
    cluster.x += cluster.vx * speedMultiplier * 0.5;
    cluster.y += cluster.vy * speedMultiplier * 0.5;
    
    cluster.particles.forEach(p => {
      p.rotation += p.rotationSpeed;
      p.offsetX += (Math.random() - 0.5) * 0.2;
      p.offsetY += (Math.random() - 0.5) * 0.2;
    });
    
    const clusterRadius = 30;
    if (cluster.x < clusterRadius || cluster.x > canvas.width - clusterRadius) {
      cluster.vx *= -1;
      cluster.x = Math.max(clusterRadius, Math.min(canvas.width - clusterRadius, cluster.x));
    }
    if (cluster.y < clusterRadius || cluster.y > canvas.height - clusterRadius) {
      cluster.vy *= -1;
      cluster.y = Math.max(clusterRadius, Math.min(canvas.height - clusterRadius, cluster.y));
    }
  });
}

function updateFluidMolecules() {
  const speedMultiplier = showBrownian ? 1 : 0.2;
  
  fluidMolecules.forEach(mol => {
    mol.x += mol.vx * speedMultiplier;
    mol.y += mol.vy * speedMultiplier;
    
    if (mol.x < 0 || mol.x > canvas.width) mol.vx *= -1;
    if (mol.y < 0 || mol.y > canvas.height) mol.vy *= -1;
    
    mol.x = Math.max(0, Math.min(canvas.width, mol.x));
    mol.y = Math.max(0, Math.min(canvas.height, mol.y));
  });
}

function animate(time) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  drawFluidBackground();
  
  if (showHeatLines) {
    drawHeatLines(time / 1000);
  }
  
  drawVelocityVectors(time);
  drawFluidMolecules();
  
  if (showParticles) {
    particles.forEach(p => drawParticle(p));
    particleClusters.forEach(cluster => drawParticleCluster(cluster));
  }
  
  updateParticles();
  updateFluidMolecules();
  
  requestAnimationFrame(animate);
}

async function calculateProperties() {
  try {
    const response = await fetch('/api/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });
    properties = await response.json();
    updateResultsDisplay();
  } catch (error) {
    console.error('计算热物性失败:', error);
  }
}

function updateResultsDisplay() {
  document.getElementById('thermalConductivity').textContent = properties.thermalConductivity.toFixed(4);
  document.getElementById('thermalEnhancement').textContent = properties.thermalEnhancement.toFixed(2);
  document.getElementById('viscosity').textContent = properties.viscosity.toFixed(6);
  document.getElementById('prandtlNumber').textContent = properties.prandtlNumber.toFixed(2);
  
  const aggStatus = document.getElementById('agglomerationStatus');
  if (aggStatus) {
    aggStatus.textContent = properties.isAgglomerated ? '已团聚' : '分散状态';
    aggStatus.style.color = properties.isAgglomerated ? '#ff9800' : '#4caf50';
  }
  
  const aggDegree = document.getElementById('agglomerationDegree');
  if (aggDegree) {
    aggDegree.textContent = properties.agglomerationDegree.toFixed(1) + '%';
  }
  
  const shapeFactor = document.getElementById('shapeFactor');
  if (shapeFactor) {
    shapeFactor.textContent = properties.shapeFactor.toFixed(2);
  }
  
  const baseConductivity = document.getElementById('baseConductivity');
  if (baseConductivity) {
    baseConductivity.textContent = properties.baseConductivity?.toFixed(4) || '0.6130';
  }
  
  const emtK = document.getElementById('emtConductivity');
  if (emtK) {
    emtK.textContent = properties.emtConductivity?.toFixed(4) || '0';
  }
  
  const brownianK = document.getElementById('brownianConductivity');
  if (brownianK) {
    brownianK.textContent = properties.brownianConductivity?.toFixed(6) || '0';
  }
  
  const fractalK = document.getElementById('fractalConductivity');
  if (fractalK) {
    fractalK.textContent = properties.fractalConductivity?.toFixed(4) || '0';
  }
  
  const fractalDim = document.getElementById('fractalDimension');
  if (fractalDim) {
    fractalDim.textContent = properties.fractalDimension?.toFixed(2) || '1.80';
  }
  
  const aspectRatio = document.getElementById('aspectRatio');
  if (aspectRatio) {
    aspectRatio.textContent = properties.aspectRatio?.toFixed(2) || '1.00';
  }
  
  const percolation = document.getElementById('percolationThreshold');
  if (percolation) {
    percolation.textContent = (properties.percolationThreshold * 100).toFixed(1) + '%';
  }
}

function updateVolumeFractionDisplay(value) {
  document.getElementById('volumeFractionValue').textContent = value + '%';
}

function updateTemperatureDisplay(value) {
  document.getElementById('temperatureValue').textContent = value + ' K';
}

function updateParticleSizeDisplay(value) {
  document.getElementById('particleSizeValue').textContent = value + ' nm';
}

async function saveSnapshot() {
  try {
    const response = await fetch('/api/snapshots', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...params,
        ...properties
      })
    });
    await response.json();
    loadSnapshots();
  } catch (error) {
    console.error('保存快照失败:', error);
  }
}

async function loadSnapshots() {
  try {
    const response = await fetch('/api/snapshots?limit=20');
    const snapshots = await response.json();
    displaySnapshots(snapshots);
  } catch (error) {
    console.error('加载快照失败:', error);
  }
}

function displaySnapshots(snapshots) {
  const list = document.getElementById('snapshotsList');
  list.innerHTML = '';
  
  snapshots.forEach(snap => {
    const item = document.createElement('div');
    item.className = 'snapshot-item';
    const isAgg = snap.is_agglomerated || snap.isAgglomerated;
    const aggLabel = isAgg ? ' ⚠️团聚' : '';
    
    item.innerHTML = `
      <div style="flex: 1;">
        <div style="font-weight: bold; margin-bottom: 4px;">
          #${snap.id} ${snap.particle_shape} ${aggLabel}
        </div>
        <div style="font-size: 11px; color: #90a4ae;">
          φ=${(snap.volume_fraction * 100).toFixed(1)}% | ${snap.particle_material} + ${snap.base_fluid}
        </div>
        <div style="margin-top: 4px; display: flex; gap: 10px; font-size: 11px;">
          <span style="color: #4fc3f7;">k=${parseFloat(snap.thermal_conductivity).toFixed(4)}</span>
          <span style="color: #66bb6a;">+${parseFloat(snap.thermal_enhancement).toFixed(1)}%</span>
          <span style="color: #ffa726;">μ=${parseFloat(snap.viscosity).toFixed(6)}</span>
        </div>
        <div style="font-size: 10px; color: #78909c; margin-top: 2px;">
          ${new Date(snap.timestamp).toLocaleString('zh-CN')}
        </div>
      </div>
      <span class="delete" data-id="${snap.id}" style="color: #ef5350; cursor: pointer; padding: 4px 8px;">✕</span>
    `;
    
    item.querySelector('.delete').addEventListener('click', async (e) => {
      e.stopPropagation();
      await deleteSnapshot(snap.id);
    });
    
    item.addEventListener('click', () => {
      params.volumeFraction = snap.volume_fraction;
      params.particleShape = snap.particle_shape;
      params.particleMaterial = snap.particle_material;
      params.baseFluid = snap.base_fluid;
      params.temperature = snap.temperature || 298;
      params.particleSize = snap.particle_size || 20e-9;
      
      document.getElementById('volumeFraction').value = snap.volume_fraction * 100;
      document.getElementById('particleShape').value = snap.particle_shape;
      document.getElementById('particleMaterial').value = snap.particle_material;
      document.getElementById('baseFluid').value = snap.base_fluid;
      document.getElementById('temperature').value = snap.temperature || 298;
      document.getElementById('particleSize').value = (snap.particle_size || 20e-9) * 1e9;
      
      updateVolumeFractionDisplay((snap.volume_fraction * 100).toFixed(1));
      updateTemperatureDisplay(snap.temperature || 298);
      updateParticleSizeDisplay(((snap.particle_size || 20e-9) * 1e9).toFixed(0));
      calculateProperties();
      initParticles();
    });
    
    list.appendChild(item);
  });
}

async function deleteSnapshot(id) {
  try {
    await fetch(`/api/snapshots/${id}`, { method: 'DELETE' });
    loadSnapshots();
  } catch (error) {
    console.error('删除快照失败:', error);
  }
}

function setupEventListeners() {
  document.getElementById('volumeFraction').addEventListener('input', (e) => {
    params.volumeFraction = e.target.value / 100;
    updateVolumeFractionDisplay(e.target.value);
    calculateProperties();
    initParticles();
  });
  
  document.getElementById('particleShape').addEventListener('change', (e) => {
    params.particleShape = e.target.value;
    calculateProperties();
    initParticles();
  });
  
  document.getElementById('particleMaterial').addEventListener('change', (e) => {
    params.particleMaterial = e.target.value;
    calculateProperties();
  });
  
  document.getElementById('baseFluid').addEventListener('change', (e) => {
    params.baseFluid = e.target.value;
    calculateProperties();
  });
  
  document.getElementById('temperature').addEventListener('input', (e) => {
    params.temperature = parseFloat(e.target.value);
    updateTemperatureDisplay(e.target.value);
    calculateProperties();
  });
  
  document.getElementById('particleSize').addEventListener('input', (e) => {
    params.particleSize = parseFloat(e.target.value) * 1e-9;
    updateParticleSizeDisplay(e.target.value);
    calculateProperties();
  });
  
  document.getElementById('saveSnapshot').addEventListener('click', saveSnapshot);
  
  document.getElementById('clearSnapshots').addEventListener('click', async () => {
    const response = await fetch('/api/snapshots');
    const snapshots = await response.json();
    for (const snap of snapshots) {
      await fetch(`/api/snapshots/${snap.id}`, { method: 'DELETE' });
    }
    loadSnapshots();
  });
  
  document.getElementById('toggleParticles').addEventListener('click', (e) => {
    showParticles = !showParticles;
    e.target.classList.toggle('active', showParticles);
  });
  
  document.getElementById('toggleHeatLines').addEventListener('click', (e) => {
    showHeatLines = !showHeatLines;
    e.target.classList.toggle('active', showHeatLines);
  });
  
  document.getElementById('toggleBrownian').addEventListener('click', (e) => {
    showBrownian = !showBrownian;
    e.target.classList.toggle('active', showBrownian);
  });
  
  window.addEventListener('resize', resizeCanvas);
}

function init() {
  resizeCanvas();
  setupEventListeners();
  calculateProperties();
  loadSnapshots();
  requestAnimationFrame(animate);
}

init();