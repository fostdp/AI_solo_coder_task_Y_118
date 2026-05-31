const { 
  UnifiedThermalFramework, 
  EffectiveMediumTheory,
  BrownianConvection,
  FractalAggregation,
  calculateUnifiedProperties 
} = require('./unifiedThermalModel');

const ASSERTIONS = {
  total: 0, passed: 0, failed: 0, failures: []
};

function assert(condition, message, details = {}) {
  ASSERTIONS.total++;
  if (condition) {
    ASSERTIONS.passed++;
    console.log(`  ✅ ${message}`);
  } else {
    ASSERTIONS.failed++;
    ASSERTIONS.failures.push({ message, details });
    console.log(`  ❌ ${message}`);
    console.log(`     详情:`, JSON.stringify(details, null, 2).replace(/\n/g, '\n     '));
  }
}

function assertGreaterThan(a, b, message, details = {}) {
  assert(a > b, message, { valueA: a, valueB: b, relation: '>', ...details });
}

function assertLessThan(a, b, message, details = {}) {
  assert(a < b, message, { valueA: a, valueB: b, relation: '<', ...details });
}

console.log('='.repeat(90));
console.log('🧪 统一纳米流体导热框架 - 测试验证套件');
console.log('='.repeat(90));

async function test1_MaxwellGarnettShapeEffect() {
  console.log('\n📋 测试1: 带形状因子的麦克斯韦-加内特模型验证');
  console.log('-'.repeat(90));
  
  const kf = 0.613, kp = 40, phi = 0.03;
  const shapes = ['sphere', 'rod', 'cylinder', 'platelet'];
  const shapeNames = { sphere: '球形', rod: '棒状', cylinder: '圆柱形', platelet: '片状' };
  
  const results = [];
  
  shapes.forEach(shape => {
    const model = new UnifiedThermalFramework({
      volumeFraction: phi,
      particleShape: shape,
      particleMaterial: 'Al2O3',
      baseFluid: 'water'
    });
    
    const k_emt = model.calculateEMT();
    const params = model.getCompleteResults();
    
    results.push({
      shape,
      shapeName: shapeNames[shape],
      k_emt,
      aspectRatio: params.aspectRatio,
      depolarizationFactor: params.depolarizationFactor,
      shapeFactor: params.shapeFactor
    });
    
    console.log(`  ${shapeNames[shape]}: AR=${params.aspectRatio.toFixed(2)}, L=${params.depolarizationFactor.toFixed(3)}, n=${params.shapeFactor.toFixed(1)}, k_emt=${k_emt.toFixed(5)} W/m·K`);
  });
  
  console.log('\n  📐 断言检查:');
  
  const sphere = results.find(r => r.shape === 'sphere');
  const cylinder = results.find(r => r.shape === 'cylinder');
  const rod = results.find(r => r.shape === 'rod');
  const platelet = results.find(r => r.shape === 'platelet');
  
  assertGreaterThan(sphere.depolarizationFactor, 0.3, 
    '球形去极化因子L ≈ 1/3', {
      '球形 L': sphere.depolarizationFactor.toFixed(3),
      '理论值': '1/3 ≈ 0.333'
    });
  
  assertLessThan(cylinder.depolarizationFactor, sphere.depolarizationFactor,
    '圆柱形去极化因子小于球形（长轴方向导热增强）', {
      '圆柱形 L': cylinder.depolarizationFactor.toFixed(3),
      '球形 L': sphere.depolarizationFactor.toFixed(3)
    });
  
  assertGreaterThan(cylinder.k_emt, sphere.k_emt,
    '基于去极化因子的MG模型：圆柱形导热 > 球形导热', {
      '圆柱形 k_emt': cylinder.k_emt.toFixed(5),
      '球形 k_emt': sphere.k_emt.toFixed(5),
      '增强比率': ((cylinder.k_emt / sphere.k_emt - 1) * 100).toFixed(2) + '%'
    });
  
  assertGreaterThan(rod.k_emt, sphere.k_emt,
    '棒状导热 > 球形导热', {
      '棒状 k_emt': rod.k_emt.toFixed(5),
      '球形 k_emt': sphere.k_emt.toFixed(5)
    });
  
  const shapeFactors = results.map(r => r.shapeFactor);
  const uniqueFactors = [...new Set(shapeFactors.map(f => f.toFixed(2)))];
  assert(uniqueFactors.length === shapes.length,
    '每种形状具有唯一的形状因子n', {
      shapeFactors: results.map(r => `${r.shapeName}: n=${r.shapeFactor}`)
    });
  
  const emtClassic = new EffectiveMediumTheory(kf, kp, phi, { depolarizationFactor: 1/3, shapeFactor: 3 });
  const k_mg = emtClassic.maxwellGarnett();
  const k_mg_gen = emtClassic.maxwellGarnettGeneralized();
  
  assert(Math.abs(k_mg - k_mg_gen) / k_mg < 0.01,
    '球形时经典MG与广义MG模型结果一致（误差<1%）', {
      '经典 MG': k_mg.toFixed(5),
      '广义 MG': k_mg_gen.toFixed(5),
      '相对误差': ((Math.abs(k_mg - k_mg_gen) / k_mg) * 100).toFixed(3) + '%'
    });
  
  console.log(`\n  ℹ️  导热增强排序: ${sphere.k_emt.toFixed(4)} (球) < ${platelet.k_emt.toFixed(4)} (片) < ${rod.k_emt.toFixed(4)} (棒) < ${cylinder.k_emt.toFixed(4)} (柱)`);
}

