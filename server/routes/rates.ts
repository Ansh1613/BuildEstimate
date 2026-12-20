import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { auth, type AuthRequest } from '../middleware/auth';

const router = Router();
router.use(auth);

router.get('/', async (req: AuthRequest, res) => {
  res.json(await prisma.rate.findMany({ where: { userId: req.userId! }, orderBy: { name: 'asc' } }));
});

router.post('/', async (req: AuthRequest, res) => {
  const { name = 'New rate', category = 'Material', unit = 'unit', rate = 0 } = req.body;
  const created = await prisma.rate.create({ data: { userId: req.userId!, name: String(name), category, unit: String(unit), rate: Number(rate) || 0 } });
  res.status(201).json(created);
});

router.put('/:id', async (req: AuthRequest, res) => {
  const { name, category, unit, rate } = req.body;
  const updated = await prisma.rate.updateMany({ where: { id: req.params.id, userId: req.userId! }, data: { name: String(name), category, unit, rate: Number(rate) || 0 } });
  if (!updated.count) return res.status(404).json({ error: 'Rate not found.' });
  res.json(await prisma.rate.findUnique({ where: { id: req.params.id } }));
});

router.delete('/:id', async (req: AuthRequest, res) => {
  await prisma.rate.deleteMany({ where: { id: req.params.id, userId: req.userId! } });
  res.status(204).end();
});

export default router;
