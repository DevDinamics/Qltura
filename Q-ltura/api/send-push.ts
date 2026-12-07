import { createRequire } from 'node:module';
import { createClient } from '@sanity/client';

const require = createRequire(import.meta.url);
const webpush = require('web-push');

const sanity = createClient({
  projectId: process.env['SANITY_PROJECT_ID']!,
  dataset: process.env['SANITY_DATASET'] || 'production',
  apiVersion: '2024-01-01',
  token: process.env['SANITY_WRITE_TOKEN'],
  useCdn: false
});

export async function POST(request: Request) {
  try {
    webpush.setVapidDetails(
      'mailto:soporte@qualtop.com',
      process.env['VAPID_PUBLIC_KEY']!,
      process.env['VAPID_PRIVATE_KEY']!
    );

    const body = await request.json().catch(() => ({}));
    const { title, description } = body;

    const payload = JSON.stringify({
      notification: {
        title: title || 'Nuevo aviso en Q-ltura',
        body: description || 'Tienes un nuevo comunicado disponible.',
        icon: 'assets/icon/ios/192.png',
        badge: 'assets/icon/ios/72.png',
        data: {
          onActionClick: {
            default: { operation: 'openWindow', url: '/avisos' }
          }
        }
      }
    });

    const subs = await sanity.fetch(`*[_type == "pushSubscription"]{ _id, subscription }`);

    const results = await Promise.allSettled(
      subs.map(async (item: any) => {
        try {
          const subObj = JSON.parse(item.subscription);
          await webpush.sendNotification(subObj, payload);
        } catch (err: any) {
          if (err.statusCode === 410 || err.statusCode === 404) {
            await sanity.delete(item._id);
          }
          throw err;
        }
      })
    );

    return Response.json({ sent: results.length }, { status: 200 });
  } catch (error: any) {
    console.error('Error en send-push:', error);
    return Response.json({ error: error.message || 'Error interno' }, { status: 500 });
  }
}