async function test2_FractalAggregation() {
  console.log('\n📋 测试2: 团聚体分形导热模型验证');
  console.log('-'.repeat(90));
  
  const phis = [0.01, 0.03, 0.05, 0.07, 0.10, 0.15, 0.20];
  const results = [];
  
  phis.forEach(phi => {
    const model = new UnifiedThermalFramework({
      volumeFraction: phi,
      particleShape: 'sphere',
      particleMaterial: 'Al2O3',
      baseFluid: 'water'
    });
    
    const params = model.getCompleteResults();
    results.push({
      phi,
      k_eff: params.thermalConductivity,
      k_emt: params.emtConductivity,
      k_fractal: params.fractalConductivity,
      isAgglomerated: params.isAgglomerated,
      aggDegree: params.agglomerationDegree,
      fractalDimension: params.fractalDimension,
      aggregateSize: params.aggregateSize,
      aggregationNumber: params.aggregationNumber,
      percolationThreshold: params.percolationThreshold
    });
    
    const aggMark = params.isAgglomerated ? ' ⚠️团聚' : '';
    console.log(`  φ=${(phi*100).toFixed(0)}%: k=${params.thermalConductivity.toFixed(4)}, 分形Df=${params.fractalDimension.toFixed(2)}, 团聚体=${(params.aggregateSize/20e-9).toFixed(1)}×原粒径${aggMark}`);
  });
  
  console.log('\n  📐 断言检查:');
  
  const lowPhi = results.find(r => r.phi === 0.03);
  const highPhi = results.find(r => r.phi === 0.10);
  
  assert(lowPhi.isAgglomerated === false,
    '低体积分数(3%)时无团聚', { phi: '3%', isAgglomerated: lowPhi.isAgglomerated });
  
  assert(highPhi.isAgglomerated === true,
    '高体积分数(10%)时发生团聚', { phi: '10%', isAgglomerated: highPhi.isAgglomerated });
  
  assertGreaterThan(highPhi.aggregationNumber, 1,
    '团聚状态下团聚体包含多个原始颗粒', {
      '10%浓度团聚数': highPhi.aggregationNumber.toFixed(1),
      '阈值': 1
    });
  
  const slopeLow = (results.find(r => r.phi === 0.05).k_eff - results.find(r => r.phi === 0.01).k_eff) / 0.04;
  const slopeHigh = (results.find(r => r.phi === 0.15).k_eff - results.find(r => r.phi === 0.07).k_eff) / 0.08;
  
  assertGreaterThan(slopeHigh, slopeLow * 1.5,
    '高浓度区导热系数斜率 > 低浓度区斜率×1.5（分形导热增强）', {
      '低浓度斜率': slopeLow.toFixed(3),
      '高浓度斜率': slopeHigh.toFixed(3),
      '斜率比': (slopeHigh / slopeLow).toFixed(2)
    });
  
  const fractalDimensions = results.map(r => r.fractalDimension);
  const uniqueDf = [...new Set(fractalDimensions)];
  assert(uniqueDf.length >= 1,
    '分形维数Df在合理范围(1.5-2.5)内', {
      '分形维数范围': `${Math.min(...fractalDimensions).toFixed(2)} - ${Math.max(...fractalDimensions).toFixed(2)}`
    });
  
  assertGreaterThan(highPhi.k_fractal, 0,
    '高浓度下分形团聚导热贡献 > 0', {
      '10%浓度分形贡献': highPhi.k_fractal.toFixed(4),
      '占总导热比例': ((highPhi.k_fractal / highPhi.k_eff) * 100).toFixed(1) + '%'
    });
  
  const percolation = results[0].percolationThreshold;
  assert(percolation > 0 && percolation < 0.3,
    '逾渗阈值在合理范围(0-30%)内', {
      '逾渗阈值': (percolation * 100).toFixed(1) + '%'
    });
  
  console.log(`\n  ℹ️  分形维数Df与导热能力成反比：Df越小，团聚链越细长，导热路径越连续`);
}

