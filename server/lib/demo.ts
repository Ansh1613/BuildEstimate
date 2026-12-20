import bcrypt from 'bcryptjs';
import { prisma } from './prisma';

export async function ensureDemoUser() {
  let user = await prisma.user.findUnique({ where: { email: 'demo@buildestimate.local' } });

  if (!user) {
    user = await prisma.user.create({
      data: {
        name: 'Demo Engineer',
        email: 'demo@buildestimate.local',
        passwordHash: await bcrypt.hash('demo1234', 10),
        company: {
          create: {
            name: 'BuildEstimate Demo Company',
            email: 'demo@buildestimate.local',
            taxRate: 18,
            profit: 10,
            overhead: 5,
          },
        },
      },
    });
  }

  await prisma.project.updateMany({ where: { userId: null }, data: { userId: user.id } });
  await prisma.rate.updateMany({ where: { userId: null }, data: { userId: user.id } });

  const clientCount = await prisma.client.count({ where: { userId: user.id } });
  if (!clientCount) {
    const client = await prisma.client.create({
      data: {
        userId: user.id,
        name: 'ABC Constructions',
        phone: '+91 98765 43210',
        email: 'abc@example.com',
        address: 'Chandigarh',
      },
    });

    await prisma.project.updateMany({
      where: { userId: user.id, client: 'ABC Constructions' },
      data: { clientId: client.id },
    });
  }
}
