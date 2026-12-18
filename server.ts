import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '25mb' }));

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

app.post('/api/ai/analyze', async (req, res) => {
  try {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY nije podešen. Možete koristiti lokalne alate za obradu na platnu ili dodati API ključ u Settings > Secrets.',
      });
      return;
    }

    const { task, imageBase64, mimeType, prompt } = req.body as {
      task: 'select_subject' | 'neural_filter' | 'generative_fill';
      imageBase64?: string;
      mimeType?: string;
      prompt?: string;
    };

    if (!imageBase64 || !mimeType) {
      res.status(400).json({ error: 'Nedostaje slika za AI analizu.' });
      return;
    }

    if (task === 'select_subject') {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: [
          { type: 'image', mime_type: mimeType, data: imageBase64 },
          {
            type: 'text',
            text: 'Identify the main foreground subject in this photo. Return a tight normalized bounding box in 0..1000 coordinates (x, y, width, height) and a short Serbian label.',
          },
        ],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              x: { type: 'number' },
              y: { type: 'number' },
              width: { type: 'number' },
              height: { type: 'number' },
            },
            required: ['label', 'x', 'y', 'width', 'height'],
          },
        },
      });
      const parsed = JSON.parse(interaction.output_text || '{}');
      res.json({ ok: true, result: parsed });
      return;
    }

    if (task === 'neural_filter') {
      const stylePrompt = prompt || 'Profesionalna studijska korekcija boja i svetla';
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: [
          { type: 'image', mime_type: mimeType, data: imageBase64 },
          {
            type: 'text',
            text: `Analyze this photograph and suggest balanced Camera Raw / Neural Filter adjustments for style: "${stylePrompt}". Return numeric values in the specified ranges and a short Serbian description.`,
          },
        ],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              brightness: { type: 'number', description: '-50 to 50' },
              contrast: { type: 'number', description: '-50 to 50' },
              saturation: { type: 'number', description: '-80 to 80' },
              temperature: { type: 'number', description: '-50 to 50' },
              shadows: { type: 'number', description: '-40 to 40' },
              highlights: { type: 'number', description: '-40 to 40' },
              vignette: { type: 'number', description: '0 to 70' },
              summary: { type: 'string' },
            },
            required: ['brightness', 'contrast', 'saturation', 'temperature', 'shadows', 'highlights', 'vignette', 'summary'],
          },
        },
      });
      const parsed = JSON.parse(interaction.output_text || '{}');
      res.json({ ok: true, result: parsed });
      return;
    }

    if (task === 'generative_fill') {
      const fillPrompt = prompt || 'Prirodno uklapanje pozadine i svetla';
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: [
          { type: 'image', mime_type: mimeType, data: imageBase64 },
          {
            type: 'text',
            text: `Given this image and user instruction "${fillPrompt}", return a color-matched synthesis palette and gradient direction so the canvas fill blends naturally with the scene.`,
          },
        ],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              primaryColor: { type: 'string', description: 'Hex color like #3a6ea5' },
              secondaryColor: { type: 'string', description: 'Hex color like #d9a76a' },
              textureMode: { type: 'string', description: 'smooth, cloud, grain, or radial' },
              opacity: { type: 'number', description: '0.4 to 1.0' },
              note: { type: 'string' },
            },
            required: ['primaryColor', 'secondaryColor', 'textureMode', 'opacity', 'note'],
          },
        },
      });
      const parsed = JSON.parse(interaction.output_text || '{}');
      res.json({ ok: true, result: parsed });
      return;
    }

    res.status(400).json({ error: 'Nepoznat AI zadatak.' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Greška pri AI obradi slike.';
    res.status(500).json({ error: message });
  }
});


async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const devDistPath = path.resolve(__dirname, 'dev-dist');
    app.get(/^\/workbox-.*\.js$/, (req, res, next) => {
      const target = path.join(devDistPath, path.basename(req.path));
      if (path.dirname(target) === devDistPath) {
        res.type('application/javascript');
        res.sendFile(target, (err) => {
          if (err) next();
        });
        return;
      }
      next();
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Ps Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