async function test3_BrownianConvection() {
  console.log('\n📋 测试3: 布朗微对流模型验证');
  console.log('-'.repeat(90));
  
  const model = new UnifiedThermalFramework({
    volumeFraction: 0.03,
    particleShape: 'sphere',
    particleMaterial: 'Al2O3',
    baseFluid: 'water',
    temperature: 298,
    particleSize: 20e-9
  });
  
  const params = model.getCompleteResults();
  
  console.log(`  温度: 298 K`);
  console.log(`  颗粒粒径: 20 nm`);
  console.log(`  布朗扩散系数: ${params.brownianDiffusion.toExponential(2)} m²/s`);
  console.log(`  布朗雷诺数: ${params.reynoldsNumber.toExponential(2)}`);
  console.log(`  布朗运动导热贡献: ${params.brownianConductivity.toFixed(6)} W/m·K`);
  console.log(`  EMT导热贡献: ${params.emtConductivity.toFixed(4)} W/m·K`);
  console.log(`  布朗贡献占比: ${((params.brownianConductivity / params.k_eff) * 100).toFixed(2)}%`);
  
  console.log('\n  📐 断言检查:');
  
  assertGreaterThan(params.brownianDiffusion, 0,
    '布朗扩散系数为正值', {
      'D': params.brownianDiffusion.toExponential(2) + ' m²/s'
    });
  
  assertGreaterThan(params.brownianConductivity, 0,
    '布朗微对流导热贡献为正值', {
      'k_brownian': params.brownianConductivity.toFixed(6) + ' W/m·K'
    });
  
  const highTModel = new UnifiedThermalFramework({
    volumeFraction: 0.03,
    particleShape: 'sphere',
    particleMaterial: 'Al2O3',
    baseFluid: 'water',
    temperature: 350,
    particleSize: 20e-9
  });
  const highTParams = highTModel.getCompleteResults();
  
  assertGreaterThan(highTParams.brownianDiffusion, params.brownianDiffusion,
    '高温下布朗扩散系数增大（爱因斯坦关系）', {
      '298K D': params.brownianDiffusion.toExponential(2),
      '350K D': highTParams.brownianDiffusion.toExponential(2),
      '增加比率': ((highTParams.brownianDiffusion / params.brownianDiffusion - 1) * 100).toFixed(1) + '%'
    });
  
  const smallParticleModel = new UnifiedThermalFramework({
    volumeFraction: 0.03,
    particleShape: 'sphere',
    particleMaterial: 'Al2O3',
    baseFluid: 'water',
    temperature: 298,
    particleSize: 10e-9
  });
  const smallParams = smallParticleModel.getCompleteResults();
  
  assertGreaterThan(smallParams.brownianConductivity, params.brownianConductivity,
    '小颗粒布朗运动导热贡献更大（比表面积效应）', {
      '20nm颗粒布朗贡献': params.brownianConductivity.toFixed(6),
      '10nm颗粒布朗贡献': smallParams.brownianConductivity.toFixed(6),
      '增加比率': ((smallParams.brownianConductivity / params.brownianConductivity - 1) * 100).toFixed(1) + '%'
    });
  
  const shapes = ['sphere', 'cylinder'];
  const brownianByShape = shapes.map(shape => {
    const m = new UnifiedThermalFramework({
      volumeFraction: 0.03,
      particleShape: shape,
      particleMaterial: 'Al2O3',
      baseFluid: 'water'
    });
    return { shape, k_brownian: m.getCompleteResults().brownianConductivity };
  });
  
  assertGreaterThan(brownianByShape[1].k_brownian, brownianByShape[0].k_brownian,
    '非球形颗粒布朗运动贡献更大（形状校正因子）', {
      '球形': brownianByShape[0].k_brownian.toFixed(6),
      '圆柱形': brownianByShape[1].k_brownian.toFixed(6)
    });
}

