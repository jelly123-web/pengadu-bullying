const express = require('express');
const router = express.Router();

// Temp in‑memory store for app settings (replace with DB later)
let appSettings = {
  appName: 'Ruang Aman',
  logoUrl: '/logo.png',
  primaryColor: '#2c4035',
};

router.get('/api/settings', (req, res) => {
  res.json(appSettings);
});

router.post('/api/settings', express.json(), (req, res) => {
  const { appName, logoUrl, primaryColor } = req.body;
  if (appName) appSettings.appName = appName;
  if (logoUrl) appSettings.logoUrl = logoUrl;
  if (primaryColor) appSettings.primaryColor = primaryColor;
  res.json({ success: true, settings: appSettings });
});

module.exports = router;
