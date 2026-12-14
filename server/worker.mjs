// Cloudflare Workers (with Static Assets) entrypoint
// Routes /api/* to the shared API handler and serves ./public for everything else.

import { onRequest } from '../functions/api/[[path]].js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      return onRequest({ request, env, ctx });
    }
    return env.ASSETS.fetch(request);
  },
};