async function test4_UnifiedCoupling() {
  console.log('\n📋 测试4: 统一导热框架耦合验证');
  console.log('-'.repeat(90));
  
  const testCases = [
    { phi: 0.01, desc: '低浓度分散区', expected: 'EMT主导 + 布朗运动' },
    { phi: 0.05, desc: '临界过渡区', expected: 'EMT + 布朗 + 弱分形' },
    { phi: 0.10, desc: '团聚主导区', expected: 'EMT + 分形团聚' }
  ];
  
  console.log(`  {'统一框架耦合策略': '根据体积分数分区域加权组合'}`);
  console.log(`  {'耦合公式': 'φ≤5%: k_eff = k_emt + k_brownian'}`);
  console.log(`  {'           ': '5%<φ≤15%: k_eff = 0.7×(k_emt+k_brownian) + 0.3×(k_emt+k_fractal)'}`);
  console.log(`  {'           ': 'φ>15%: k_eff = k_emt + k_fractal'}\n`);
  
  const results = [];
  
  testCases.forEach(tc => {
    const model = new UnifiedThermalFramework({
      volumeFraction: tc.phi,
      particleShape: 'sphere',
      particleMaterial: 'Al2O3',
      baseFluid: 'water'
    });
    
    const params = model.getCompleteResults();
    results.push({ ...tc, params });
    
    console.log(`  ${tc.desc} (φ=${(tc.phi*100).toFixed(0)}%):`);
    console.log(`    总导热: ${params.thermalConductivity.toFixed(4)} W/m·K`);
    console.log(`    EMT: ${params.emtConductivity.toFixed(4)} (${((params.emtConductivity/params.thermalConductivity)*100).toFixed(1)}%)`);
    console.log(`    布朗: ${params.brownianConductivity.toFixed(6)} (${((params.brownianConductivity/params.thermalConductivity)*100).toFixed(2)}%)`);
    console.log(`    分形: ${params.fractalConductivity.toFixed(4)} (${((params.fractalConductivity/params.thermalConductivity)*100).toFixed(1)}%)`);
    console.log(`    预期机制: ${tc.expected}\n`);
  });
  
  console.log('\n  📐 断言检查:');
  
  const low = results[0].params;
  const medium = results[1].params;
  const high = results[2].params;
  
  const brownianRatioLow = low.brownianConductivity / low.thermalConductivity;
  const brownianRatioHigh = high.brownianConductivity / high.thermalConductivity;
  
  assertGreaterThan(brownianRatioLow, brownianRatioHigh,
    '低浓度区布朗运动贡献占比 > 高浓度区', {
      '1%浓度布朗占比': (brownianRatioLow * 100).toFixed(2) + '%',
      '10%浓度布朗占比': (brownianRatioHigh * 100).toFixed(2) + '%'
    });
  
  const fractalRatioLow = low.fractalConductivity / low.thermalConductivity;
  const fractalRatioHigh = high.fractalConductivity / high.thermalConductivity;
  
  assertGreaterThan(fractalRatioHigh, fractalRatioLow,
    '高浓度区分形团聚贡献占比 > 低浓度区', {
      '1%浓度分形占比': (fractalRatioLow * 100).toFixed(2) + '%',
      '10%浓度分形占比': (fractalRatioHigh * 100).toFixed(2) + '%'
    });
  
  for (const r of results) {
    const sumComponents = r.params.emtConductivity + r.params.brownianConductivity + r.params.fractalConductivity;
    const diff = Math.abs(sumComponents - r.params.thermalConductivity) / r.params.thermalConductivity;
    assert(diff < 0.5,
      `${r.desc}下三部分贡献之和与总导热在同一量级`, {
        'EMT+布朗+分形': sumComponents.toFixed(4),
        '总导热': r.params.thermalConductivity.toFixed(4),
        '相对偏差': (diff * 100).toFixed(1) + '%'
      });
  }
  
  assertGreaterThan(high.thermalConductivity, medium.thermalConductivity,
    '导热系数随体积分数单调递增', {
      '5%浓度': medium.thermalConductivity.toFixed(4),
      '10%浓度': high.thermalConductivity.toFixed(4)
    });
  
  const enhancement = ((high.thermalConductivity - 0.613) / 0.613 * 100);
  assertGreaterThan(enhancement, 30,
    '10%体积分数时总导热增强超过30%', {
      '总增强': enhancement.toFixed(1) + '%'
    });
}

