import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

// In-memory LRU cache for generated Indonesian teacher TTS audio clips
const ttsCache = new Map<string, string>();
const MAX_TTS_CACHE = 150;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

function normalizeIndonesianMathSpeech(input: string): string {
  return input
    .replace(/\bPLSV\b/g, 'P L S V')
    .replace(/\bPtLSV\b/g, 'P t L S V')
    .replace(/\bP Q R\b/g, 'P, Q, R')
    .replace(/\bQ R\b/g, 'Q-R')
    .replace(/\bP R\b/g, 'P-R')
    .replace(/\bP Q\b/g, 'P-Q')
    .replace(/\b([0-9]+)\s*cm\b/gi, '$1 sentimeter')
    .replace(/\b([0-9]+)\s*km\b/gi, '$1 kilometer')
    .replace(/\b([0-9]+)\s*m\b/gi, '$1 meter')
    .replace(/\s+/g, ' ')
    .trim();
}

app.post('/api/tts', async (req, res) => {
  try {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!rawText) {
      return res.status(400).json({ error: 'Teks penjelasan tidak boleh kosong.' });
    }
    const text = normalizeIndonesianMathSpeech(rawText).slice(0, 1500);

    const cached = ttsCache.get(text);
    if (cached) {
      return res.json({ audioBase64: cached, mimeType: 'audio/wav', cached: true });
    }

    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({ error: 'Layanan suara server belum dikonfigurasi.' });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text,
              speechMetadata: {
                style:
                  'Speak in fluent, natural Indonesian with a warm, conversational Jakarta/Indonesian tutor accent. Do not use a robotic or English-accented pronunciation. Maintain natural pacing, pauses, and expressive intonation.',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Zephyr' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      return res.status(502).json({ error: 'Audio suara guru tidak dihasilkan oleh model.' });
    }

    if (ttsCache.size >= MAX_TTS_CACHE) {
      const oldestKey = ttsCache.keys().next().value;
      if (oldestKey) ttsCache.delete(oldestKey);
    }
    ttsCache.set(text, base64Audio);

    return res.json({ audioBase64: base64Audio, mimeType: 'audio/wav', cached: false });
  } catch (err) {
    console.error('TTS error:', err);
    return res.status(500).json({ error: 'Gagal menghasilkan suara pembahasan guru.' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
