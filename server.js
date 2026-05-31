const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const { saveSnapshot, getSnapshots, getSnapshotById, deleteSnapshot, getSnapshotStats, saveTimeSeries, getTimeSeriesBySnapshotId } = require('./database');
const { calculateUnifiedProperties, MATERIALS, PARTICLES, SHAPE_PARAMS } = require('./unifiedThermalModel');

const app = express();
const PORT = process.env.PORT || 3002;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/materials', (req, res) => {
  res.json({
    baseFluids: Object.keys(MATERIALS),
    particleMaterials: Object.keys(PARTICLES),
    shapes: Object.keys(SHAPE_PARAMS)
  });
});

app.post('/api/calculate', (req, res) => {
  try {
    const properties = calculateUnifiedProperties(req.body);
    res.json(properties);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/snapshots', async (req, res) => {
  try {
    const properties = calculateUnifiedProperties(req.body);
    const snapshot = await saveSnapshot({
      ...req.body,
      ...properties
    });
    res.json(snapshot);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/snapshots', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const snapshots = await getSnapshots(limit);
    res.json(snapshots);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/snapshots/:id', async (req, res) => {
  try {
    const snapshot = await getSnapshotById(req.params.id);
    if (snapshot) {
      res.json(snapshot);
    } else {
      res.status(404).json({ error: 'Snapshot not found' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/snapshots/:id', async (req, res) => {
  try {
    const result = await deleteSnapshot(req.params.id);
    if (result.deleted) {
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'Snapshot not found' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/snapshots/stats', async (req, res) => {
  try {
    const stats = await getSnapshotStats();
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/snapshots/:id/timeseries', async (req, res) => {
  try {
    const snapshotId = req.params.id;
    const { timeSeries } = req.body;
    
    if (!timeSeries || !Array.isArray(timeSeries)) {
      return res.status(400).json({ error: 'timeSeries must be an array' });
    }
    
    const result = await saveTimeSeries(snapshotId, timeSeries);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/snapshots/:id/timeseries', async (req, res) => {
  try {
    const snapshotId = req.params.id;
    const timeSeries = await getTimeSeriesBySnapshotId(snapshotId);
    res.json(timeSeries);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/timeseries/generate', (req, res) => {
  try {
    const { duration = 60, interval = 1, baseParams } = req.body;
    const timeSeries = [];
    
    for (let t = 0; t <= duration; t += interval) {
      const tempVariation = Math.sin(t * 0.1) * 5;
      const temp = (baseParams.temperature || 298) + tempVariation;
      
      const params = {
        ...baseParams,
        temperature: temp
      };
      
      const properties = calculateUnifiedProperties(params);
      
      timeSeries.push({
        time: t,
        thermalConductivity: properties.thermalConductivity,
        viscosity: properties.viscosity,
        temperature: temp
      });
    }
    
    res.json(timeSeries);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`纳米流体导热增强模拟服务器运行在 http://localhost:${PORT}`);
});