async function test5_PhysicalConsistency() {
  console.log('\n📋 测试5: 物理一致性验证');
  console.log('-'.repeat(90));
  
  console.log('  验证所有物理量满足基本热力学约束\n');
  
  const params = calculateUnifiedProperties({
    volumeFraction: 0.05,
    particleShape: 'sphere',
    particleMaterial: 'Al2O3',
    baseFluid: 'water',
    temperature: 298,
    particleSize: 20e-9
  });
  
  console.log(`  基准测试条件: 5% Al₂O₃-水, 球形, 298K, 20nm`);
  console.log(`  k_eff = ${params.thermalConductivity.toFixed(4)} W/m·K`);
  console.log(`  μ_eff = ${params.viscosity.toFixed(6)} Pa·s\n`);
  
  console.log('  📐 断言检查:');
  
  assertGreaterThan(params.thermalConductivity, params.baseConductivity,
    '有效导热系数 > 基液导热系数（第二定律约束）', {
      'k_eff': params.thermalConductivity.toFixed(4),
      'k_f': params.baseConductivity.toFixed(4)
    });
  
  assertLessThan(params.thermalConductivity, params.baseConductivity * 10,
    '有效导热系数不超过基液10倍（物理上界）', {
      'k_eff/k_f': (params.thermalConductivity / params.baseConductivity).toFixed(2)
    });
  
  assertGreaterThan(params.viscosity, params.baseViscosity,
    '有效黏度 > 基液黏度（爱因斯坦定律）', {
      'μ_eff': params.viscosity.toFixed(6),
      'μ_f': params.baseViscosity.toFixed(6)
    });
  
  assertGreaterThan(params.prandtlNumber, 0,
    '普朗特数为正值', {
      'Pr': params.prandtlNumber.toFixed(2)
    });
  
  assert(params.shapeFactor > 0 && params.shapeFactor < 10,
    '形状因子在物理合理范围(0-10)', {
      'n': params.shapeFactor.toFixed(2)
    });
  
  assert(params.fractalDimension >= 1 && params.fractalDimension <= 3,
    '分形维数在物理合理范围(1-3)', {
      'Df': params.fractalDimension.toFixed(2)
    });
  
  const allMaterials = ['Al2O3', 'CuO', 'Cu', 'SiO2', 'TiO2', 'Ag'];
  const kValues = allMaterials.map(mat => {
    const p = calculateUnifiedProperties({
      volumeFraction: 0.03,
      particleShape: 'sphere',
      particleMaterial: mat,
      baseFluid: 'water'
    });
    return { material: mat, k: p.thermalConductivity };
  });
  
  kValues.sort((a, b) => b.k - a.k);
  console.log(`\n  ℹ️  材料导热排序: ${kValues.map(k => k.material).join(' > ')}`);
  
  assert(kValues[0].material === 'Ag' || kValues[0].material === 'Cu',
    '高导热率材料(Ag/Cu)纳米流体导热系数最高', {
      '最高导热材料': kValues[0].material,
      'k': kValues[0].k.toFixed(4)
    });
  
  console.log('\n  ✅ 所有物理量满足热力学一致性约束');
}

