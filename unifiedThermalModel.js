// ============================================================
// 统一纳米流体导热框架 (Unified Nanofluid Thermal Framework)
// 整合：有效介质理论(EMT) + 布朗微对流 + 分形团聚导热
// ============================================================

const MATERIALS = {
  water: { k: 0.613, mu: 0.001002, rho: 998.2, cp: 4182 },
  ethylene_glycol: { k: 0.252, mu: 0.0161, rho: 1110, cp: 2415 },
  engine_oil: { k: 0.145, mu: 0.79, rho: 890, cp: 1900 }
};

const PARTICLES = {
  Al2O3: { k: 40, rho: 3970, cp: 765, k_ratio: 65.25 },
  CuO: { k: 76.5, rho: 6315, cp: 535, k_ratio: 303.57 },
  Cu: { k: 401, rho: 8933, cp: 385, k_ratio: 654.16 },
  SiO2: { k: 1.4, rho: 2200, cp: 745, k_ratio: 2.28 },
  TiO2: { k: 8.4, rho: 4230, cp: 692, k_ratio: 13.70 },
  Ag: { k: 429, rho: 10500, cp: 235, k_ratio: 700.00 }
};

const SHAPE_PARAMS = {
  sphere: { 
    aspectRatio: 1.0, depolarizationFactor: 1/3, shapeFactor: 3.0, fractalDimension: 1.8 },
  cylinder: { 
    aspectRatio: 5.0, depolarizationFactor: 0.1, shapeFactor: 5.0, fractalDimension: 1.5 },
  rod: { 
    aspectRatio: 3.0, depolarizationFactor: 0.2, shapeFactor: 4.0, fractalDimension: 1.6 },
  platelet: { 
    aspectRatio: 0.2, depolarizationFactor: 0.5, shapeFactor: 0.8, fractalDimension: 2.1 }
};

const SHAPE_NAMES = {
  sphere: '球形', cylinder: '圆柱形', rod: '棒状', platelet: '片状'
};

const kB = 1.380649e-23;
const hPlanck = 6.62607015e-34;
const sigmaBoltzmann = 5.670374419e-8;

class EffectiveMediumTheory {
  constructor(kf, kp, phi, shapeParams) {
    this.kf = kf;
    this.kp = kp;
    this.phi = Math.max(0, Math.min(0.3, phi));
    this.shapeParams = shapeParams;
  }

  maxwellGarnett() {
    const { kf, kp, phi, shapeParams } = this;
    const L = shapeParams.depolarizationFactor;
    
    const beta = (kp - kf) / (kf + (kp - kf) * L);
    const numerator = 1 + 2 * phi * beta;
    const denominator = 1 - phi * beta;
    
    return kf * numerator / denominator;
  }

  maxwellGarnettGeneralized() {
    const { kf, kp, phi, shapeParams } = this;
    const n = shapeParams.shapeFactor;
    
    const numerator = kp + (n - 1) * kf - (n - 1) * phi * (kf - kp);
    const denominator = kp + (n - 1) * kf + phi * (kf - kp);
    
    return kf * numerator / denominator;
  }

  bruggeman() {
    const { kf, kp, phi } = this;
    return kf * Math.pow(kp / kf, phi);
  }

  getEffectiveConductivity() {
    if (this.phi < 0.01) {
      return this.maxwellGarnett();
    } else if (this.phi < 0.1) {
      return this.maxwellGarnettGeneralized();
    } else {
      return this.bruggeman();
    }
  }
}

class BrownianConvection {
  constructor(kf, kp, mu_f, rho_f, rho_p, cp_f, cp_p, phi, d_particle, T, shapeParams) {
    this.kf = kf;
    this.kp = kp;
    this.mu_f = mu_f;
    this.rho_f = rho_f;
    this.rho_p = rho_p;
    this.cp_f = cp_f;
    this.cp_p = cp_p;
    this.phi = phi;
    this.d_particle = d_particle;
    this.T = T;
    this.shapeParams = shapeParams;
  }

  brownianDiffusionCoefficient() {
    const kB = 1.380649e-23;
    const { T, mu_f, d_particle } = this;
    const D = kB * T / (3 * Math.PI * mu_f * d_particle);
    return D;
  }

  meanFreePath() {
    const kB = 1.380649e-23;
    const { T, mu_f, rho_f } = this;
    const m = 2.99e-26;
    return Math.sqrt(2 * kB * T / m) * (mu_f / rho_f) * 1.3;
  }

  reynoldsNumber() {
    const D = this.brownianDiffusionCoefficient();
    return (this.rho_f * D * this.d_particle) / this.mu_f;
  }

