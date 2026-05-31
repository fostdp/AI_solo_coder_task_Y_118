const MATERIALS = {
  water: { k: 0.613, mu: 0.001002, rho: 998.2 },
  ethylene_glycol: { k: 0.252, mu: 0.0161, rho: 1110 },
  engine_oil: { k: 0.145, mu: 0.79, rho: 890 }
};

const PARTICLES = {
  Al2O3: { k: 40, rho: 3970, cp: 765 },
  CuO: { k: 76.5, rho: 6315, cp: 535 },
  Cu: { k: 401, rho: 8933, cp: 385 },
  SiO2: { k: 1.4, rho: 2200, cp: 745 },
  TiO2: { k: 8.4, rho: 4230, cp: 692 },
  Ag: { k: 429, rho: 10500, cp: 235 }
};

const SHAPE_FACTORS = {
  sphere: 3.0,
  cylinder: 5.0,
  platelet: 0.8,
  rod: 4.0
};

const SHAPE_NAMES = {
  sphere: '球形',
  cylinder: '圆柱形',
  platelet: '片状',
  rod: '棒状'
};

function maxwellModel(kf, kp, phi) {
  const numerator = kp + 2 * kf + 2 * phi * (kp - kf);
  const denominator = kp + 2 * kf - phi * (kp - kf);
  return kf * (numerator / denominator);
}

function hcModel(kf, kp, phi, n = 3) {
  return kf * ((kp + (n - 1) * kf - (n - 1) * phi * (kf - kp)) /
         (kp + (n - 1) * kf + phi * (kf - kp)));
}

function bruggemanModel(kf, kp, phi) {
  return kf * Math.pow(kp / kf, phi);
}

function agglomerationModel(kf, kp, phi, n = 3) {
  const phi_c = 0.05;
  const k_hc = hcModel(kf, kp, phi, n);
  
  if (phi <= phi_c) {
    return k_hc;
  }
  
  const agg_factor = 1.0 + 8.0 * Math.pow((phi - phi_c) / (0.2 - phi_c), 1.5);
  const k_agg = k_hc * agg_factor;
  
  const max_enhancement = 1.0 + 2.5 * (kp / kf - 1) * phi;
  return Math.min(k_agg, kf * max_enhancement);
}

function kooKleinstreuerModel(kf, kp, phi, d_particle, T, n = 3) {
  const kB = 1.380649e-23;
  const mu_f = 0.001002;
  const rho_f = 998.2;
  const rho_p = 3970;
  const c_f = 4182;
  const c_p = 765;
  
  const k_static = agglomerationModel(kf, kp, phi, n);
  
  const d_bm = kB * T / (3 * Math.PI * mu_f * d_particle);
  const Re = (rho_f * d_bm * d_particle) / mu_f;
  const Pr = (mu_f * c_f) / kf;
  
  const h = 2 * kf / d_particle;
  const k_brownian = 0.5 * h * d_particle * phi * rho_p * c_p * d_bm * 1e4;
  
  return k_static + k_brownian;
}

function viscosityBrinkman(mu_f, phi) {
  return mu_f / Math.pow(1 - phi, 2.5);
}

function viscosityBatchelor(mu_f, phi) {
  return mu_f * (1 + 2.5 * phi + 6.2 * phi * phi);
}

function viscosityWang(mu_f, phi, d_particle) {
  const mu_r = 1 + 2.5 * phi + 6.2 * phi * phi;
  const correction = 1 + 0.001 * Math.exp(18.6 * phi);
  return mu_f * mu_r * correction;
}

function viscosityChen(mu_f, phi) {
  const phi_c = 0.05;
  const mu_base = viscosityWang(mu_f, phi, 20e-9);
  
  if (phi <= phi_c) {
    return mu_base;
  }
  
  const agg_factor = 1.0 + 12.0 * Math.pow((phi - phi_c) / (0.2 - phi_c), 2.0);
  return mu_base * agg_factor;
}

function calculateProperties(params) {
  const {
    volumeFraction = 0.02,
    particleShape = 'sphere',
    particleMaterial = 'Al2O3',
    baseFluid = 'water',
    temperature = 298,
    particleSize = 20e-9
  } = params;
  
  const phi = Math.max(0, Math.min(0.2, volumeFraction));
  const fluid = MATERIALS[baseFluid] || MATERIALS.water;
  const particle = PARTICLES[particleMaterial] || PARTICLES.Al2O3;
  const n = SHAPE_FACTORS[particleShape] || SHAPE_FACTORS.sphere;
  const shapeName = SHAPE_NAMES[particleShape] || '未知形状';
  
  const k_maxwell = maxwellModel(fluid.k, particle.k, phi);
  const k_hc = hcModel(fluid.k, particle.k, phi, n);
  const k_agg = agglomerationModel(fluid.k, particle.k, phi, n);
  const k_kk = kooKleinstreuerModel(fluid.k, particle.k, phi, particleSize, temperature, n);
  
  const k_eff = k_agg;
  
  const mu_brinkman = viscosityBrinkman(fluid.mu, phi);
  const mu_batchelor = viscosityBatchelor(fluid.mu, phi);
  const mu_wang = viscosityWang(fluid.mu, phi, particleSize);
  const mu_chen = viscosityChen(fluid.mu, phi);
  
  const mu_eff = mu_chen;
  
  const enhancement = (k_eff - fluid.k) / fluid.k * 100;
  const isAgglomerated = phi > 0.05;
  const agglomerationDegree = isAgglomerated ? Math.min(100, ((phi - 0.05) / 0.15) * 100) : 0;
  
  return {
    thermalConductivity: k_eff,
    viscosity: mu_eff,
    thermalEnhancement: enhancement,
    baseConductivity: fluid.k,
    baseViscosity: fluid.mu,
    maxwellConductivity: k_maxwell,
    hcConductivity: k_hc,
    aggConductivity: k_agg,
    kkConductivity: k_kk,
    brinkmanViscosity: mu_brinkman,
    batchelorViscosity: mu_batchelor,
    wangViscosity: mu_wang,
    chenViscosity: mu_chen,
    prandtlNumber: (mu_eff * 4182) / k_eff,
    reynoldsNumber: 0.01 * 998.2 * 0.001 / mu_eff,
    shapeFactor: n,
    shapeName: shapeName,
    isAgglomerated: isAgglomerated,
    agglomerationDegree: agglomerationDegree,
    particleMaterialName: particleMaterial,
    baseFluidName: baseFluid
  };
}

module.exports = {
  calculateProperties,
  MATERIALS,
  PARTICLES,
  SHAPE_FACTORS,
  SHAPE_NAMES,
  maxwellModel,
  hcModel,
  agglomerationModel,
  viscosityBrinkman,
  viscosityBatchelor,
  viscosityChen
};