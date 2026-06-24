import http from 'node:http';
import { buildAnalytics, buildDashboard } from './clinicCalculations.js';

const PORT = Number(process.env.PORT || 3001);

const json = (res, status, payload) =>
  {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(body);
};

const readBody = async (req) => {
  let body = '';
  for await (const chunk of req) body += chunk;
  return body ? JSON.parse(body) : {};
};

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    json(res, 204, {});
    return;
  }

  try {
    if (req.method === 'GET' && req.url === '/api/health') {
      json(res, 200, { ok: true, service: 'clinicq-backend' });
      return;
    }

    if (req.method === 'POST' && req.url === '/api/clinic/dashboard') {
      json(res, 200, buildDashboard(await readBody(req)));
      return;
    }

    if (req.method === 'POST' && req.url === '/api/clinic/analytics') {
      json(res, 200, buildAnalytics(await readBody(req)));
      return;
    }

    json(res, 404, { error: 'Not found' });
  } catch (error) {
    json(res, 500, { error: error.message || 'Backend calculation failed' });
  }
});

server.listen(PORT, () => {
  console.log(`ClinicQ backend running on http://localhost:${PORT}`);
});