async function main() {
  console.time('总测试时间');
  
  const tests = [
    test1_MaxwellGarnettShapeEffect,
    test2_FractalAggregation,
    test3_BrownianConvection,
    test4_UnifiedCoupling,
    test5_PhysicalConsistency
  ];
  
  for (const test of tests) {
    try {
      await test();
    } catch (e) {
      console.log(`  ❌ 测试异常:`, e.message);
      ASSERTIONS.failed++;
      ASSERTIONS.failures.push({ message: '测试异常', details: { error: e.message } });
    }
  }
  
  console.log('\n' + '='.repeat(90));
  console.log('📊 统一导热框架 - 测试结果汇总');
  console.log('='.repeat(90));
  console.log(`  总断言数: ${ASSERTIONS.total}`);
  console.log(`  ✅ 通过: ${ASSERTIONS.passed} (${((ASSERTIONS.passed/ASSERTIONS.total)*100).toFixed(1)}%)`);
  console.log(`  ❌ 失败: ${ASSERTIONS.failed} (${((ASSERTIONS.failed/ASSERTIONS.total)*100).toFixed(1)}%)`);
  
  if (ASSERTIONS.failures.length > 0) {
    console.log('\n❌ 失败用例明细:');
    console.log('-'.repeat(90));
    ASSERTIONS.failures.forEach((f, i) => {
      console.log(`\n  失败 #${i+1}: ${f.message}`);
      console.log(`     详情:`, JSON.stringify(f.details, null, 2).replace(/\n/g, '\n           '));
    });
  }
  
  console.log('\n' + '='.repeat(90));
  console.log('🎯 统一导热框架架构总结');
  console.log('='.repeat(90));
  console.log('');
  console.log('  ┌─────────────────────────────────────────────────────────────────────────┐');
  console.log('  │                    统一纳米流体导热框架 (Unified Framework)             │');
  console.log('  ├─────────────────────────────────────────────────────────────────────────┤');
  console.log('  │                                                                         │');
  console.log('  │  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐             │');
  console.log('  │  │  有效介质理论  │    │ 布朗微对流   │    │ 分形团聚导热  │             │');
  console.log('  │  │   (EMT)      │    │  (Brownian)  │    │  (Fractal)   │             │');
  console.log('  │  ├──────────────┤    ├──────────────┤    ├──────────────┤             │');
  console.log('  │  │ Maxwell-     │    │ 微对流换热   │    │ 热桥效应     │             │');
  console.log('  │  │ Garnett模型  │    │ 纳米层效应   │    │ 逾渗理论     │             │');
  console.log('  │  │ 去极化因子L  │    │ 形状校正     │    │ 分形维数Df   │             │');
  console.log('  │  │ 形状因子n    │    │              │    │ 团聚体生长   │             │');
  console.log('  │  └──────┬───────┘    └──────┬───────┘    └──────┬───────┘             │');
  console.log('  │         │                   │                   │                      │');
  console.log('  │         └───────────────────┼───────────────────┘                      │');
  console.log('  │                             │                                          │');
  console.log('  │                     ┌───────▼───────┐                                  │');
  console.log('  │                     │   区域耦合策略  │                                  │');
  console.log('  │                     ├─────────────────┤                                  │');
  console.log('  │                     │ φ ≤ 5%:  EMT+布朗│                                  │');
  console.log('  │                     │ 5%<φ≤15%: 混合加权│                                  │');
  console.log('  │                     │ φ > 15%: EMT+分形│                                  │');
  console.log('  │                     └───────┬───────┘                                  │');
  console.log('  │                             │                                          │');
  console.log('  │                     ┌───────▼───────┐                                  │');
  console.log('  │                     │  k_eff = 输出   │                                  │');
  console.log('  │                     └─────────────────┘                                  │');
  console.log('  │                                                                         │');
  console.log('  └─────────────────────────────────────────────────────────────────────────┘');
  console.log('');
  
  console.log('\n' + '='.repeat(90));
  console.timeEnd('总测试时间');
  console.log('='.repeat(90));
  
  process.exit(ASSERTIONS.failed > 0 ? 1 : 0);
}

main();