  prandtlNumber() {
    return (this.mu_f * this.cp_f) / this.kf;
  }

  microConvectiveEffect() {
    const Re = this.reynoldsNumber();
    const Pr = this.prandtlNumber();
    const { kf, phi, rho_p, cp_p, d_particle } = this;
    
    const h_conv = 2 * kf / d_particle;
    const Nu = 2 + 0.5 * Re * Pr;
    
    const shapeCorrection = 1.0 + 0.3 * (this.shapeParams.aspectRatio - 1.0);
    
    const k_brownian = 0.5 * h_conv * Nu * d_particle * phi * rho_p * cp_p * 
                       this.brownianDiffusionCoefficient() * 1e4;
    
    return k_brownian * shapeCorrection;
  }

  nanolayerEffect() {
    const { kf, kp, phi, d_particle } = this;
    const layerThickness = 2e-9;
    const kl = 2 * kf;
    
    const Rk = (d_particle / (d_particle + 2 * layerThickness));
    const k_eff_layer = kf * (1 + 3 * phi * ((kp + 2 * kl - 2 * kf) / (kp + 2 * kl + 2 * kf)));
    
    return k_eff_layer - kf;
  }

  getTotalBrownianContribution() {
    return this.microConvectiveEffect() + this.nanolayerEffect();
  }
}

class FractalAggregation {
  constructor(kf, kp, phi, d_particle, shapeParams) {
    this.kf = kf;
    this.kp = kp;
    this.phi = phi;
    this.d_particle = d_particle;
    this.shapeParams = shapeParams;
    this.phi_c = 0.05;
  }

  fractalDimension() {
    return this.shapeParams.fractalDimension;
  }

  aggregateSize() {
    const { phi, phi_c, d_particle, shapeParams } = this;
    const df = shapeParams.fractalDimension;
    
    if (phi <= phi_c) {
      return d_particle;
    }
    
    const phi_rel = (phi - phi_c) / (0.3 - phi_c);
    const growthFactor = 1 + 10 * Math.pow(phi_rel, 1.5);
    
    return d_particle * growthFactor;
  }

  aggregationNumber() {
    const df = this.fractalDimension();
    const d_agg = this.aggregateSize();
    const d_p = this.d_particle;
    
    return Math.pow(d_agg / d_p, df);
  }

  thermalBridgingEffect() {
    const { kf, kp, phi, phi_c } = this;
    
    if (phi <= phi_c) {
      return 0;
    }
    
    const phi_rel = (phi - phi_c) / (0.3 - phi_c);
    const bridgeStrength = 5.0 * Math.pow(phi_rel, 2.0);
    
    const k_bridge = kf * bridgeStrength * (kp / kf - 1) * phi;
    
    return k_bridge;
  }

  percolationThreshold() {
    const df = this.fractalDimension();
    return 0.16 * (3 - df);
  }

  fractalConductivityModel() {
    const { kf, kp, phi, phi_c } = this;
    const df = this.fractalDimension();
    
    if (phi <= phi_c) {
      return kf;
    }
    
    const phi_perc = this.percolationThreshold();
    const phi_eff = Math.max(0, phi - phi_perc);
    
    const t = 2.0;
    const k_fractal = kf * Math.pow(phi_eff / (1 - phi_perc), t) * (kp / kf);
    
    return k_fractal;
  }

  effectiveMediumCorrection() {
    const { kf, kp, phi } = this;
    const k_bridge = this.thermalBridgingEffect();
    const k_fractal = this.fractalConductivityModel();
    
    const w_bridge = 0.6;
    const w_fractal = 0.4;
    
    return w_bridge * k_bridge + w_fractal * k_fractal;
  }

  getAggregationDegree() {
    const { phi, phi_c } = this;
    
    if (phi <= phi_c) {
      return 0;
    }
    
    const phi_rel = (phi - phi_c) / (0.3 - phi_c);
    return Math.min(100, phi_rel * 100);
  }

  isAgglomerated() {
    return this.phi > this.phi_c;
  }
}

