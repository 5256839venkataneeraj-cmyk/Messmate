import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleExtractRequest } from '../src/server/extractHandler';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await handleExtractRequest(req, res);
}
