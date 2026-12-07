import { createClient } from '@sanity/client';

const sanity = createClient({
  projectId: process.env['SANITY_PROJECT_ID']!,
  dataset: process.env['SANITY_DATASET'] || 'production',
  apiVersion: '2024-01-01',
  token: process.env['SANITY_WRITE_TOKEN'],
  useCdn: false
});

export async function POST(request: Request) {
  try {
    const { userId, email, subscription } = await request.json();

    if (!subscription?.endpoint) {
      return Response.json({ error: 'Suscripción inválida' }, { status: 400 });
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

    return Response.json({ ok: true }, { status: 200 });
  } catch (error: any) {
    console.error('Error en save-subscription:', error);
    return Response.json({ error: error.message || 'Error interno' }, { status: 500 });
  }
}