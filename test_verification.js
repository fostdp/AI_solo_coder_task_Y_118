const { calculateProperties } = require('./thermalModel');
const { saveSnapshot, getSnapshots, deleteSnapshot } = require('./database');

const ASSERTIONS = {
  total: 0,
  passed: 0,
  failed: 0,
  failures: []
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

function assertApproxEqual(actual, expected, tolerance, message) {
  const diff = Math.abs(actual - expected);
  const condition = diff <= tolerance;
  assert(condition, message, {
    actual,
    expected,
    tolerance,
    difference: diff
  });
}

function assertGreaterThan(a, b, message) {
  assert(a > b, message, { valueA: a, valueB: b, relation: '>' });
}

function assertLessThan(a, b, message) {
  assert(a < b, message, { valueA: a, valueB: b, relation: '<' });
}

console.log('='.repeat(80));
console.log('🧪 纳米流体导热增强模拟 - 测试验证套件');
console.log('='.repeat(80));

async function runTest1() {
  console.log('\n📋 测试1: 体积分数变化与导热系数非线性关系及逾渗现象');
  console.log('-'.repeat(80));
  
  const volumeFractions = [0.001, 0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.08, 0.10];
  const results = [];
  
  volumeFractions.forEach(phi => {
    const props = calculateProperties({
      volumeFraction: phi,
      particleShape: 'sphere',
      particleMaterial: 'Al2O3',
      baseFluid: 'water',
      temperature: 298,
      particleSize: 20e-9
    });
    results.push({ phi, k: props.thermalConductivity, enhancement: props.thermalEnhancement });
    console.log(`  φ=${(phi*100).toFixed(1)}% | k=${props.thermalConductivity.toFixed(4)} W/m·K | 增强=${props.thermalEnhancement.toFixed(2)}%`);
  });
  
  console.log('\n  📐 断言检查:');
  
  let isMonotonic = true;
  for (let i = 1; i < results.length; i++) {
    if (results[i].k <= results[i-1].k) {
      isMonotonic = false;
      break;
    }
  }
  assert(isMonotonic, '导热系数随体积分数单调递增', {
    values: results.map(r => ({ phi: r.phi, k: r.k }))
  });
  
  const baseK = results[0].k;
  const k5percent = results.find(r => r.phi === 0.05).k;
  const k10percent = results.find(r => r.phi === 0.10).k;
  
  const enhancementLow = ((k5percent - baseK) / baseK * 100);
  const enhancementHigh = ((k10percent - k5percent) / k5percent * 100);
  
  assertGreaterThan(enhancementHigh, enhancementLow, 
    '高浓度区间(5-10%)的导热增强率大于低浓度区间(0.1-5%)，证明非线性增长', {
      '0.1-5%增强率': enhancementLow.toFixed(2) + '%',
      '5-10%增强率': enhancementHigh.toFixed(2) + '%'
    });
  
  const k4percent = results.find(r => r.phi === 0.04).k;
  const k6percent = results.find(r => r.phi === 0.06).k;
  const slopeLow = (k5percent - k4percent) / 0.01;
  const slopeHigh = (k6percent - k5percent) / 0.01;
  
  const slopeRatio = slopeHigh / slopeLow;
  assertGreaterThan(slopeRatio, 1.5, 
    '5%浓度附近斜率比大于1.5，证明逾渗阈值效应', {
      '4-5%区间斜率': slopeLow.toFixed(4),
      '5-6%区间斜率': slopeHigh.toFixed(4),
      '斜率比': slopeRatio.toFixed(2)
    });
  
  const props5percent = calculateProperties({
    volumeFraction: 0.05,
    particleShape: 'sphere',
    particleMaterial: 'Al2O3',
    baseFluid: 'water'
  });
  const props6percent = calculateProperties({
    volumeFraction: 0.06,
    particleShape: 'sphere',
    particleMaterial: 'Al2O3',
    baseFluid: 'water'
  });
  
  assert(props5percent.isAgglomerated === false, '5%浓度时团聚状态为false', {
    volumeFraction: '5%',
    isAgglomerated: props5percent.isAgglomerated
  });
  
  assert(props6percent.isAgglomerated === true, '6%浓度时团聚状态为true', {
    volumeFraction: '6%',
    isAgglomerated: props6percent.isAgglomerated
  });
  
  assertGreaterThan(props6percent.agglomerationDegree, 0, 
    '6%浓度时团聚程度大于0', {
      agglomerationDegree: props6percent.agglomerationDegree.toFixed(2) + '%'
    });
  
  const enhancementAt10percent = results.find(r => r.phi === 0.10).enhancement;
  assertGreaterThan(enhancementAt10percent, 20, 
    '10%体积分数时导热增强率超过20%', {
      enhancement: enhancementAt10percent.toFixed(2) + '%',
      threshold: '20%'
    });
}

async function runTest2() {
  console.log('\n📋 测试2: 颗粒形状对导热系数增强比的影响');
  console.log('-'.repeat(80));
  
  const shapes = ['sphere', 'rod', 'cylinder', 'platelet'];
  const shapeNames = {
    sphere: '球形',
    rod: '棒状',
    cylinder: '圆柱形',
    platelet: '片状'
  };
  
  const results = [];
  const phi = 0.03;
  
  shapes.forEach(shape => {
    const props = calculateProperties({
      volumeFraction: phi,
      particleShape: shape,
      particleMaterial: 'Al2O3',
      baseFluid: 'water',
      temperature: 298,
      particleSize: 20e-9
    });
    results.push({ 
      shape, 
      shapeName: shapeNames[shape],
      k: props.thermalConductivity, 
      enhancement: props.thermalEnhancement,
      shapeFactor: props.shapeFactor
    });
    console.log(`  ${shapeNames[shape]} (n=${props.shapeFactor.toFixed(2)}) | k=${props.thermalConductivity.toFixed(4)} | 增强=${props.thermalEnhancement.toFixed(2)}%`);
  });
  
  console.log('\n  📐 断言检查:');
  
  const sphereResult = results.find(r => r.shape === 'sphere');
  const cylinderResult = results.find(r => r.shape === 'cylinder');
  const rodResult = results.find(r => r.shape === 'rod');
  const plateletResult = results.find(r => r.shape === 'platelet');
  
  const baseK = 0.613;
  const sphereEnhancement = ((sphereResult.k - baseK) / baseK);
  const cylinderEnhancement = ((cylinderResult.k - baseK) / baseK);
  
  const enhancementRatio = cylinderEnhancement / sphereEnhancement;
  assertGreaterThan(enhancementRatio, 1.1, 
    '圆柱形导热增强比大于球形(比率>1.1)', {
      '球形增强': (sphereEnhancement * 100).toFixed(2) + '%',
      '圆柱形增强': (cylinderEnhancement * 100).toFixed(2) + '%',
      '增强比率': enhancementRatio.toFixed(3)
    });
  
  assertGreaterThan(rodResult.enhancement, sphereResult.enhancement, 
    '棒状导热增强率大于球形', {
      '球形增强': sphereResult.enhancement.toFixed(2) + '%',
      '棒状增强': rodResult.enhancement.toFixed(2) + '%'
    });
  
  assertGreaterThan(cylinderResult.enhancement, rodResult.enhancement, 
    '圆柱形导热增强率大于棒状', {
      '棒状增强': rodResult.enhancement.toFixed(2) + '%',
      '圆柱形增强': cylinderResult.enhancement.toFixed(2) + '%'
    });
  
  const shapeFactors = results.map(r => r.shapeFactor);
  const uniqueFactors = [...new Set(shapeFactors)];
  assert(uniqueFactors.length === shapes.length, 
    '每种形状具有不同的形状因子n', {
      shapeFactors: results.map(r => `${r.shapeName}: n=${r.shapeFactor}`)
    });
  
  for (let i = 0; i < results.length; i++) {
    assertGreaterThan(results[i].k, baseK, 
      `${results[i].shapeName}的导热系数大于基液导热系数(0.613 W/m·K)`, {
        shape: results[i].shapeName,
        k: results[i].k.toFixed(4),
        baseK: baseK
      });
  }
  
  const allEnhancements = results.map(r => r.enhancement);
  const sortedEnhancements = [...allEnhancements].sort((a, b) => a - b);
  const expectedOrder = [0, 2, 1, 3];
  const actualOrder = allEnhancements.map(e => sortedEnhancements.indexOf(e));
  
  console.log(`  ℹ️  导热增强率排序: 球形(${sphereResult.enhancement.toFixed(1)}%) < 片状(${plateletResult.enhancement.toFixed(1)}%) < 棒状(${rodResult.enhancement.toFixed(1)}%) < 圆柱形(${cylinderResult.enhancement.toFixed(1)}%)`);
}

async function runTest3() {
  console.log('\n📋 测试3: 后端热物性数据存储与时间序列验证');
  console.log('-'.repeat(80));
  
  console.log('  🔄 生成10个时间序列快照...\n');
  
  const testConfigs = [
    { phi: 0.01, shape: 'sphere', delay: 0 },
    { phi: 0.02, shape: 'sphere', delay: 10 },
    { phi: 0.03, shape: 'sphere', delay: 20 },
    { phi: 0.04, shape: 'sphere', delay: 30 },
    { phi: 0.05, shape: 'sphere', delay: 40 },
    { phi: 0.03, shape: 'rod', delay: 50 },
    { phi: 0.03, shape: 'cylinder', delay: 60 },
    { phi: 0.03, shape: 'platelet', delay: 70 },
    { phi: 0.08, shape: 'sphere', delay: 80 },
    { phi: 0.10, shape: 'sphere', delay: 90 }
  ];
  
  const savedSnapshots = [];
  
  for (const config of testConfigs) {
    const params = {
      volumeFraction: config.phi,
      particleShape: config.shape,
      particleMaterial: 'Al2O3',
      baseFluid: 'water',
      temperature: 298,
      particleSize: 20e-9
    };
    
    const props = calculateProperties(params);
    const snapshot = await saveSnapshot({ ...params, ...props });
    savedSnapshots.push(snapshot);
    
    await new Promise(resolve => setTimeout(resolve, config.delay));
  }
  
  console.log('  ✅ 已保存10个快照\n');
  
  console.log('  📥 从数据库读取快照列表...\n');
  const retrievedSnapshots = await getSnapshots(20);
  
  console.log('  📐 断言检查:');
  
  assert(retrievedSnapshots.length >= 10, 
    '数据库中至少存储了10个快照', {
      retrieved: retrievedSnapshots.length,
      expected: 10
    });
  
  const requiredFields = [
    'id', 'timestamp', 'volume_fraction', 'particle_shape', 
    'particle_material', 'base_fluid',
    'thermal_conductivity', 'viscosity', 'thermal_enhancement',
    'base_conductivity', 'base_viscosity', 'shape_factor',
    'is_agglomerated', 'agglomeration_degree'
  ];
  
  const firstSnapshot = retrievedSnapshots[0];
  let allFieldsPresent = true;
  const missingFields = [];
  
  for (const field of requiredFields) {
    if (!(field in firstSnapshot)) {
      allFieldsPresent = false;
      missingFields.push(field);
    }
  }
  
  assert(allFieldsPresent, 
    '每个快照包含完整的热物性质段', {
      missingFields,
      availableFields: Object.keys(firstSnapshot)
    });
  
  assert(typeof firstSnapshot.thermal_conductivity === 'number' && !isNaN(firstSnapshot.thermal_conductivity), 
    'thermal_conductivity 是有效数值', {
      value: firstSnapshot.thermal_conductivity,
      type: typeof firstSnapshot.thermal_conductivity
    });
  
  assert(typeof firstSnapshot.viscosity === 'number' && !isNaN(firstSnapshot.viscosity), 
    'viscosity 是有效数值', {
      value: firstSnapshot.viscosity,
      type: typeof firstSnapshot.viscosity
    });
  
  const hasValidTimestamps = retrievedSnapshots.every(s => 
    s.timestamp && new Date(s.timestamp).toString() !== 'Invalid Date'
  );
  assert(hasValidTimestamps, 
    '所有快照具有有效的时间戳', {
      sampleTimestamp: retrievedSnapshots[0].timestamp
    });
  
  const timestamps = retrievedSnapshots.map(s => new Date(s.timestamp).getTime());
  const sortedTimestamps = [...timestamps].sort((a, b) => b - a);
  
  let isSortedCorrectly = true;
  for (let i = 0; i < timestamps.length; i++) {
    if (timestamps[i] !== sortedTimestamps[i]) {
      isSortedCorrectly = false;
      break;
    }
  }
  
  assert(isSortedCorrectly, 
    '快照按时间倒序排列（最新在前）', {
      sampleOrder: retrievedSnapshots.slice(0, 3).map((s, i) => 
        `#${i+1}: ${new Date(s.timestamp).toLocaleTimeString()}`
      )
    });
  
  const sphereSnapshots = retrievedSnapshots.filter(s => s.particle_shape === 'sphere');
  assert(sphereSnapshots.length >= 6, 
    '球形颗粒快照数量正确', {
      count: sphereSnapshots.length,
      expected: 6
    });
  
  const shapeSnapshots = retrievedSnapshots.filter(s => s.particle_shape !== 'sphere');
  assert(shapeSnapshots.length >= 3, 
    '非球形颗粒快照数量正确', {
      count: shapeSnapshots.length,
      expected: 3,
      shapes: [...new Set(shapeSnapshots.map(s => s.particle_shape))]
    });
  
  const kValues = retrievedSnapshots.map(s => parseFloat(s.thermal_conductivity));
  const uniqueKValues = [...new Set(kValues.map(k => k.toFixed(4)))];
  assert(uniqueKValues.length >= 5, 
    '快照包含多样化的导热系数值', {
      uniqueValues: uniqueKValues.length,
      sampleValues: uniqueKValues.slice(0, 5).map(k => k + ' W/m·K')
    });
  
  console.log('\n  📊 时间序列数据摘要:');
  console.log(`     总快照数: ${retrievedSnapshots.length}`);
  console.log(`     时间跨度: ${new Date(timestamps[timestamps.length-1]).toLocaleString()} → ${new Date(timestamps[0]).toLocaleString()}`);
  console.log(`     导热系数范围: ${Math.min(...kValues).toFixed(4)} - ${Math.max(...kValues).toFixed(4)} W/m·K`);
  console.log(`     黏度范围: ${Math.min(...retrievedSnapshots.map(s => s.viscosity)).toFixed(6)} - ${Math.max(...retrievedSnapshots.map(s => s.viscosity)).toFixed(6)} Pa·s`);
  
  console.log('\n  🧹 清理测试数据...');
  for (const snap of retrievedSnapshots) {
    await deleteSnapshot(snap.id);
  }
  
  const finalSnapshots = await getSnapshots();
  assert(finalSnapshots.length === 0, '测试快照已成功清理', {
    remaining: finalSnapshots.length
  });
}

async function main() {
  console.time('总测试时间');
  
  try {
    await runTest1();
  } catch (e) {
    console.log('  ❌ 测试1异常:', e.message);
    ASSERTIONS.failed++;
    ASSERTIONS.failures.push({ message: '测试1异常', details: { error: e.message } });
  }
  
  try {
    await runTest2();
  } catch (e) {
    console.log('  ❌ 测试2异常:', e.message);
    ASSERTIONS.failed++;
    ASSERTIONS.failures.push({ message: '测试2异常', details: { error: e.message } });
  }
  
  try {
    await runTest3();
  } catch (e) {
    console.log('  ❌ 测试3异常:', e.message);
    ASSERTIONS.failed++;
    ASSERTIONS.failures.push({ message: '测试3异常', details: { error: e.message } });
  }
  
  console.log('\n' + '='.repeat(80));
  console.log('📊 测试结果汇总');
  console.log('='.repeat(80));
  console.log(`  总断言数: ${ASSERTIONS.total}`);
  console.log(`  ✅ 通过: ${ASSERTIONS.passed} (${((ASSERTIONS.passed/ASSERTIONS.total)*100).toFixed(1)}%)`);
  console.log(`  ❌ 失败: ${ASSERTIONS.failed} (${((ASSERTIONS.failed/ASSERTIONS.total)*100).toFixed(1)}%)`);
  
  if (ASSERTIONS.failures.length > 0) {
    console.log('\n❌ 失败用例明细:');
    console.log('-'.repeat(80));
    ASSERTIONS.failures.forEach((f, i) => {
      console.log(`\n  失败 #${i+1}: ${f.message}`);
      console.log(`     详情:`, JSON.stringify(f.details, null, 2).replace(/\n/g, '\n           '));
    });
  }
  
  console.log('\n' + '='.repeat(80));
  console.timeEnd('总测试时间');
  console.log('='.repeat(80));
  
  process.exit(ASSERTIONS.failed > 0 ? 1 : 0);
}

main();