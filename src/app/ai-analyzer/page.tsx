"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  GarmentAnalysis,
  generateHeuristicFallback,
  validateUploadPayload,
} from "@/lib/ai-garment";
import { formatNumber, formatToman, toLatinDigits } from "@/lib/format";
import {
  Sparkles,
  Camera,
  Scissors,
  Wand2,
  X,
  CheckCircle2,
  AlertCircle,
  LogIn,
  BookOpen,
  Loader2,
  ShoppingBag,
} from "lucide-react";

function buildStudioDeepLink(analysis: GarmentAnalysis): string {
  const rawBlock =
    analysis.studioParams?.blockType ||
    analysis.baseBlockRecommendation?.baseBlock ||
    "FITTED_BODICE";
  const blockMap: Record<string, string> = {
    FITTED_BODICE: "BODICE",
    DRESS_COMBO: "BODICE",
    BODICE: "BODICE",
    SKIRT: "SKIRT",
    SLEEVE: "SLEEVE",
    TROUSER: "TROUSER",
  };
  const block = blockMap[rawBlock] || "BODICE";

  const rawMethod =
    analysis.studioParams?.method ||
    analysis.baseBlockRecommendation?.recommendedMethod ||
    "MULLER";
  const method = ["MULLER", "METRIC", "GRLAWEIN"].includes(rawMethod)
    ? rawMethod
    : "MULLER";

  const params = new URLSearchParams({
    block,
    method,
    preset: "ai-extracted",
  });

  if (analysis.studioParams?.fitPreference) {
    params.set("fit", analysis.studioParams.fitPreference);
  }
  if (typeof analysis.studioParams?.seamAllowanceCm === "number") {
    params.set("seam", String(analysis.studioParams.seamAllowanceCm));
  }

  return `/studio?${params.toString()}`;
}

