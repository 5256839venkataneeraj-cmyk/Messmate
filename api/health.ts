import type { IncomingMessage, ServerResponse } from 'node:http';
import { setCorsHeaders, getApiKey } from '../src/server/extractHandler';

export default function handler(req: IncomingMessage, res: ServerResponse) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  const key = getApiKey();
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.end(
    JSON.stringify({
      status: 'ok',
      uptime: process.uptime(),
      hasKey: Boolean(key),
      provider: 'gemini',
      timestamp: Date.now(),
    })
  );
}
