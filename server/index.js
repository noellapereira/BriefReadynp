import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { analyzeRequest } from './analyzer.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '100kb' }));

app.post('/api/analyze', async (request, response) => {
  const text = request.body?.request;
  if (typeof text !== 'string' || !text.trim()) {
    return response.status(400).json({ error: 'Enter a project request to analyze.' });
  }
  if (text.length > 12000) {
    return response.status(413).json({ error: 'Project requests must be 12,000 characters or fewer.' });
  }
  try {
    response.json(await analyzeRequest(text));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const safeMessage = process.env.GEMINI_API_KEY
      ? message.split(process.env.GEMINI_API_KEY).join('[redacted]')
      : message;
    console.error('Analysis failed:', safeMessage);
    response.status(502).json({
      error: 'Analysis could not be completed. Please try again.',
      ...(process.env.NODE_ENV !== 'production' ? { detail: safeMessage } : {}),
    });
  }
});

app.get('/api/health', (_request, response) => response.json({
  status: 'ok',
  analysisProvider: process.env.GEMINI_API_KEY ? 'gemini' : 'fallback',
  model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
}));

const port = Number(process.env.PORT) || 3001;
app.listen(port, () => console.log(`BriefReady API listening on http://localhost:${port}`));