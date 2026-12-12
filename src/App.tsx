import React, { useRef, useState } from 'react';
import { RefreshCw, Utensils } from 'lucide-react';
import { AskGeminiSheet } from './components/AskGeminiSheet';
import { IngredientForm } from './components/IngredientForm';
import { RecipeCard } from './components/RecipeCard';
import type {
  ChatTurn,
  GenerateRecipesResponse,
  InputMode,
  Recipe,
  RecipePreferences,
} from './types';
import type { CompressedImage } from './utils/image';

const HERO_IMAGE_URL = '/src/assets/images/hero_bahan_dapur_1797059450060.jpg';

const KITCHEN_TIPS = [
  {
    number: '01',
    title: 'Utamakan bahan yang paling cepat layu',
    body: 'Sayuran hijau seperti sawi, bayam, dan daun bawang paling nikmat diolah lebih dulu agar gizi dan teksturnya tetap segar.',
  },
  {
    number: '02',
    title: 'Andalkan bumbu dasar 3 serangkai',
    body: 'Bawang merah, bawang putih, dan sedikit kecap atau garam sudah cukup mengangkat rasa bahan sederhana tanpa perlu beli bumbu baru.',
  },
  {
    number: '03',
    title: 'Sesuaikan porsi lewat Tanya Gemini',
    body: 'Kurang satu bahan atau ingin versi tanpa minyak? Ketuk Tanya Gemini di bawah resep untuk langsung menyesuaikan langkahnya.',
  },
];