export default function AiAnalyzerPage() {
  const { status: authStatus } = useSession();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<GarmentAnalysis | null>(null);
  const [analysisSource, setAnalysisSource] = useState<
    "GEMINI_VISION" | "HEURISTIC_FALLBACK" | null
  >(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"SPECS" | "STEPS" | "FABRIC" | "MARKET">("SPECS");

  // Custom Pattern Request Modal State
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [reqTitle, setReqTitle] = useState("");
  const [reqDescription, setReqDescription] = useState("");
  const [reqBudget, setReqBudget] = useState("500000");
  const [reqFormat, setReqFormat] = useState<"DIGITAL_AND_PRINT" | "DIGITAL" | "PRINT">(
    "DIGITAL_AND_PRINT"
  );
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqError, setReqError] = useState<string | null>(null);
  const [reqNeedsLogin, setReqNeedsLogin] = useState(false);
  const [reqSuccessId, setReqSuccessId] = useState<string | null>(null);

  const PRESETS = [
    {
      key: "trench_coat",
      title: "بارانی ترنچ کژوال با آستین رگلان",
      category: "مانتو و بارانی",
      image: "/images/patterns/casual-trench-coat-raglan.svg",
      method: "متد مولر",
    },
    {
      key: "evening_gown",
      title: "پیراهن شب مجلسی با برش پرنسسی",
      category: "لباس شب و ماکسی",
      image: "/images/patterns/princess-seam-evening-dress.svg",
      method: "متد گرلاوین",
    },
    {
      key: "blouse",
      title: "شومیز یقه مردانه با آستین بیشاپ",
      category: "شومیز و بلوز",
      image: "/images/patterns/bishop-sleeve-blouse.svg",
      method: "متد متریک",
    },
    {
      key: "tailored_trousers",
      title: "شلوار راسته کلاسیک با خط اتو",
      category: "شلوار فاستونی",
      image: "/images/patterns/classic-straight-leg-trousers.svg",
      method: "متد مولر",
    },
  ];

  // Prefill custom request form whenever modal opens
  const openCustomRequestModal = () => {
    if (!analysisResult) return;
    setReqTitle(`الگوی اختصاصی ${analysisResult.silhouette.persianName}`);
    setReqDescription(
      [
        `مدل درخواستی: ${analysisResult.silhouette.persianName}`,
        `یقه: ${analysisResult.neckline.type}`,
        `آستین: ${analysisResult.sleeves.persianName}`,
        `برش‌ها: ${
          analysisResult.dartsAndPleats.princessSeam
            ? "دارای برش پرنسسی / عصایی"
            : analysisResult.dartsAndPleats.frontDarts.join("، ")
        }`,
        `سایز / اندازه‌های مورد نظر من: سایز ۳۸ الی ۴۲ (لطفاً سایزبندی استاندارد لحاظ شود)`,
      ].join("\n")
    );
    setReqBudget("500000");
    setReqFormat("DIGITAL_AND_PRINT");
    setReqError(null);
    setReqNeedsLogin(false);
    setReqSuccessId(null);
    setCustomModalOpen(true);
  };

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setCustomModalOpen(false);
    }
    if (customModalOpen) {
      document.addEventListener("keydown", onKeyDown);
      return () => document.removeEventListener("keydown", onKeyDown);
    }
  }, [customModalOpen]);

  const handleSelectPreset = async (presetKey: string) => {
    setIsAnalyzing(true);
    setErrorMessage(null);
    setPreviewUrl(PRESETS.find((p) => p.key === presetKey)?.image || null);
    setSelectedFile(null);

    try {
      const res = await fetch("/api/analyze-garment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preset: presetKey }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "خطا در تحلیل تصویر لباس");
      }

      setAnalysisResult(json.data);
      setAnalysisSource(json.source);
    } catch {
      const fallback = generateHeuristicFallback(presetKey);
      setAnalysisResult(fallback);
      setAnalysisSource("HEURISTIC_FALLBACK");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
  };

  const processSelectedFile = (file: File) => {
    const val = validateUploadPayload({ size: file.size, mimeType: file.type });
    if (!val.valid) {
      setErrorMessage(val.error || "فایل نامعتبر است");
      return;
    }

    setErrorMessage(null);
    setSelectedFile(file);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    analyzeUploadedFile(file);
  };

  const analyzeUploadedFile = async (file: File) => {
    setIsAnalyzing(true);
    setErrorMessage(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/analyze-garment", {
        method: "POST",
        body: formData,
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "خطا در تحلیل هوش مصنوعی");
      }

      setAnalysisResult(json.data);
      setAnalysisSource(json.source);
    } catch {
      const fallback = generateHeuristicFallback("trench_coat");
      setAnalysisResult(fallback);
      setAnalysisSource("HEURISTIC_FALLBACK");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmitCustomRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqError(null);
    setReqNeedsLogin(false);

    if (authStatus === "unauthenticated") {
      setReqNeedsLogin(true);
      setReqError("برای ثبت سفارش الگوسازی اختصاصی ابتدا وارد حساب کاربری خود شوید.");
      return;
    }

    if (reqTitle.trim().length < 2) {
      setReqError("عنوان سفارش را وارد کنید (حداقل ۲ حرف).");
      return;
    }
    if (reqDescription.trim().length < 5) {
      setReqError("توضیحات مدل و اندازه‌های مورد نیاز را بنویسید.");
      return;
    }

    const numericBudget = Math.max(0, parseInt(toLatinDigits(reqBudget) || "0", 10) || 0);

    setReqSubmitting(true);
    try {
      let referenceImageUrl: string | null = null;
      if (selectedFile) {
        try {
          const uploadForm = new FormData();
          uploadForm.append("file", selectedFile);
          uploadForm.append("kind", "image");
          uploadForm.append("folder", "custom-requests");
          const uploadRes = await fetch("/api/upload", {
            method: "POST",
            body: uploadForm,
          });
          if (uploadRes.ok) {
            const uploadData = await uploadRes.json();
            if (uploadData?.url) referenceImageUrl = uploadData.url;
          }
        } catch {
          referenceImageUrl = null;
        }
      } else if (previewUrl && previewUrl.startsWith("/images/")) {
        referenceImageUrl = previewUrl;
      }

      const res = await fetch("/api/custom-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: reqTitle.trim(),
          description: reqDescription.trim(),
          referenceImageUrl,
          budgetToman: numericBudget,
          preferredFormat: reqFormat,
          aiSummary: analysisResult,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        setReqNeedsLogin(true);
        setReqError(data.error || "برای ثبت درخواست ابتدا وارد شوید.");
        return;
      }

      if (!res.ok || !data.request) {
        setReqError(data.error || "خطا در ثبت سفارش الگوسازی اختصاصی.");
        return;
      }

      setReqSuccessId(data.request.id);
    } catch {
      setReqError("خطا در برقراری ارتباط با سرور.");
    } finally {
      setReqSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-slate-50/50 dark:bg-slate-950 py-10 px-4 sm:px-6 lg:px-8"
      dir="rtl"
    >
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header Hero */}
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 text-xs font-bold">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            <span>دستیار هوش مصنوعی مهندسی معکوس الگو (AI Outfit Assistant)</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
            تبدیل عکس ژورنال و لباس به الگوی دوخت دقیق
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            عکس هر لباسی را بارگذاری کنید؛ هوش مصنوعی دوز سیلوئت، یقه، آستین، برش‌های پرنسسی و متد پیشنهادی را استخراج کرده و به{" "}
            <strong className="text-foreground">استودیو آنلاین</strong> یا{" "}
            <strong className="text-foreground">ثبت سفارش الگوی اختصاصی از طراحان</strong> متصل می‌کند.
          </p>
        </div>

        {/* Dropzone & Presets Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Dropzone Upload Card */}
          <div className="lg:col-span-7 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              بارگذاری تصویر لباس
            </h2>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              className={`relative border-2 border-dashed rounded-2xl p-8 text-center transition-all flex flex-col items-center justify-center min-h-[220px] ${
                previewUrl
                  ? "border-teal-500/50 bg-teal-50/10"
                  : "border-slate-200 dark:border-slate-800 hover:border-teal-500/50 bg-slate-50/50 dark:bg-slate-900/50"
              }`}
            >
              {previewUrl ? (
                <div className="relative group max-h-60 rounded-xl overflow-hidden shadow-md bg-white p-2">
                  <img
                    src={previewUrl}
                    alt="لباس انتخاب شده"
                    className="max-h-56 object-contain mx-auto"
                  />
                  <div className="absolute inset-0 bg-slate-900/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <label className="cursor-pointer px-4 py-2 rounded-xl bg-white text-slate-900 text-xs font-bold shadow-lg">
                      تغییر تصویر
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-teal-50 dark:bg-teal-950/40 text-teal-600 flex items-center justify-center mx-auto">
                    <Camera className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                      عکس لباس را به این کادر بکشید و رها کنید
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      یا از حافظه سیستم تصویر را انتخاب نمایید (حداکثر ۱۰ مگابایت — JPG، PNG، WebP)
                    </p>
                  </div>
                  <label className="inline-block cursor-pointer px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-extrabold hover:bg-slate-800 transition-all shadow-md">
                    انتخاب فایل از سیستم
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
              )}
            </div>

            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 text-xs font-bold">
                {errorMessage}
              </div>
            )}
          </div>

          {/* 1-Click Sample Presets Gallery */}
          <div className="lg:col-span-5 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                آزمون سریع با کمد نمونه دوز
              </h2>
              <span className="text-[11px] text-teal-600 font-semibold">تحلیل ۱ کلیکی</span>
            </div>

            <div className="space-y-2.5">
              {PRESETS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => handleSelectPreset(p.key)}
                  className="w-full text-right p-3 rounded-2xl border border-slate-100 dark:border-slate-800 hover:border-teal-500/40 bg-slate-50/40 dark:bg-slate-800/40 hover:bg-teal-50/30 transition-all flex items-center justify-between group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-white dark:bg-slate-800 border overflow-hidden shrink-0 p-1">
                      <img
                        src={p.image}
                        alt={p.title}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-teal-600 transition-colors">
                        {p.title}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {p.category} • {p.method}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs text-slate-400 group-hover:text-teal-600 font-bold">
                    ←
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Loading Spinner */}
        {isAnalyzing && (
          <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-4 shadow-sm animate-pulse">
            <div className="w-12 h-12 rounded-full border-4 border-teal-500 border-t-transparent animate-spin mx-auto" />
            <div>
              <div className="text-base font-bold text-slate-900 dark:text-white">
                در حال پردازش و استخراج هندسه الگو با مدل بینایی ماشین...
              </div>
              <p className="text-xs text-slate-400 mt-1">
                تفکیک یقه، محاسبه زاویه رگلان، شناسایی درزهای پرنسسی و انطباق با جدول اندازه‌ها
              </p>
            </div>
          </div>
        )}

        {/* Structured Results Display Box */}
        {analysisResult && !isAnalyzing && (
          <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-8 animate-in fade-in duration-300">
            {/* Results Header with Studio Bridge + Custom Request CTA */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-black text-slate-900 dark:text-white">
                    نتایج مهندسی معکوس و مشخصات ساختاری لباس
                  </h2>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-800">
                    ضریب اطمینان: {formatNumber(Math.round(analysisResult.confidenceScore * 100))}٪
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  منبع محاسبات:{" "}
                  {analysisSource === "GEMINI_VISION"
                    ? "بینایی هوش مصنوعی Gemini 1.5 Flash Vision"
                    : "موتور تحلیلی ساختارگرای دوز (Heuristic Engine)"}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={openCustomRequestModal}
                  className="px-5 py-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs sm:text-sm shadow-md shadow-amber-500/20 transition-all flex items-center justify-center gap-2"
                >
                  <Wand2 className="h-4 w-4" />
                  <span>ثبت سفارش الگوسازی اختصاصی این مدل</span>
                </button>

                <Link
                  href={buildStudioDeepLink(analysisResult)}
                  className="px-5 py-3 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-teal-500/20 transition-all flex items-center justify-center gap-2"
                >
                  <Scissors className="h-4 w-4" />
                  <span>طراحی مستقیم در استودیو دوز</span>
                </Link>
              </div>
            </div>

            {/* Immediate Ready-to-Buy Marketplace Matches Banner (High-Intent Buyer Shortcut) */}
            {analysisResult.matchingMarketplacePatterns?.length > 0 && (
              <div className="rounded-2xl border-2 border-primary/25 bg-primary/5 p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="h-4 w-4 text-primary" />
                    <h3 className="text-sm font-black text-foreground">
                      الگوهای آماده و قابل خرید فوری مشابه این مدل:
                    </h3>
                  </div>
                  <Link
                    href="/marketplace"
                    className="text-xs font-bold text-primary hover:underline"
                  >
                    مشاهده همه الگوهای بازار ←
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {analysisResult.matchingMarketplacePatterns.map((pat) => (
                    <div
                      key={pat.id}
                      className="p-4 rounded-xl border bg-card shadow-sm flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-extrabold text-xs sm:text-sm text-foreground truncate">
                          {pat.title}
                        </div>
                        <div className="text-[11px] text-emerald-600 font-bold mt-0.5">
                          میزان تطابق با عکس: {formatNumber(Math.round(pat.similarityScore * 100))}٪
                        </div>
                      </div>
                      <Link
                        href={`/marketplace/${pat.slug}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-extrabold transition-colors shrink-0"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        <span>مشاهده و خرید</span>
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Results Navigation Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-slate-100 dark:border-slate-800 pb-3 text-xs font-bold">
              <button
                type="button"
                onClick={() => setActiveTab("SPECS")}
                className={`px-4 py-2 rounded-xl transition-all ${
                  activeTab === "SPECS"
                    ? "bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 shadow-sm"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                کالبدشناسی و ساختار (سیلوئت و یقه)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("STEPS")}
                className={`px-4 py-2 rounded-xl transition-all ${
                  activeTab === "STEPS"
                    ? "bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 shadow-sm"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                مراحل ترسیم فنی ({formatNumber(analysisResult.draftingSteps.length)} گام)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("FABRIC")}
                className={`px-4 py-2 rounded-xl transition-all ${
                  activeTab === "FABRIC"
                    ? "bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 shadow-sm"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                راهنمای مصرف پارچه
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("MARKET")}
                className={`px-4 py-2 rounded-xl transition-all ${
                  activeTab === "MARKET"
                    ? "bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 shadow-sm"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                الگوهای آماده مشابه
              </button>
            </div>

            {/* TAB 1: Specs */}
            {activeTab === "SPECS" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="p-5 rounded-2xl bg-slate-50/50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-bold text-slate-400">سیلوئت و فرم کلی</div>
                  <div className="text-sm font-black text-slate-900 dark:text-white">
                    {analysisResult.silhouette.persianName}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {analysisResult.silhouette.description}
                  </p>
                  <div className="pt-2 text-[11px] text-teal-600 font-mono font-bold">
                    تیپ فرم: {analysisResult.silhouette.type}
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-slate-50/50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-bold text-slate-400">طراحی یقه و سجاف</div>
                  <div className="text-sm font-black text-slate-900 dark:text-white">
                    {analysisResult.neckline.type}
                  </div>
                  {analysisResult.neckline.instructions && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {analysisResult.neckline.instructions}
                    </p>
                  )}
                  <div className="pt-2 text-[11px] text-slate-600 dark:text-slate-400">
                    پهنای استاندارد سجاف:{" "}
                    <span className="font-bold font-mono">
                      {formatNumber(analysisResult.neckline.facingWidthCm)} سانتی‌متر
                    </span>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-slate-50/50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-bold text-slate-400">فرم آستین و مچی</div>
                  <div className="text-sm font-black text-slate-900 dark:text-white">
                    {analysisResult.sleeves.persianName}
                  </div>
                  {analysisResult.sleeves.capHeightAdjustment && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {analysisResult.sleeves.capHeightAdjustment}
                    </p>
                  )}
                  {analysisResult.sleeves.cuffType && (
                    <div className="text-xs text-slate-600 dark:text-slate-400 pt-1">
                      نوع مچی: {analysisResult.sleeves.cuffType}
                    </div>
                  )}
                </div>

                <div className="p-5 rounded-2xl bg-slate-50/50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-bold text-slate-400">ساسون‌ها و برش‌های کالبدی</div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-slate-900 dark:text-white">
                      {analysisResult.dartsAndPleats.princessSeam
                        ? "دارای برش پرنسسی / عصایی"
                        : "ساسون‌های کلاسیک"}
                    </span>
                  </div>
                  {analysisResult.dartsAndPleats.frontDarts?.length > 0 && (
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      برش‌های جلو: {analysisResult.dartsAndPleats.frontDarts.join("، ")}
                    </div>
                  )}
                  {analysisResult.dartsAndPleats.waistSuppression && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                      میزان تنگی کمر: {analysisResult.dartsAndPleats.waistSuppression}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: Drafting Steps */}
            {activeTab === "STEPS" && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-teal-50/50 dark:bg-teal-950/20 border border-teal-100 dark:border-teal-900/40">
                  <div className="font-bold text-sm text-teal-950 dark:text-teal-200">
                    متد پیشنهادی: {analysisResult.baseBlockRecommendation.recommendedMethod} بر پایه{" "}
                    {analysisResult.baseBlockRecommendation.baseBlock}
                  </div>
                  <p className="text-xs text-teal-700 dark:text-teal-300 mt-1">
                    {analysisResult.baseBlockRecommendation.rationale}
                  </p>
                </div>

                <div className="space-y-3">
                  {analysisResult.draftingSteps.map((step) => (
                    <div
                      key={step.stepNumber}
                      className="p-4 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40 space-y-2"
                    >
                      <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
                        <span className="w-6 h-6 rounded-lg bg-teal-500 text-white text-xs flex items-center justify-center font-mono">
                          {formatNumber(step.stepNumber)}
                        </span>
                        <span>{step.title}</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pr-8">
                        {step.description}
                      </p>
                      {step.modifications?.length > 0 && (
                        <div className="pr-8 flex flex-wrap gap-2 pt-1">
                          {step.modifications.map((m, idx) => (
                            <span
                              key={idx}
                              className="text-[11px] px-2.5 py-1 rounded-md bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-mono"
                            >
                              • {m}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: Fabric Guide */}
            {activeTab === "FABRIC" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-5 rounded-2xl bg-teal-50/40 dark:bg-teal-950/20 border border-teal-100 dark:border-teal-900/30">
                    <div className="text-xs text-teal-700 dark:text-teal-300 font-bold">
                      پارچه استاندارد عرض ۱۵۰ سانتی‌متر
                    </div>
                    <div className="text-2xl font-black text-teal-900 dark:text-white mt-1">
                      {formatNumber(analysisResult.fabricRecommendations.estimatedLengthMeters150cm)}{" "}
                      <span className="text-xs font-normal">متر</span>
                    </div>
                    <div className="text-xs text-teal-600 mt-1">چیدمان بهینه دو تکه</div>
                  </div>

                  <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                    <div className="text-xs text-slate-400 font-bold">
                      پارچه عرض ۱۱۰ سانتی‌متر (پارچه‌های سنتی/ابریشم)
                    </div>
                    <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                      {formatNumber(analysisResult.fabricRecommendations.estimatedLengthMeters110cm)}{" "}
                      <span className="text-xs font-normal">متر</span>
                    </div>
                    <div className="text-xs text-slate-400 mt-1">نیاز به متراژ بالاتر به دلیل عرض کم</div>
                  </div>
                </div>

                <div className="p-5 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="text-xs font-bold text-slate-400">پارچه‌های توصیه شده</div>
                  <div className="flex flex-wrap gap-2">
                    {analysisResult.fabricRecommendations.primaryFabrics.map((f, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-4 text-xs text-slate-500 pt-2">
                    <span>
                      کشش مورد نیاز:{" "}
                      <strong className="font-mono">
                        {analysisResult.fabricRecommendations.requiredStretch}
                      </strong>
                    </span>
                    <span>•</span>
                    <span>
                      نیاز به آستردوزی:{" "}
                      <strong>
                        {analysisResult.fabricRecommendations.liningRequired ? "بله" : "خیر"}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: Matching Marketplace Patterns */}
            {activeTab === "MARKET" && (
              <div className="space-y-4">
                {analysisResult.matchingMarketplacePatterns?.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {analysisResult.matchingMarketplacePatterns.map((pat) => (
                      <div
                        key={pat.id}
                        className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-bold text-sm text-slate-900 dark:text-white">
                            {pat.title}
                          </div>
                          <div className="text-xs text-emerald-600 font-bold mt-1">
                            میزان شباهت: {formatNumber(Math.round(pat.similarityScore * 100))}٪
                          </div>
                        </div>
                        <Link
                          href={`/marketplace/${pat.slug}`}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-colors shrink-0"
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          <span>مشاهده الگو</span>
                        </Link>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-xs text-slate-400">
                    الگوی مشابهی در مارکت‌پلیس یافت نشد. می‌توانید سفارش الگوی اختصاصی ثبت کنید!
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Custom Pattern Request Modal */}
      {customModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl border bg-card p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <Wand2 className="h-5 w-5 text-amber-600" />
                <h3 className="text-base font-black text-foreground">
                  ثبت سفارش الگوسازی اختصاصی این مدل
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCustomModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground"
                aria-label="بستن"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {reqSuccessId ? (
              <div className="py-4 text-center space-y-4">
                <div className="h-14 w-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <h4 className="text-lg font-black text-foreground">
                  سفارش الگوسازی اختصاصی شما ثبت شد!
                </h4>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  درخواست شما به همراه مشخصات هوش مصنوعی برای طراحان تاییدشده دوز ارسال شد و می‌توانید وضعیت آن را در بخش «کتابخانه و سفارش‌های من» پیگیری کنید.
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                  <Link
                    href="/library"
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-xs font-extrabold text-primary-foreground shadow-sm"
                  >
                    <BookOpen className="h-4 w-4" />
                    <span>مشاهده در کتابخانه و سفارش‌ها</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setCustomModalOpen(false)}
                    className="flex-1 rounded-xl border px-4 py-3 text-xs font-bold text-foreground hover:bg-muted"
                  >
                    بستن
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitCustomRequest} className="space-y-4">
                {reqError && (
                  <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3 space-y-2 text-xs text-rose-700 dark:text-rose-300 font-medium">
                    <div className="flex items-center gap-1.5">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{reqError}</span>
                    </div>
                    {reqNeedsLogin && (
                      <Link
                        href={`/login?callbackUrl=${encodeURIComponent("/ai-analyzer")}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 text-white px-3 py-1.5 text-[11px] font-bold"
                      >
                        <LogIn className="h-3.5 w-3.5" />
                        <span>ورود به حساب کاربری</span>
                      </Link>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground">عنوان سفارش الگو</label>
                  <input
                    type="text"
                    value={reqTitle}
                    onChange={(e) => setReqTitle(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground">
                    توضیحات، سایزبندی یا اندازه‌های اختصاصی
                  </label>
                  <textarea
                    rows={4}
                    value={reqDescription}
                    onChange={(e) => setReqDescription(e.target.value)}
                    className="w-full rounded-xl border bg-background p-3 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-amber-500"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-foreground">
                      بودجه پیشنهادی (تومان)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      inputMode="numeric"
                      value={reqBudget}
                      onChange={(e) => setReqBudget(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    <div className="flex flex-wrap gap-1">
                      {[350000, 500000, 800000].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setReqBudget(String(val))}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-muted hover:bg-amber-100 text-foreground font-bold"
                        >
                          {formatToman(val)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-foreground">فرمت تحویل دلخواه</label>
                    <select
                      value={reqFormat}
                      onChange={(e) =>
                        setReqFormat(
                          e.target.value as "DIGITAL_AND_PRINT" | "DIGITAL" | "PRINT"
                        )
                      }
                      className="w-full rounded-xl border bg-background px-3 py-2.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      <option value="DIGITAL_AND_PRINT">فایل دیجیتال + نسخه چاپی پستی</option>
                      <option value="DIGITAL">فقط فایل دیجیتال (PDF / DXF)</option>
                      <option value="PRINT">فقط نسخه پرینت‌شده پلاتر A0</option>
                    </select>
                  </div>
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="submit"
                    disabled={reqSubmitting}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 px-5 py-3 text-xs sm:text-sm font-extrabold text-white shadow-md transition-colors"
                  >
                    {reqSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>در حال ثبت سفارش...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        <span>ثبت نهایی سفارش اختصاصی</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomModalOpen(false)}
                    className="rounded-xl border px-4 py-3 text-xs font-bold text-foreground hover:bg-muted"
                  >
                    انصراف
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
