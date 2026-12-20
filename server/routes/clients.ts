import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { auth, type AuthRequest } from '../middleware/auth';

const router = Router();
router.use(auth);

router.get('/', async (req: AuthRequest, res) => {
  res.json(await prisma.client.findMany({ where: { userId: req.userId! }, orderBy: { createdAt: 'desc' } }));
});

router.post('/', async (req: AuthRequest, res) => {
  const { name, phone = '', email = '', address = '', notes = '' } = req.body;
  if (!String(name || '').trim()) return res.status(400).json({ error: 'Client name is required.' });
  const client = await prisma.client.create({
    data: { userId: req.userId!, name: String(name).trim(), phone: String(phone), email: String(email), address: String(address), notes: String(notes) },
  });
  res.status(201).json(client);
});

router.put('/:id', async (req: AuthRequest, res) => {
  const { name, phone = '', email = '', address = '', notes = '' } = req.body;
  const result = await prisma.client.updateMany({
    where: { id: req.params.id, userId: req.userId! },
    data: { name: String(name || '').trim(), phone: String(phone), email: String(email), address: String(address), notes: String(notes) },
  });
  if (!result.count) return res.status(404).json({ error: 'Client not found.' });
  res.json(await prisma.client.findUnique({ where: { id: req.params.id } }));
});

router.delete('/:id', async (req: AuthRequest, res) => {
  await prisma.client.deleteMany({ where: { id: req.params.id, userId: req.userId! } });
  res.status(204).end();
});

export default router;