export function App() {
  const [inputMode, setInputMode] = useState<InputMode>('photo');
  const [ingredientsText, setIngredientsText] = useState('');
  const [photo, setPhoto] = useState<CompressedImage | null>(null);
  const [preferences, setPreferences] = useState<RecipePreferences>({
    budget: 'Hemat',
    spiceLevel: 'Sedang',
    restrictions: '',
  });

  const [isLoading, setIsLoading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const [detectedIngredients, setDetectedIngredients] = useState<string[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [originalRecipes, setOriginalRecipes] = useState<Record<string, Recipe>>({});
  const [modifiedIds, setModifiedIds] = useState<Record<string, boolean>>({});
  const [chatHistoryByRecipe, setChatHistoryByRecipe] = useState<Record<string, ChatTurn[]>>({});
  const [activeRecipeId, setActiveRecipeId] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const resultsSectionRef = useRef<HTMLElement>(null);
  const formSectionRef = useRef<HTMLElement>(null);

  const handleGenerate = async () => {
    setValidationError(null);
    setApiError(null);

    const trimmedText = ingredientsText.trim();
    if (!photo && !trimmedText) {
      setValidationError(
        inputMode === 'photo'
          ? 'Unggah foto bahan atau ketik bahan yang ada di dapurmu terlebih dahulu.'
          : 'Ketik minimal satu bahan makanan (contoh: telur 2, sawi, mie instan).'
      );
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/recipes/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ingredientsText: trimmedText,
          imageBase64: photo?.base64 || '',
          imageMimeType: photo?.mimeType || 'image/jpeg',
          budget: preferences.budget,
          spiceLevel: preferences.spiceLevel,
          restrictions: preferences.restrictions.trim(),
        }),
      });

      const data = (await response.json()) as Partial<GenerateRecipesResponse> & { error?: string };

      if (!response.ok || !Array.isArray(data.recipes) || data.recipes.length === 0) {
        throw new Error(data.error || 'Gagal membuat resep dari Gemini. Silakan coba lagi.');
      }

      const nextRecipes = data.recipes.slice(0, 3);
      const originalsMap: Record<string, Recipe> = {};
      nextRecipes.forEach((r) => {
        originalsMap[r.id] = r;
      });

      setDetectedIngredients(Array.isArray(data.detectedIngredients) ? data.detectedIngredients : []);
      setRecipes(nextRecipes);
      setOriginalRecipes(originalsMap);
      setModifiedIds({});
      setChatHistoryByRecipe({});

      setTimeout(() => {
        resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : 'Terjadi kendala saat membuat resep. Coba ulangi.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setIngredientsText('');
    setPhoto(null);
    setValidationError(null);
    setApiError(null);
    setDetectedIngredients([]);
    setRecipes([]);
    setOriginalRecipes({});
    setModifiedIds({});
    setChatHistoryByRecipe({});
    setActiveRecipeId(null);
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleRecipeUpdated = (updated: Recipe, userMsg: string, assistantReply: string) => {
    setRecipes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    setModifiedIds((prev) => ({ ...prev, [updated.id]: true }));
    setChatHistoryByRecipe((prev) => ({
      ...prev,
      [updated.id]: [
        ...(prev[updated.id] || []),
        { role: 'user', text: userMsg },
        { role: 'assistant', text: assistantReply },
      ],
    }));
  };

  const handleRestoreOriginal = (recipeId: string) => {
    const orig = originalRecipes[recipeId];
    if (!orig) return;
    setRecipes((prev) => prev.map((r) => (r.id === recipeId ? orig : r)));
    setModifiedIds((prev) => ({ ...prev, [recipeId]: false }));
  };

  const activeRecipe = activeRecipeId
    ? recipes.find((r) => r.id === activeRecipeId) || null
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6EF] text-[#1E1B16]">
      {/* Top Bar Contract: 3 zones, single row, clean */}
      <header className="border-b border-[#E8DFD1] bg-[#FAF6EF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-8">
          <a
            href="#input-bahan"
            className="font-display text-lg font-bold tracking-tight text-[#1E1B16] whitespace-nowrap shrink-0"
          >
            Sisa Jadi Masakan
          </a>

          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#635B50]"
          >
            <a
              href="#input-bahan"
              className="hover:text-[#1E1B16] transition-colors whitespace-nowrap shrink-0"
            >
              Input Bahan
            </a>
            <a
              href="#hasil-resep"
              className="hover:text-[#1E1B16] transition-colors whitespace-nowrap shrink-0"
            >
              Hasil Resep
            </a>
            <a
              href="#tips-hemat"
              className="hover:text-[#1E1B16] transition-colors whitespace-nowrap shrink-0"
            >
              Tips Dapur
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            {recipes.length > 0 ? (
              <button
                type="button"
                onClick={handleReset}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#F3ECE0] hover:bg-[#E7DCCA] text-[#1E1B16] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cari Bahan Baru
              </button>
            ) : (
              <a
                href="#input-bahan"
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1F6E4A] hover:bg-[#17573A] text-white text-xs sm:text-sm font-semibold flex items-center transition-colors whitespace-nowrap shrink-0"
              >
                Mulai Masak
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero & Input Studio */}
        <section
          id="input-bahan"
          ref={formSectionRef}
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 sm:pt-10 sm:pb-14"
        >
          {/* Judul Besar + Subjudul */}
          <div className="mb-6 sm:mb-8 max-w-2xl">
            <h1 className="font-display text-[34px] sm:text-5xl font-bold tracking-tight text-[#1E1B16] leading-[1.1] text-balance">
              Sisa Jadi Masakan
            </h1>
            <p className="mt-2.5 text-base sm:text-lg text-[#5C5347] font-medium">
              Foto bahanmu, jadi resep hemat
            </p>
          </div>

          {/* Balanced Mobile-First to Desktop 2-Column Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
            <div className="lg:col-span-7">
              <IngredientForm
                inputMode={inputMode}
                onInputModeChange={(mode) => {
                  setInputMode(mode);
                  setValidationError(null);
                }}
                ingredientsText={ingredientsText}
                onIngredientsTextChange={(val) => {
                  setIngredientsText(val);
                  if (validationError) setValidationError(null);
                }}
                photo={photo}
                onPhotoChange={(nextPhoto) => {
                  setPhoto(nextPhoto);
                  if (validationError) setValidationError(null);
                }}
                preferences={preferences}
                onPreferencesChange={setPreferences}
                isLoading={isLoading}
                validationError={validationError}
                onSubmit={() => void handleGenerate()}
              />
            </div>

            {/* Editorial Visual Companion (Desktop right column; hidden above-the-fold on small mobile so form stays first) */}
            <aside className="hidden lg:flex lg:col-span-5 flex-col">
              <div className="relative flex-1 rounded-2xl overflow-hidden border border-[#E6DDD0] bg-[#EFE7DA] min-h-[420px]">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE_URL}
                    alt="Bahan dapur rumahan Indonesia: telur, sawi hijau, cabai merah, bawang, tahu, dan daun bawang di atas meja kayu"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F3ECE0] to-[#E6DAC7]">
                    <Utensils className="w-10 h-10 text-[#1F6E4A] mb-3" />
                    <p className="font-display text-lg font-bold text-[#1E1B16]">
                      Olahan Hemat dari Bahan Sisa
                    </p>
                  </div>
                )}

                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1E1B16]/85 via-[#1E1B16]/45 to-transparent p-6 pt-16 text-white">
                  <p className="font-display text-xl font-bold leading-snug text-balance">
                    Kurangi makanan terbuang, hemat belanja harian.
                  </p>
                  <p className="mt-1.5 text-sm text-[#F3ECE0]/90 leading-relaxed">
                    Dapatkan 3 ide masakan lengkap dengan waktu masak, estimasi biaya Rupiah, dan 5 langkah praktis.
                  </p>
                </div>
              </div>
            </aside>
          </div>
        </section>

        {/* Hasil Resep Section */}
        <section
          id="hasil-resep"
          ref={resultsSectionRef}
          aria-live="polite"
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-14"
        >
          {/* API Error State */}
          {apiError && !isLoading && (
            <div
              role="alert"
              className="bg-white border border-[#F5C2C0] rounded-2xl p-6 text-center max-w-xl mx-auto"
            >
              <p className="font-display text-lg font-bold text-[#991B1B] mb-1.5">
                Resep belum bisa dimuat
              </p>
              <p className="text-sm text-[#5C5347] mb-4">{apiError}</p>
              <button
                type="button"
                onClick={() => void handleGenerate()}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#D04A07] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Coba Lagi</span>
              </button>
            </div>
          )}

          {/* Loading Skeleton State */}
          {isLoading && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#1E1B16]">
                    Meracik 3 Resep Hemat...
                  </h2>
                  <p className="text-sm text-[#635B50] mt-0.5">
                    Gemini sedang mencocokkan bahanmu dengan budget {preferences.budget.toLowerCase()} dan level pedas {preferences.spiceLevel.toLowerCase()}.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {[0, 1, 2].map((skeleton) => (
                  <div
                    key={skeleton}
                    className="bg-white border border-[#E6DDD0] rounded-2xl p-6 space-y-4 animate-pulse"
                  >
                    <div className="h-3 w-16 bg-[#EFE7DA] rounded" />
                    <div className="h-6 w-3/4 bg-[#EFE7DA] rounded" />
                    <div className="h-4 w-1/2 bg-[#F4EEE4] rounded" />
                    <hr className="border-[#EFE8DC]" />
                    <div className="space-y-2">
                      <div className="h-3.5 w-full bg-[#F4EEE4] rounded" />
                      <div className="h-3.5 w-5/6 bg-[#F4EEE4] rounded" />
                      <div className="h-3.5 w-4/5 bg-[#F4EEE4] rounded" />
                    </div>
                    <hr className="border-[#EFE8DC]" />
                    <div className="space-y-2.5">
                      <div className="h-3.5 w-full bg-[#F4EEE4] rounded" />
                      <div className="h-3.5 w-11/12 bg-[#F4EEE4] rounded" />
                      <div className="h-3.5 w-10/12 bg-[#F4EEE4] rounded" />
                      <div className="h-3.5 w-full bg-[#F4EEE4] rounded" />
                      <div className="h-3.5 w-4/5 bg-[#F4EEE4] rounded" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Rendered 3 Recipe Cards */}
          {!isLoading && recipes.length > 0 && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#E8DFD1]">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1E1B16]">
                    3 Ide Masakan Untukmu
                  </h2>
                  {detectedIngredients.length > 0 && (
                    <p className="mt-1 text-sm text-[#635B50]">
                      Bahan terdeteksi:{' '}
                      <span className="font-medium text-[#1E1B16]">
                        {detectedIngredients.join(', ')}
                      </span>
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-[#635B50] shrink-0">
                  <span>Budget {preferences.budget}</span>
                  <span aria-hidden="true">·</span>
                  <span>Pedas {preferences.spiceLevel}</span>
                  {preferences.restrictions.trim() && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{preferences.restrictions.trim()}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
                {recipes.map((recipe, idx) => (
                  <RecipeCard
                    key={recipe.id}
                    recipe={recipe}
                    index={idx}
                    isModified={!!modifiedIds[recipe.id]}
                    onAskGemini={(selected) => setActiveRecipeId(selected.id)}
                  />
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Practical Tips Section */}
        <section
          id="tips-hemat"
          className="border-t border-[#E8DFD1] bg-[#F4EEE3]/70"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E1B16] mb-6">
              Cara Maksimalkan Bahan Sisa di Dapur
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
              {KITCHEN_TIPS.map((tip) => (
                <div key={tip.number}>
                  <p className="text-xs font-bold text-[#EA580C] tabular-nums mb-1.5">
                    {tip.number}.
                  </p>
                  <h3 className="font-display text-base font-bold text-[#1E1B16] mb-1.5">
                    {tip.title}
                  </h3>
                  <p className="text-sm text-[#5C5347] leading-relaxed">
                    {tip.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E8DFD1] bg-[#FAF6EF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#73695C]">
          <p className="font-medium text-[#4A433A]">Sisa Jadi Masakan</p>
          <p>Masak hemat setiap hari dari bahan yang sudah ada di rumah.</p>
        </div>
      </footer>

      {/* Tanya Gemini Bottom Sheet / Modal */}
      <AskGeminiSheet
        recipe={activeRecipe}
        originalRecipe={activeRecipe ? originalRecipes[activeRecipe.id] || null : null}
        preferences={preferences}
        history={activeRecipe ? chatHistoryByRecipe[activeRecipe.id] || [] : []}
        onClose={() => setActiveRecipeId(null)}
        onRecipeUpdated={handleRecipeUpdated}
        onRestoreOriginal={handleRestoreOriginal}
      />
    </div>
  );
}

export default App;
