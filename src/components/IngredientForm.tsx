import React, { useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2, PenLine, Search, Trash2, UtensilsCrossed } from 'lucide-react';
import type { BudgetLevel, InputMode, RecipePreferences, SpiceLevel } from '../types';
import { compressImageFile, loadSampleImageAsCompressed, type CompressedImage } from '../utils/image';

const SAMPLE_PHOTO_URL = '/src/assets/images/contoh_bahan_kulkas_1797059451722.jpg';

const TEXT_EXAMPLES = [
  'telur 2, sawi, mie instan',
  'tahu putih, tempe, kecap manis, cabai rawit',
  'nasi sisa semalam, wortel, daun bawang, telur 1',
];

const RESTRICTION_PRESETS = ['Tanpa santan', 'Tanpa gorengan', 'Vegetarian', 'Tanpa kacang'];

interface IngredientFormProps {
  inputMode: InputMode;
  onInputModeChange: (mode: InputMode) => void;
  ingredientsText: string;
  onIngredientsTextChange: (value: string) => void;
  photo: CompressedImage | null;
  onPhotoChange: (photo: CompressedImage | null) => void;
  preferences: RecipePreferences;
  onPreferencesChange: (next: RecipePreferences) => void;
  isLoading: boolean;
  validationError: string | null;
  onSubmit: () => void;
}

