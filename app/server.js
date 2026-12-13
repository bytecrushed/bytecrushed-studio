import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  FRONTEND_DIR,
  getStudioConfig,
  logError,
  logInfo
} from '../core/configuration/index.js';
import { stopAllPreviews } from '../core/preview-system/index.js';
import { ensureLayoutPlaceholders } from '../core/placeholder-gallery/index.js';
import {
  ensureCloudflareTunnelOnBoot,
  stopAllHostedSites,
  stopCloudflareTunnel
} from '../core/hosting-manager/index.js';
import { createSiteHostProxy } from './middleware/siteHostProxy.js';
import { createApiRouter } from './routes/api.js';

const app = express();
const config = getStudioConfig();
const PORT = Number(process.env.PORT || config.port || 4100);

// Unified Preview & Staging Host: automatically serves every project at /<slug>/
// Mounted before express.json() so raw request bodies (webhooks, form posts, uploads) stream untouched.
app.use(createSiteHostProxy());

app.use(express.json({ limit: '10mb' }));

// API routes
app.use('/api', createApiRouter());

// Serve built React frontend if available
const distDir = path.join(FRONTEND_DIR, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.status(200).send(
      '<h1>ByteCrushed Studio API Running</h1><p>Frontend is not built yet. Run <code>npm run build:frontend</code> or <code>npm run dev:frontend</code>.</p>'
    );
  });
}

// Global error handler
app.use((err, _req, res, _next) => {
  logError('Unhandled server error', err);
  res.status(500).json({ error: err.message || 'Internal Server Error' });
});

const server = app.listen(PORT, () => {
  logInfo(`ByteCrushed Studio running at http://localhost:${PORT}`);
  ensureCloudflareTunnelOnBoot();
  ensureLayoutPlaceholders()
    .then((result) => {
      if (result.added > 0) {
        logInfo(`Placeholder gallery synced for layouts`, result);
      }
    })
    .catch((err) => logError('Failed to sync layout placeholders', err));
});

function shutdown() {
  stopAllPreviews();
  stopAllHostedSites();
  stopCloudflareTunnel();
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
