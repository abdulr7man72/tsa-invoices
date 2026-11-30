// نسخة Cloudflare Pages (رفع يدوي): نفس الـAPI، وباقي الطلبات تروح للملفات الثابتة.
import app from './index.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      if (!env.DB) return Response.json({ error: 'db_not_bound', message: 'Tambahkan binding D1 bernama DB di pengaturan proyek Pages.' }, { status: 500 });
      return app.fetch(request, env, ctx);
    }
    return env.ASSETS.fetch(request);
  },
};
