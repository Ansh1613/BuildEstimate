import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma';
import { auth, createToken, type AuthRequest } from '../middleware/auth';

const router = Router();

router.post('/register', async (req, res) => {
  const { name, email, password, companyName = 'My Construction Company' } = req.body;
  if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
    return res.status(400).json({ error: 'Name, valid email and a password of at least 6 characters are required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (await prisma.user.findUnique({ where: { email: normalizedEmail } })) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const user = await prisma.user.create({
    data: {
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: await bcrypt.hash(password, 10),
      company: { create: { name: String(companyName || 'My Construction Company').trim() || 'My Construction Company', email: normalizedEmail } },
    },
    include: { company: true },
  });

  res.status(201).json({
    token: createToken(user.id),
    user: { id: user.id, name: user.name, email: user.email },
    company: user.company,
  });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({
    where: { email: String(email || '').trim().toLowerCase() },
    include: { company: true },
  });

  if (!user || !(await bcrypt.compare(String(password || ''), user.passwordHash))) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  res.json({
    token: createToken(user.id),
    user: { id: user.id, name: user.name, email: user.email },
    company: user.company,
  });
});

router.get('/me', auth, async (req: AuthRequest, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId! }, include: { company: true } });
  if (!user) return res.status(404).json({ error: 'User not found.' });
  res.json({ user: { id: user.id, name: user.name, email: user.email }, company: user.company });
});

export default router;
