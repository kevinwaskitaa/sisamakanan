import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI {
  const apiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim();

  return new GoogleGenAI({
    ...(apiKey ? { apiKey } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: unknown) {
      lastError = error;
      const errObj = error as { status?: number; message?: string };
      const status = errObj?.status;
      const isRetryable = status === 429 || (typeof status === 'number' && status >= 500);
      if (!isRetryable || attempt === maxRetries) {
        throw error;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

function formatGeminiError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; message?: string; code?: number };
  const rawMessage = errObj?.message || 'Terjadi kesalahan saat menghubungi Gemini.';
  const status = typeof errObj?.status === 'number' ? errObj.status : 500;

  if (
    status === 403 ||
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('API key must be set')
  ) {
    return {
      status: 403,
      message:
        'Layanan Gemini belum terhubung. Silakan muat ulang halaman atau periksa kunci bawaan di panel Settings > Secrets.',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Permintaan ke Gemini sedang ramai atau mencapai batas kuota. Tunggu sebentar lalu coba lagi.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: 'Gagal memproses resep dari Gemini. Silakan coba lagi beberapa saat lagi.',
  };
}

const recipeObjectSchema = {
  type: Type.OBJECT,
  properties: {
    name: {
      type: Type.STRING,
      description: 'Nama masakan khas rumahan Indonesia yang menggugah selera dan jelas.',
    },
    cookTime: {
      type: Type.STRING,
      description: 'Perkiraan total waktu memasak, misalnya "15 menit" atau "20 menit".',
    },
    estimatedCost: {
      type: Type.STRING,
      description: 'Perkiraan biaya bahan dalam Rupiah yang realistis di Indonesia, misalnya "Rp10.000" atau "Rp14.000".',
    },
    servings: {
      type: Type.STRING,
      description: 'Jumlah porsi masakan, misalnya "2 porsi".',
    },
    shortNote: {
      type: Type.STRING,
      description: 'Satu kalimat singkat (maksimal 12 kata) mengapa resep ini cocok dengan bahan & preferensi pengguna.',
    },
    ingredients: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Daftar bahan yang dipakai beserta takaran praktis rumahan (misal: "2 butir telur", "1 ikat sawi hijau, potong-potong").',
    },
    steps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Tepat 5 langkah memasak singkat, urut, padat, dan mudah diikuti pemula tanpa penomoran di awal teks.',
    },
  },
  required: ['name', 'cookTime', 'estimatedCost', 'servings', 'ingredients', 'steps'],
};

const generateResponseSchema = {
  type: Type.OBJECT,
  properties: {
    detectedIngredients: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Daftar singkat bahan makanan yang terdeteksi dari foto dan/atau teks masukan pengguna.',
    },
    recipes: {
      type: Type.ARRAY,
      items: recipeObjectSchema,
      description: 'Tepat 3 resep masakan yang berbeda satu sama lain dan memanfaatkan bahan yang tersedia.',
    },
  },
  required: ['detectedIngredients', 'recipes'],
};

const modifyResponseSchema = {
  type: Type.OBJECT,
  properties: {
    reply: {
      type: Type.STRING,
      description: 'Jawaban ramah dan ringkas (1-2 kalimat) dalam Bahasa Indonesia menjelaskan penyesuaian yang dilakukan pada resep.',
    },
    updatedRecipe: recipeObjectSchema,
  },
  required: ['reply', 'updatedRecipe'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/recipes/generate', async (req, res) => {
    try {
      const {
        ingredientsText = '',
        imageBase64 = '',
        imageMimeType = 'image/jpeg',
        budget = 'Hemat',
        spiceLevel = 'Sedang',
        restrictions = '',
      } = req.body ?? {};

      const cleanText = typeof ingredientsText === 'string' ? ingredientsText.trim() : '';
      const cleanImage = typeof imageBase64 === 'string' ? imageBase64.trim() : '';

      if (!cleanText && !cleanImage) {
        return res.status(400).json({
          error: 'Silakan unggah foto bahan atau ketik minimal satu bahan makanan terlebih dahulu.',
        });
      }

      const ai = createGeminiClient();

      const promptLines = [
        'Buat TEPAT 3 resep masakan rumahan Indonesia yang praktis, lezat, dan bervariasi dari bahan yang diberikan pengguna.',
        `Preferensi Budget: ${budget === 'Hemat' ? 'Hemat (utamakan bahan yang sudah ada + bumbu dasar dapur seperti garam, gula, bawang, minyak, kecap; jaga perkiraan biaya seminimal mungkin)' : 'Normal (boleh tambah sedikit bahan pelengkap umum yang mudah dicari di warung)'}.`,
        `Tingkat Pedas: ${spiceLevel}.`,
        restrictions && typeof restrictions === 'string' && restrictions.trim()
          ? `Pantangan / Catatan Khusus (WAJIB DIPATUHI): ${restrictions.trim()}.`
          : 'Pantangan: Tidak ada pantangan khusus.',
      ];

      if (cleanText) {
        promptLines.push(`Bahan yang diketik pengguna: ${cleanText}.`);
      }
      if (cleanImage) {
        promptLines.push(
          'Analisis foto bahan yang dilampirkan dengan teliti, identifikasi semua bahan masakan yang terlihat, lalu masukkan dalam detectedIngredients dan jadikan dasar utama 3 resep.'
        );
      }

      promptLines.push(
        'Aturan penting:',
        '- Setiap resep HARUS memiliki tepat 5 langkah masak singkat yang jelas (tanpa menulis angka "1." di awal tiap kalimat).',
        '- Variasikan jenis masakan (misalnya tumis, berkuah, dan goreng/orak-arik bila cocok dengan bahan dan pantangan).',
        '- Semua teks wajib menggunakan Bahasa Indonesia sehari-hari yang hangat dan mudah dipahami.',
        '- Perkiraan biaya ditulis realistis dalam format Rupiah, misal "Rp8.000" atau "Rp15.000".'
      );

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      if (cleanImage) {
        const safeMime =
          typeof imageMimeType === 'string' && imageMimeType.startsWith('image/')
            ? imageMimeType
            : 'image/jpeg';
        parts.push({
          inlineData: {
            mimeType: safeMime,
            data: cleanImage,
          },
        });
      }

      parts.push({ text: promptLines.join('\n') });

      const response = await callWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: { parts },
          config: {
            systemInstruction:
              'Kamu adalah asisten dapur rumahan Indonesia bernama Sisa Jadi Masakan. Kamu ahli mengolah bahan sisa kulkas dan dapur menjadi masakan hemat, realistis, bergizi, dan anti-mubazir. Selalu patuhi pantangan pengguna dan pastikan setiap resep punya tepat 5 langkah singkat.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: generateResponseSchema,
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({ error: 'Gemini tidak mengembalikan data resep. Silakan coba lagi.' });
      }

      const parsed = JSON.parse(rawText) as {
        detectedIngredients?: string[];
        recipes?: Array<{
          name: string;
          cookTime: string;
          estimatedCost: string;
          servings: string;
          shortNote?: string;
          ingredients: string[];
          steps: string[];
        }>;
      };

      const recipes = (parsed.recipes ?? []).slice(0, 3).map((recipe, idx) => ({
        id: `resep-${Date.now()}-${idx + 1}`,
        name: recipe.name,
        cookTime: recipe.cookTime,
        estimatedCost: recipe.estimatedCost,
        servings: recipe.servings || '2 porsi',
        shortNote: recipe.shortNote || '',
        ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients : [],
        steps: Array.isArray(recipe.steps)
          ? recipe.steps.slice(0, 5).map((s) => s.replace(/^\d+[\.\)]\s*/, '').trim())
          : [],
      }));

      if (recipes.length === 0) {
        return res.status(502).json({ error: 'Tidak ada resep yang dihasilkan. Coba perjelas bahanmu.' });
      }

      return res.json({
        detectedIngredients: Array.isArray(parsed.detectedIngredients) ? parsed.detectedIngredients : [],
        recipes,
      });
    } catch (error) {
      console.error('Error generating recipes:', error);
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/recipes/modify', async (req, res) => {
    try {
      const { recipe, instruction, preferences, history = [] } = req.body ?? {};

      if (!recipe || !instruction || typeof instruction !== 'string' || !instruction.trim()) {
        return res.status(400).json({ error: 'Permintaan perubahan resep tidak boleh kosong.' });
      }

      const ai = createGeminiClient();

      const historyText = Array.isArray(history) && history.length > 0
        ? `\nRiwayat obrolan sebelumnya:\n${history
            .slice(-4)
            .map((h: { role: string; text: string }) => `${h.role === 'user' ? 'Pengguna' : 'Gemini'}: ${h.text}`)
            .join('\n')}`
        : '';

      const prompt = [
        'Berikut adalah resep saat ini:',
        JSON.stringify(
          {
            name: recipe.name,
            cookTime: recipe.cookTime,
            estimatedCost: recipe.estimatedCost,
            servings: recipe.servings,
            ingredients: recipe.ingredients,
            steps: recipe.steps,
          },
          null,
          2
        ),
        `Preferensi awal: Budget ${preferences?.budget || 'Hemat'}, Pedas ${preferences?.spiceLevel || 'Sedang'}, Pantangan: ${preferences?.restrictions || 'Tidak ada'}.`,
        historyText,
        `Permintaan perubahan dari pengguna: "${instruction.trim()}"`,
        'Ubah resep tersebut sesuai permintaan pengguna. Pertahankan format lengkap dengan nama masakan, waktu masak, perkiraan biaya Rupiah yang disesuaikan, jumlah porsi, bahan yang dipakai, dan tepat 5 langkah masak singkat tanpa penomoran di awal teks.',
      ].join('\n');

      const response = await callWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            systemInstruction:
              'Kamu adalah asisten dapur rumahan Indonesia. Bantu pengguna memodifikasi resep secara praktis, realistis, dan ramah dalam Bahasa Indonesia. Selalu hasilkan tepat 5 langkah singkat pada updatedRecipe.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: modifyResponseSchema,
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({ error: 'Gemini tidak mengembalikan perubahan resep. Silakan coba lagi.' });
      }

      const parsed = JSON.parse(rawText) as {
        reply: string;
        updatedRecipe: {
          name: string;
          cookTime: string;
          estimatedCost: string;
          servings: string;
          shortNote?: string;
          ingredients: string[];
          steps: string[];
        };
      };

      const updatedRecipe = {
        id: recipe.id,
        name: parsed.updatedRecipe.name,
        cookTime: parsed.updatedRecipe.cookTime,
        estimatedCost: parsed.updatedRecipe.estimatedCost,
        servings: parsed.updatedRecipe.servings || recipe.servings || '2 porsi',
        shortNote: parsed.updatedRecipe.shortNote || '',
        ingredients: Array.isArray(parsed.updatedRecipe.ingredients) ? parsed.updatedRecipe.ingredients : [],
        steps: Array.isArray(parsed.updatedRecipe.steps)
          ? parsed.updatedRecipe.steps.slice(0, 5).map((s) => s.replace(/^\d+[\.\)]\s*/, '').trim())
          : [],
      };

      return res.json({
        reply: parsed.reply || 'Resep sudah disesuaikan sesuai permintaanmu!',
        updatedRecipe,
      });
    } catch (error) {
      console.error('Error modifying recipe:', error);
      const formatted = formatGeminiError(error);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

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
    console.log(`Sisa Jadi Masakan berjalan di http://localhost:${PORT}`);
  });
}

startServer();