class UnifiedThermalFramework {
  constructor(params) {
    const {
      volumeFraction = 0.02,
      particleShape = 'sphere',
      particleMaterial = 'Al2O3',
      baseFluid = 'water',
      temperature = 298,
      particleSize = 20e-9
    } = params;
    
    this.phi = Math.max(0, Math.min(0.3, volumeFraction));
    this.particleShape = particleShape;
    this.particleMaterial = particleMaterial;
    this.baseFluid = baseFluid;
    this.T = temperature;
    this.d_particle = particleSize;
    
    this.fluid = MATERIALS[baseFluid] || MATERIALS.water;
    this.particle = PARTICLES[particleMaterial] || PARTICLES.Al2O3;
    this.shapeParams = SHAPE_PARAMS[particleShape] || SHAPE_PARAMS.sphere;
    this.shapeName = SHAPE_NAMES[particleShape] || '未知形状';
    
    this.kf = this.fluid.k;
    this.kp = this.particle.k;
    this.mu_f = this.fluid.mu;
    
    this.emt = new EffectiveMediumTheory(
      this.kf, this.kp, this.phi, this.shapeParams
    );
    
    this.brownian = new BrownianConvection(
      this.kf, this.kp, this.mu_f, this.fluid.rho, this.particle.rho,
      this.fluid.cp, this.particle.cp, this.phi, this.d_particle,
      this.T, this.shapeParams
    );
    
    this.fractal = new FractalAggregation(
      this.kf, this.kp, this.phi, this.d_particle, this.shapeParams
    );
  }

  calculateEMT() {
    return this.emt.getEffectiveConductivity();
  }

  calculateBrownian() {
    return this.brownian.getTotalBrownianContribution();
  }

  calculateFractal() {
    return this.fractal.effectiveMediumCorrection();
  }

  calculateCoupled() {
    const k_emt = this.calculateEMT();
    const k_brownian = this.calculateBrownian();
    const k_fractal = this.calculateFractal();
    
    const w_emt = 0.5;
    const w_brownian = 0.3;
    const w_fractal = 0.2;
    
    let k_eff;
    
    if (this.phi <= 0.05) {
      k_eff = k_emt + k_brownian;
    } else if (this.phi <= 0.15) {
      k_eff = 0.7 * (k_emt + k_brownian) + 0.3 * (k_emt + k_fractal);
    } else {
      k_eff = k_emt + k_fractal;
    }
    
    const k_max = this.kf * (1 + 3 * (this.kp / this.kf - 1) * this.phi * 5);
    return Math.min(k_eff, k_max);
  }

  calculateViscosity() {
    const { mu_f, phi } = this;
    
    const einstein = 1 + 2.5 * phi;
    const batchelor = einstein + 6.2 * phi * phi;
    
    const phi_c = 0.05;
    let mu_agg = batchelor;
    
    if (phi > phi_c) {
      const phi_rel = (phi - phi_c) / (0.3 - phi_c);
      const agg_factor = 1 + 15 * Math.pow(phi_rel, 2.5);
      mu_agg = batchelor * agg_factor;
    }
    
    const shapeCorrection = 1 + 0.5 * (this.shapeParams.aspectRatio - 1) * phi;
    
    return mu_f * mu_agg * shapeCorrection;
  }

  getCompleteResults() {
    const k_emt = this.calculateEMT();
    const k_brownian = this.calculateBrownian();
    const k_fractal = this.calculateFractal();
    const k_eff = this.calculateCoupled();
    const mu_eff = this.calculateViscosity();
    
    const enhancement = (k_eff - this.kf) / this.kf * 100;
    
    return {
      thermalConductivity: k_eff,
      viscosity: mu_eff,
      thermalEnhancement: enhancement,
      baseConductivity: this.kf,
      baseViscosity: this.mu_f,
      emtConductivity: k_emt,
      brownianConductivity: k_brownian,
      fractalConductivity: k_fractal,
      prandtlNumber: (mu_eff * this.fluid.cp) / k_eff,
      shapeFactor: this.shapeParams.shapeFactor,
      shapeName: this.shapeName,
      aspectRatio: this.shapeParams.aspectRatio,
      depolarizationFactor: this.shapeParams.depolarizationFactor,
      fractalDimension: this.shapeParams.fractalDimension,
      isAgglomerated: this.fractal.isAgglomerated(),
      agglomerationDegree: this.fractal.getAggregationDegree(),
      aggregateSize: this.fractal.aggregateSize(),
      aggregationNumber: this.fractal.aggregationNumber(),
      percolationThreshold: this.fractal.percolationThreshold(),
      brownianDiffusion: this.brownian.brownianDiffusionCoefficient(),
      reynoldsNumber: this.brownian.reynoldsNumber(),
      particleMaterialName: this.particleMaterial,
      baseFluidName: this.baseFluid,
      volumeFraction: this.phi,
      temperature: this.T,
      particleSize: this.d_particle
    };
  }
}

function calculateUnifiedProperties(params) {
  const model = new UnifiedThermalFramework(params);
  return model.getCompleteResults();
}

module.exports = {
  UnifiedThermalFramework,
  EffectiveMediumTheory,
  BrownianConvection,
  FractalAggregation,
  calculateUnifiedProperties,
  MATERIALS,
  PARTICLES,
  SHAPE_PARAMS,
  SHAPE_NAMES
};
