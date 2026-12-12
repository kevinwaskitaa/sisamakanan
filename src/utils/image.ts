import type { Recipe } from '../types';

export interface CompressedImage {
  base64: string;
  mimeType: string;
  previewUrl: string;
}

const MAX_DIMENSION = 1024;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal membaca gambar. Coba pilih foto lain.'));
    img.src = src;
  });
}

function drawResizedToJpeg(img: HTMLImageElement): CompressedImage {
  const ratio = Math.min(1, MAX_DIMENSION / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const width = Math.max(1, Math.round(img.naturalWidth * ratio));
  const height = Math.max(1, Math.round(img.naturalHeight * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung pemrosesan gambar.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
  const base64 = dataUrl.split(',')[1] || '';
  return {
    base64,
    mimeType: 'image/jpeg',
    previewUrl: dataUrl,
  };
}

export async function compressImageFile(file: File): Promise<CompressedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File harus berupa gambar (JPG, PNG, atau WebP).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    return drawResizedToJpeg(img);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function loadSampleImageAsCompressed(assetUrl: string): Promise<CompressedImage> {
  const img = await loadImageElement(assetUrl);
  return drawResizedToJpeg(img);
}

export function formatRecipeText(recipe: Recipe): string {
  const ingredientsLines = recipe.ingredients.map((item) => `- ${item}`).join('\n');
  const stepsLines = recipe.steps.map((step, i) => `${i + 1}. ${step}`).join('\n');

  return [
    `*${recipe.name}*`,
    `Waktu masak: ${recipe.cookTime} | Perkiraan biaya: ${recipe.estimatedCost} | ${recipe.servings}`,
    '',
    '*Bahan yang dipakai:*',
    ingredientsLines,
    '',
    '*5 Langkah Masak:*',
    stepsLines,
    '',
    '_Dibuat dengan Sisa Jadi Masakan_',
  ].join('\n');
}

export function buildWhatsAppUrl(recipe: Recipe): string {
  const text = formatRecipeText(recipe);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
