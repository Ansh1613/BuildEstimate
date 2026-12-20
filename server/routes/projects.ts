import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { auth, type AuthRequest } from '../middleware/auth';
import { projectPayload } from '../lib/serializers';

const router = Router();
router.use(auth);

const includeBOQ = { boq: { orderBy: { sortOrder: 'asc' as const } } };

// Client-generated ids are long, cuid-like strings. Keeping them stable across saves
// lets the UI attach flags/highlights to a BOQ row without them vanishing after autosave.
const STABLE_ID = /^[a-z0-9]{20,32}$/i;
const percent = (value: unknown, fallback: number) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : fallback;
};

router.get('/', async (req: AuthRequest, res) => {
  const projects = await prisma.project.findMany({ where: { userId: req.userId! }, include: includeBOQ, orderBy: { createdAt: 'desc' } });
  res.json(projects.map(projectPayload));
});

router.post('/', async (req: AuthRequest, res) => {
  const { name, client, clientId = '', location = '', area = 0, type = 'Residential', status = 'Draft' } = req.body;
  if (!name?.trim() || !client?.trim()) return res.status(400).json({ error: 'Project name and client are required.' });
  // New projects start from the company's default commercial percentages.
  const company = await prisma.company.findUnique({ where: { userId: req.userId! } });
  const project = await prisma.project.create({
    data: {
      userId: req.userId!, clientId: clientId || null, name: name.trim(), client: client.trim(),
      location: String(location), area: Number(area) || 0, type, status,
      overhead: company?.overhead ?? 5, profit: company?.profit ?? 10, tax: company?.taxRate ?? 18,
    },
    include: includeBOQ,
  });
  res.status(201).json(projectPayload(project));
});

router.put('/:id', async (req: AuthRequest, res) => {
  const id = req.params.id;
  const existing = await prisma.project.findFirst({ where: { id, userId: req.userId! } });
  if (!existing) return res.status(404).json({ error: 'Project not found.' });

  const { name, client, clientId = '', location = '', area = 0, type, status, boq = [] } = req.body;
  if (!name?.trim() || !client?.trim()) return res.status(400).json({ error: 'Project name and client are required.' });

  const project = await prisma.$transaction(async tx => {
    await tx.project.update({
      where: { id },
      data: {
        name: name.trim(), client: client.trim(), clientId: clientId || null, location: String(location),
        area: Number(area) || 0, type, status,
        overhead: percent(req.body.overhead, existing.overhead),
        profit: percent(req.body.profit, existing.profit),
        discount: percent(req.body.discount, existing.discount),
        tax: percent(req.body.tax, existing.tax),
      },
    });
    await tx.bOQItem.deleteMany({ where: { projectId: id } });
    if (Array.isArray(boq) && boq.length) {
      const seen = new Set<string>();
      await tx.bOQItem.createMany({
        data: boq.map((item: any, index: number) => {
          const keep = typeof item.id === 'string' && STABLE_ID.test(item.id) && !seen.has(item.id);
          if (keep) seen.add(item.id);
          return {
            ...(keep ? { id: item.id } : {}),
            projectId: id, category: item.category, description: item.description, unit: item.unit,
            quantity: Number(item.quantity) || 0, rate: Number(item.rate) || 0, sortOrder: index,
          };
        }),
      });
    }
    return tx.project.findUniqueOrThrow({ where: { id }, include: includeBOQ });
  });

  res.json(projectPayload(project));
});

router.delete('/:id', async (req: AuthRequest, res) => {
  await prisma.project.deleteMany({ where: { id: req.params.id, userId: req.userId! } });
  res.status(204).end();
});

/* ---------- Estimate versions (snapshots) ---------- */

const snapshotPayload = (snapshot: any) => {
  let data: any = {};
  try { data = JSON.parse(snapshot.data); } catch { /* corrupt row: return empty */ }
  return { id: snapshot.id, label: snapshot.label, total: snapshot.total, createdAt: snapshot.createdAt.toISOString(), data };
};

router.get('/:id/snapshots', async (req: AuthRequest, res) => {
  const project = await prisma.project.findFirst({ where: { id: req.params.id, userId: req.userId! } });
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  const snapshots = await prisma.estimateSnapshot.findMany({ where: { projectId: project.id }, orderBy: { createdAt: 'desc' } });
  res.json(snapshots.map(snapshotPayload));
});

router.post('/:id/snapshots', async (req: AuthRequest, res) => {
  const project = await prisma.project.findFirst({ where: { id: req.params.id, userId: req.userId! }, include: includeBOQ });
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  const payload = projectPayload(project);
  const label = String(req.body?.label || '').trim().slice(0, 80) || `Version ${new Date().toLocaleString('en-IN')}`;
  // The server snapshots what is stored, so a version always matches a saved estimate.
  const data = { boq: payload.boq, overhead: payload.overhead, profit: payload.profit, discount: payload.discount, tax: payload.tax };
  const total = Number(req.body?.total);
  const snapshot = await prisma.estimateSnapshot.create({
    data: { projectId: project.id, label, data: JSON.stringify(data), total: Number.isFinite(total) ? total : 0 },
  });
  res.status(201).json(snapshotPayload(snapshot));
});

router.delete('/:id/snapshots/:snapshotId', async (req: AuthRequest, res) => {
  const project = await prisma.project.findFirst({ where: { id: req.params.id, userId: req.userId! } });
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  await prisma.estimateSnapshot.deleteMany({ where: { id: req.params.snapshotId, projectId: project.id } });
  res.status(204).end();
});

export default router;
