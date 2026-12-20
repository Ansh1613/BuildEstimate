import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { auth, type AuthRequest } from '../middleware/auth';

const router = Router();
router.use(auth);

router.get('/', async (req: AuthRequest, res) => {
  res.json(await prisma.company.findUnique({ where: { userId: req.userId! } }));
});

router.put('/', async (req: AuthRequest, res) => {
  const data = req.body || {};
  const company = await prisma.company.upsert({
    where: { userId: req.userId! },
    create: {
      userId: req.userId!, name: String(data.name || 'My Construction Company'), logoUrl: String(data.logoUrl || ''),
      address: String(data.address || ''), phone: String(data.phone || ''), email: String(data.email || ''),
      website: String(data.website || ''), gstin: String(data.gstin || ''), taxRate: Number(data.taxRate) || 0,
      profit: Number(data.profit) || 0, overhead: Number(data.overhead) || 0,
    },
    update: {
      name: String(data.name || ''), logoUrl: String(data.logoUrl || ''), address: String(data.address || ''),
      phone: String(data.phone || ''), email: String(data.email || ''), website: String(data.website || ''),
      gstin: String(data.gstin || ''), taxRate: Number(data.taxRate) || 0, profit: Number(data.profit) || 0,
      overhead: Number(data.overhead) || 0,
    },
  });
  res.json(company);
});

export default router;
