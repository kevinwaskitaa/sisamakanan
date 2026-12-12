import React, { useEffect, useRef, useState } from 'react';
import { Loader2, RotateCcw, Send, X } from 'lucide-react';
import type { ChatTurn, ModifyRecipeResponse, Recipe, RecipePreferences } from '../types';

const QUICK_PROMPTS = [
  'Buat lebih hemat lagi',
  'Buat tanpa minyak / direbus saja',
  'Buat lebih cepat di bawah 10 menit',
  'Ubah jadi ramah anak (tidak pedas)',
  'Tambahkan porsi jadi 4 orang',
];

interface AskGeminiSheetProps {
  recipe: Recipe | null;
  originalRecipe: Recipe | null;
  preferences: RecipePreferences;
  history: ChatTurn[];
  onClose: () => void;
  onRecipeUpdated: (updated: Recipe, userMsg: string, assistantReply: string) => void;
  onRestoreOriginal: (recipeId: string) => void;
}

export const AskGeminiSheet: React.FC<AskGeminiSheetProps> = ({
  recipe,
  originalRecipe,
  preferences,
  history,
  onClose,
  onRecipeUpdated,
  onRestoreOriginal,
}) => {
  const [instruction, setInstruction] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!recipe) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    const timer = setTimeout(() => inputRef.current?.focus(), 120);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(timer);
    };
  }, [recipe, onClose]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history, isSending]);

  if (!recipe) return null;

  const isModified =
    originalRecipe !== null &&
    (originalRecipe.name !== recipe.name ||
      originalRecipe.cookTime !== recipe.cookTime ||
      originalRecipe.estimatedCost !== recipe.estimatedCost ||
      originalRecipe.steps.join('|') !== recipe.steps.join('|') ||
      originalRecipe.ingredients.join('|') !== recipe.ingredients.join('|'));

  const submitInstruction = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isSending) return;

    setIsSending(true);
    setError(null);
    setInstruction('');

    try {
      const res = await fetch('/api/recipes/modify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipe,
          instruction: trimmed,
          preferences,
          history,
        }),
      });

      const data = (await res.json()) as Partial<ModifyRecipeResponse> & { error?: string };

      if (!res.ok || !data.updatedRecipe) {
        throw new Error(data.error || 'Gagal mengubah resep. Silakan coba lagi.');
      }

      onRecipeUpdated(
        data.updatedRecipe,
        trimmed,
        data.reply || 'Resep sudah diperbarui sesuai permintaanmu.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat menghubungi Gemini.');
      setInstruction(trimmed);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitInstruction(instruction);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1E1B16]/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tanya-gemini-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg bg-[#FAF6EF] sm:bg-white rounded-t-3xl sm:rounded-2xl border-t sm:border border-[#E6DDD0] shadow-2xl flex flex-col max-h-[88vh] overflow-hidden">
        {/* Grab handle on mobile */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-[#D8CCB9]" />
        </div>

        {/* Sheet Header */}
        <div className="px-5 py-4 border-b border-[#EAE2D6] bg-white flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#EA580C] mb-0.5">
              Tanya Gemini · Ubah Resep
            </p>
            <h3
              id="tanya-gemini-title"
              className="font-display text-lg font-bold text-[#1E1B16] truncate"
            >
              {recipe.name}
            </h3>
            <p className="text-xs text-[#635B50] tabular-nums mt-0.5">
              {recipe.cookTime} · {recipe.estimatedCost} · {recipe.servings}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel Tanya Gemini"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 rounded-xl text-[#635B50] hover:text-[#1E1B16] hover:bg-[#F3ECE0] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Quick Edit Suggestions */}
          <div>
            <p className="text-xs font-semibold text-[#635B50] mb-2">
              Pilih ubahan cepat atau ketik sendiri di bawah:
            </p>
            <div className="flex flex-wrap gap-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={isSending}
                  onClick={() => void submitInstruction(q)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-[#E2D8C8] hover:border-[#EA580C] hover:text-[#B84308] text-xs font-medium text-[#2B261F] transition-colors text-left cursor-pointer disabled:opacity-60"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Chat History */}
          {history.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-[#EAE2D6]">
              {history.map((turn, i) => (
                <div
                  key={`turn-${i}`}
                  className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      turn.role === 'user'
                        ? 'bg-[#EA580C] text-white'
                        : 'bg-white border border-[#E6DDD0] text-[#1E1B16]'
                    }`}
                  >
                    <p>{turn.text}</p>
                    {turn.role === 'assistant' && (
                      <p className="mt-1 text-[11px] font-medium text-[#1F6E4A]">
                        Kartu resep sudah otomatis diperbarui.
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {isSending && (
            <div className="flex items-center gap-2 text-xs font-medium text-[#635B50] py-1">
              <Loader2 className="w-4 h-4 animate-spin text-[#EA580C]" />
              <span>Gemini sedang menyesuaikan resep untukmu...</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]"
            >
              {error}
            </div>
          )}

          {isModified && (
            <div className="pt-1 flex justify-start">
              <button
                type="button"
                disabled={isSending}
                onClick={() => onRestoreOriginal(recipe.id)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#635B50] hover:text-[#1E1B16] hover:bg-[#EFE7DA] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Kembalikan ke resep awal</span>
              </button>
            </div>
          )}
        </div>

        {/* Input Footer */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-[#EAE2D6] bg-white flex items-center gap-2"
        >
          <input
            ref={inputRef}
            type="text"
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            disabled={isSending}
            placeholder="Misal: Ganti sawi dengan kol, atau kurangi minyak"
            className="flex-1 min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#FCF9F4] border border-[#E6DDD0] text-sm text-[#1E1B16] placeholder:text-[#8C8275] focus:outline-none focus:border-[#EA580C] focus:ring-2 focus:ring-[#EA580C]/15"
          />
          <button
            type="submit"
            disabled={isSending || !instruction.trim()}
            aria-label="Kirim permintaan ubah resep"
            className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#D04A07] disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4 shrink-0" />
            <span>Ubah</span>
          </button>
        </form>
      </div>
    </div>
  );
};