export const IngredientForm: React.FC<IngredientFormProps> = ({
  inputMode,
  onInputModeChange,
  ingredientsText,
  onIngredientsTextChange,
  photo,
  onPhotoChange,
  preferences,
  onPreferencesChange,
  isLoading,
  validationError,
  onSubmit,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoadingSample, setIsLoadingSample] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(null);
    try {
      const compressed = await compressImageFile(file);
      onPhotoChange(compressed);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Gagal memproses foto.');
    }
  };

  const handleUseSamplePhoto = async () => {
    setPhotoError(null);
    setIsLoadingSample(true);
    try {
      const compressed = await loadSampleImageAsCompressed(SAMPLE_PHOTO_URL);
      onPhotoChange(compressed);
    } catch {
      setPhotoError('Foto contoh gagal dimuat. Silakan unggah foto dari perangkatmu.');
    } finally {
      setIsLoadingSample(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      void handleFile(droppedFile);
    }
  };

  const toggleRestrictionPreset = (preset: string) => {
    const currentParts = preferences.restrictions
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const existsIndex = currentParts.findIndex((s) => s.toLowerCase() === preset.toLowerCase());
    let nextParts: string[];
    if (existsIndex >= 0) {
      nextParts = currentParts.filter((_, idx) => idx !== existsIndex);
    } else {
      nextParts = [...currentParts, preset.toLowerCase()];
    }
    onPreferencesChange({
      ...preferences,
      restrictions: nextParts.join(', '),
    });
  };

  const isPresetActive = (preset: string) => {
    return preferences.restrictions
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .includes(preset.toLowerCase());
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <form
      onSubmit={handleFormSubmit}
      className="bg-white border border-[#E6DDD0] rounded-2xl p-5 sm:p-6 shadow-[0_2px_12px_rgba(30,27,22,0.04)]"
    >
      {/* 2 Cara Input: Segmented Control */}
      <div className="mb-5">
        <div
          role="tablist"
          aria-label="Cara memasukkan bahan"
          className="grid grid-cols-2 gap-1.5 p-1 bg-[#F3ECE0] rounded-xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={inputMode === 'photo'}
            onClick={() => onInputModeChange('photo')}
            className={`min-h-[44px] px-3 py-2 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap cursor-pointer ${
              inputMode === 'photo'
                ? 'bg-white text-[#1E1B16] shadow-xs'
                : 'text-[#635B50] hover:text-[#1E1B16]'
            }`}
          >
            <Camera className="w-4 h-4 shrink-0 text-[#EA580C]" />
            <span>Upload Foto</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={inputMode === 'text'}
            onClick={() => onInputModeChange('text')}
            className={`min-h-[44px] px-3 py-2 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap cursor-pointer ${
              inputMode === 'text'
                ? 'bg-white text-[#1E1B16] shadow-xs'
                : 'text-[#635B50] hover:text-[#1E1B16]'
            }`}
          >
            <PenLine className="w-4 h-4 shrink-0 text-[#1F6E4A]" />
            <span>Ketik Bahan</span>
          </button>
        </div>
      </div>

      {/* Panel 1: Upload Foto Bahan */}
      {inputMode === 'photo' ? (
        <div className="space-y-3.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          {photo ? (
            <div className="space-y-3">
              <div className="relative overflow-hidden rounded-xl border border-[#E6DDD0] bg-[#F5EFE6] aspect-[4/3] max-h-[260px] w-full">
                <img
                  src={photo.previewUrl}
                  alt="Pratinjau foto bahan makanan yang diunggah"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#1F6E4A]">
                  Foto siap dianalisis Gemini
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold text-[#1E1B16] bg-[#F3ECE0] hover:bg-[#E9DFCE] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Ganti Foto
                  </button>
                  <button
                    type="button"
                    onClick={() => onPhotoChange(null)}
                    aria-label="Hapus foto bahan"
                    className="min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] hover:bg-[#FEE2E2] transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-xl border-2 border-dashed p-5 sm:p-6 text-center transition-colors ${
                isDragging
                  ? 'border-[#EA580C] bg-[#FFF7ED]'
                  : 'border-[#DDD2C0] bg-[#FCF9F4] hover:border-[#C9B9A2]'
              }`}
            >
              <div className="mx-auto mb-3 w-11 h-11 rounded-full bg-[#F3ECE0] text-[#EA580C] flex items-center justify-center">
                <ImagePlus className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[#1E1B16] mb-1">
                Upload Foto Bahan di Dapurmu
              </p>
              <p className="text-xs text-[#635B50] mb-4">
                Foto isi kulkas atau bahan di meja. Format JPG, PNG, atau WebP.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1E1B16] hover:bg-[#332E26] text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Camera className="w-4 h-4 shrink-0" />
                  <span>Ambil Foto</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#DDD2C0] hover:bg-[#F3ECE0] text-[#1E1B16] text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4 shrink-0" />
                  <span>Pilih Galeri</span>
                </button>
              </div>

              <div className="mt-4 pt-3.5 border-t border-[#EAE2D6]">
                <button
                  type="button"
                  onClick={handleUseSamplePhoto}
                  disabled={isLoadingSample}
                  className="text-xs font-semibold text-[#1F6E4A] hover:text-[#155236] underline underline-offset-4 cursor-pointer disabled:opacity-60"
                >
                  {isLoadingSample
                    ? 'Memuat foto contoh...'
                    : 'Belum sempat foto? Coba pakai foto contoh (telur, sawi, mie instan)'}
                </button>
              </div>
            </div>
          )}

          {photoError && (
            <p className="text-xs font-medium text-[#B91C1C]" role="alert">
              {photoError}
            </p>
          )}

          {/* Optional extra text note when using photo */}
          <div>
            <label
              htmlFor="catatan-bahan-foto"
              className="block text-xs font-medium text-[#635B50] mb-1.5"
            >
              Tambahan bahan lain (opsional)
            </label>
            <input
              id="catatan-bahan-foto"
              type="text"
              value={ingredientsText}
              onChange={(e) => onIngredientsTextChange(e.target.value)}
              placeholder="misal: ada nasi sisa semalam, kecap, bawang"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#FCF9F4] border border-[#E6DDD0] text-sm text-[#1E1B16] placeholder:text-[#8C8275] focus:outline-none focus:border-[#EA580C] focus:ring-2 focus:ring-[#EA580C]/15 transition-colors"
            />
          </div>
        </div>
      ) : (
        /* Panel 2: Ketik Bahan */
        <div className="space-y-3">
          <div>
            <label
              htmlFor="ketik-bahan"
              className="block text-sm font-semibold text-[#1E1B16] mb-1.5"
            >
              Bahan yang ada di dapur
            </label>
            <textarea
              id="ketik-bahan"
              rows={3}
              value={ingredientsText}
              onChange={(e) => onIngredientsTextChange(e.target.value)}
              placeholder="contoh: telur 2, sawi, mie instan"
              className="w-full px-4 py-3 rounded-xl bg-[#FCF9F4] border border-[#E6DDD0] text-base sm:text-sm text-[#1E1B16] placeholder:text-[#8C8275] focus:outline-none focus:border-[#EA580C] focus:ring-2 focus:ring-[#EA580C]/15 resize-none transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
            <span className="text-[#635B50] font-medium">Isi cepat:</span>
            {TEXT_EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => onIngredientsTextChange(example)}
                className="text-left text-[#1F6E4A] hover:text-[#144E33] underline decoration-[#1F6E4A]/40 underline-offset-4 font-medium cursor-pointer"
              >
                {example}
              </button>
            ))}
          </div>

          {photo && (
            <p className="text-xs text-[#1F6E4A] font-medium">
              Foto bahan yang kamu unggah sebelumnya juga tetap ikut dianalisis.
            </p>
          )}
        </div>
      )}

      {/* Divider */}
      <hr className="my-5 border-[#EDE5D9]" />

      {/* Pilihan: Budget, Pedas, Pantangan */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Budget */}
          <div>
            <span className="block text-xs font-semibold text-[#635B50] mb-2">
              Budget Masak
            </span>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F3ECE0] rounded-xl">
              {(['Hemat', 'Normal'] as BudgetLevel[]).map((level) => {
                const active = preferences.budget === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => onPreferencesChange({ ...preferences, budget: level })}
                    aria-pressed={active}
                    className={`min-h-[44px] px-3 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#1F6E4A] text-white shadow-xs'
                        : 'text-[#554E44] hover:text-[#1E1B16]'
                    }`}
                  >
                    {level}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pedas */}
          <div>
            <span className="block text-xs font-semibold text-[#635B50] mb-2">
              Level Pedas
            </span>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F3ECE0] rounded-xl">
              {(['Tidak', 'Sedang', 'Pedas'] as SpiceLevel[]).map((level) => {
                const active = preferences.spiceLevel === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => onPreferencesChange({ ...preferences, spiceLevel: level })}
                    aria-pressed={active}
                    className={`min-h-[44px] px-2.5 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#EA580C] text-white shadow-xs'
                        : 'text-[#554E44] hover:text-[#1E1B16]'
                    }`}
                  >
                    {level}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Pantangan */}
        <div>
          <label
            htmlFor="pantangan-input"
            className="block text-xs font-semibold text-[#635B50] mb-1.5"
          >
            Pantangan (opsional)
          </label>
          <input
            id="pantangan-input"
            type="text"
            value={preferences.restrictions}
            onChange={(e) =>
              onPreferencesChange({ ...preferences, restrictions: e.target.value })
            }
            placeholder="misal: tanpa santan, tanpa kacang, tanpa MSG"
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#FCF9F4] border border-[#E6DDD0] text-sm text-[#1E1B16] placeholder:text-[#8C8275] focus:outline-none focus:border-[#EA580C] focus:ring-2 focus:ring-[#EA580C]/15 transition-colors"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {RESTRICTION_PRESETS.map((preset) => {
              const active = isPresetActive(preset);
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => toggleRestrictionPreset(preset)}
                  aria-pressed={active}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#1F6E4A] text-white'
                      : 'bg-[#F3ECE0] text-[#554E44] hover:bg-[#EAE0CF]'
                  }`}
                >
                  {active ? `✓ ${preset}` : `+ ${preset}`}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Validation Error */}
      {validationError && (
        <div
          role="alert"
          className="mt-4 px-3.5 py-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]"
        >
          {validationError}
        </div>
      )}

      {/* Tombol Besar Warna Oranye: Cari Resep */}
      <div className="mt-6">
        <button
          type="submit"
          disabled={isLoading}
          className="w-full min-h-[54px] px-6 py-3.5 rounded-xl bg-[#EA580C] hover:bg-[#D04A07] active:scale-[0.99] disabled:opacity-75 disabled:cursor-not-allowed text-white text-base font-bold tracking-tight shadow-[0_6px_18px_rgba(234,88,12,0.28)] transition-all flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin shrink-0" />
              <span>Gemini sedang meracik 3 resep...</span>
            </>
          ) : (
            <>
              <Search className="w-5 h-5 shrink-0" />
              <span>Cari Resep</span>
            </>
          )}
        </button>
        <p className="mt-2.5 text-center text-xs text-[#73695C] flex items-center justify-center gap-1.5">
          <UtensilsCrossed className="w-3.5 h-3.5 text-[#1F6E4A] shrink-0" />
          <span>Tanpa login, langsung jadi 3 pilihan resep hemat.</span>
        </p>
      </div>
    </form>
  );
};
