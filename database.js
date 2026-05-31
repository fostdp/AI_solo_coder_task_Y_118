const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, 'nanofluid.db');

if (fs.existsSync(dbPath)) {
  fs.unlinkSync(dbPath);
  console.log('旧数据库已删除，将创建新数据库');
}

const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    volume_fraction REAL NOT NULL,
    particle_shape TEXT NOT NULL,
    particle_material TEXT NOT NULL,
    base_fluid TEXT NOT NULL,
    temperature REAL NOT NULL,
    particle_size REAL NOT NULL,
    thermal_conductivity REAL NOT NULL,
    base_conductivity REAL NOT NULL,
    emt_conductivity REAL NOT NULL DEFAULT 0,
    brownian_conductivity REAL NOT NULL DEFAULT 0,
    fractal_conductivity REAL NOT NULL DEFAULT 0,
    viscosity REAL NOT NULL,
    base_viscosity REAL NOT NULL,
    thermal_enhancement REAL NOT NULL,
    shape_factor REAL NOT NULL,
    is_agglomerated INTEGER NOT NULL,
    agglomeration_degree REAL NOT NULL,
    prandtl_number REAL NOT NULL,
    reynolds_number REAL NOT NULL,
    fractal_dimension REAL NOT NULL DEFAULT 1.8,
    aspect_ratio REAL NOT NULL DEFAULT 1.0,
    percolation_threshold REAL NOT NULL DEFAULT 0.1,
    aggregate_size REAL NOT NULL DEFAULT 20e-9,
    aggregation_number REAL NOT NULL DEFAULT 1,
    brownian_diffusion REAL NOT NULL DEFAULT 0
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS time_series (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    snapshot_id INTEGER NOT NULL,
    time_point REAL NOT NULL,
    thermal_conductivity REAL NOT NULL,
    viscosity REAL NOT NULL,
    temperature REAL NOT NULL,
    FOREIGN KEY (snapshot_id) REFERENCES snapshots(id) ON DELETE CASCADE
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS parameters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    value TEXT NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  
  db.run(`CREATE INDEX IF NOT EXISTS idx_time_series_snapshot ON time_series(snapshot_id)`);
  
  console.log('统一导热框架数据库表创建完成');
});

function saveSnapshot(data) {
  return new Promise((resolve, reject) => {
    const stmt = db.prepare(`INSERT INTO snapshots 
      (volume_fraction, particle_shape, particle_material, base_fluid, 
       temperature, particle_size,
       thermal_conductivity, base_conductivity,
       emt_conductivity, brownian_conductivity, fractal_conductivity,
       viscosity, base_viscosity, thermal_enhancement,
       shape_factor, is_agglomerated, agglomeration_degree,
       prandtl_number, reynolds_number,
       fractal_dimension, aspect_ratio, percolation_threshold,
       aggregate_size, aggregation_number, brownian_diffusion) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    
    stmt.run(
      data.volumeFraction,
      data.particleShape,
      data.particleMaterial,
      data.baseFluid,
      data.temperature || 298,
      data.particleSize || 20e-9,
      data.thermalConductivity,
      data.baseConductivity,
      data.emtConductivity || 0,
      data.brownianConductivity || 0,
      data.fractalConductivity || 0,
      data.viscosity,
      data.baseViscosity,
      data.thermalEnhancement,
      data.shapeFactor,
      data.isAgglomerated ? 1 : 0,
      data.agglomerationDegree,
      data.prandtlNumber,
      data.reynoldsNumber,
      data.fractalDimension || 1.8,
      data.aspectRatio || 1.0,
      data.percolationThreshold || 0.1,
      data.aggregateSize || 20e-9,
      data.aggregationNumber || 1,
      data.brownianDiffusion || 0,
      function(err) {
        if (err) reject(err);
        else resolve({ 
          id: this.lastID, 
          ...data,
          snapshotId: this.lastID
        });
      }
    );
    stmt.finalize();
  });
}

function getSnapshots(limit = 50) {
  return new Promise((resolve, reject) => {
    db.all(`SELECT * FROM snapshots ORDER BY timestamp DESC LIMIT ?`, 
      [limit], (err, rows) => {
      if (err) reject(err);
      else resolve(rows.map(row => ({
        ...row,
        is_agglomerated: row.is_agglomerated === 1
      })));
    });
  });
}

function getSnapshotById(id) {
  return new Promise((resolve, reject) => {
    db.get(`SELECT * FROM snapshots WHERE id = ?`, [id], (err, row) => {
      if (err) reject(err);
      else if (row) {
        resolve({
          ...row,
          is_agglomerated: row.is_agglomerated === 1
        });
      } else {
        resolve(null);
      }
    });
  });
}

function deleteSnapshot(id) {
  return new Promise((resolve, reject) => {
    db.run(`DELETE FROM snapshots WHERE id = ?`, [id], function(err) {
      if (err) reject(err);
      else resolve({ deleted: this.changes > 0 });
    });
  });
}

function getSnapshotStats() {
  return new Promise((resolve, reject) => {
    db.get(`SELECT 
      COUNT(*) as total_count,
      AVG(thermal_conductivity) as avg_conductivity,
      AVG(viscosity) as avg_viscosity,
      AVG(thermal_enhancement) as avg_enhancement,
      MAX(thermal_conductivity) as max_conductivity,
      MAX(thermal_enhancement) as max_enhancement
      FROM snapshots`, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function saveTimeSeries(snapshotId, timeSeriesData) {
  return new Promise((resolve, reject) => {
    const stmt = db.prepare(`INSERT INTO time_series 
      (snapshot_id, time_point, thermal_conductivity, viscosity, temperature) 
      VALUES (?, ?, ?, ?, ?)`);
    
    db.serialize(() => {
      timeSeriesData.forEach(point => {
        stmt.run(
          snapshotId,
          point.time,
          point.thermalConductivity,
          point.viscosity,
          point.temperature || 298
        );
      });
      stmt.finalize((err) => {
        if (err) reject(err);
        else resolve({ saved: timeSeriesData.length });
      });
    });
  });
}

function getTimeSeriesBySnapshotId(snapshotId) {
  return new Promise((resolve, reject) => {
    db.all(`SELECT * FROM time_series WHERE snapshot_id = ? ORDER BY time_point ASC`, 
      [snapshotId], (err, rows) => {
      if (err) reject(err);
      else resolve(rows.map(row => ({
        time: row.time_point,
        thermalConductivity: row.thermal_conductivity,
        viscosity: row.viscosity,
        temperature: row.temperature
      })));
    });
  });
}

function deleteTimeSeriesBySnapshotId(snapshotId) {
  return new Promise((resolve, reject) => {
    db.run(`DELETE FROM time_series WHERE snapshot_id = ?`, [snapshotId], function(err) {
      if (err) reject(err);
      else resolve({ deleted: this.changes });
    });
  });
}

module.exports = {
  db,
  saveSnapshot,
  getSnapshots,
  getSnapshotById,
  deleteSnapshot,
  getSnapshotStats,
  saveTimeSeries,
  getTimeSeriesBySnapshotId,
  deleteTimeSeriesBySnapshotId
};