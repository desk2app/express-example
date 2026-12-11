import express from 'express';
import { Desk2App, verifyWebhook } from '@desk2app/sdk';

const app = express();
const d2a = new Desk2App(); // reads DESK2APP_API_KEY

// Replace with your own auth middleware. desk2app only needs a stable user id.
app.use((req, _res, next) => { req.user = { id: 'demo-user', name: 'Demo user' }; next(); });

// The webhook needs the raw body, so register it before express.json()
app.post('/desk2app/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const event = await verifyWebhook(req.body.toString('utf8'), req.get('desk2app-signature'), process.env.DESK2APP_WEBHOOK_SECRET);
    if (event.type === 'approval.decided' && event.data.decision === 'approve') {
      console.log('approved', event.data.approvalId); // send the quote
    }
    res.sendStatus(200);
  } catch {
    res.status(400).send('Invalid signature');
  }
});

app.use(express.json());

app.post('/desk2app/pair', async (req, res) => {
  const link = await d2a.pairing.create({ userId: req.user.id, displayName: req.user.name });
  res.json(link); // { url, code, expiresAt }
});

app.post('/orders', async (req, res) => {
  const order = req.body; // save it in your database first
  await d2a.notifications.send({
    userId: order.ownerId,
    title: `New order #${order.id}`,
    body: `€${order.total} from ${order.customer}`,
    deepLink: `/orders/${order.id}`,
    dedupeKey: `order-${order.id}`,
  });
  res.json({ ok: true });
});

app.post('/quotes/:id/send', async (req, res) => {
  const approval = await d2a.approvals.request({
    userId: req.user.id,
    title: `Send quote ${req.params.id}?`,
    body: '€1,250 excl. VAT to Acme BV',
    deepLink: `/quotes/${req.params.id}`,
  });
  res.json({ approvalId: approval.id });
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`http://localhost:${port}`));
