import { createClient } from '@sanity/client';

const sanity = createClient({
  projectId: process.env['SANITY_PROJECT_ID']!,
  dataset: process.env['SANITY_DATASET'] || 'production',
  apiVersion: '2024-01-01',
  token: process.env['SANITY_WRITE_TOKEN'], // Token con permisos de escritura en Sanity
  useCdn: false
});

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { userId, email, subscription } = req.body;

  if (!subscription?.endpoint) {
    return res.status(400).json({ error: 'Suscripción inválida' });
  }

  // Guarda o actualiza la suscripción en Sanity usando el endpoint como ID determinista
  const docId = `pushSub-${Buffer.from(subscription.endpoint).toString('base64url').slice(0, 32)}`;

  await sanity.createOrReplace({
    _id: docId,
    _type: 'pushSubscription',
    userId,
    email,
    subscription: JSON.stringify(subscription),
    updatedAt: new Date().toISOString()
  });

  return res.status(200).json({ ok: true });
}