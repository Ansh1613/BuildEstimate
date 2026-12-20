import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth';
import companyRoutes from './routes/company';
import clientRoutes from './routes/clients';
import projectRoutes from './routes/projects';
import rateRoutes from './routes/rates';
import aiRoutes from './routes/ai';
import { ensureDemoUser } from './lib/demo';

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'BuildEstimate API' }));
app.use('/api/auth', authRoutes);
app.use('/api/company', companyRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/rates', rateRoutes);
app.use('/api/ai', aiRoutes);

app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error);
  res.status(500).json({ error: 'Server error. Check the terminal for details.' });
});

async function start() {
  try {
    await ensureDemoUser();
    app.listen(PORT, () => console.log(`BuildEstimate API running at http://localhost:${PORT}`));
  } catch (error) {
    console.error('Database startup failed:', error);
    process.exit(1);
  }
}

start();
