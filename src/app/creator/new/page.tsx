"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Save,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import {
  INITIAL_WIZARD_DATA,
  PatternWizardFormData,
} from "@/components/creator/wizard-types";
import { WizardStep1 } from "@/components/creator/wizard-step-1";
import { WizardStep2 } from "@/components/creator/wizard-step-2";
import { WizardStep3 } from "@/components/creator/wizard-step-3";
import {
  BLOCK_LABEL_FA,
  FIT_LABEL_FA,
  METHOD_LABEL_FA,
} from "@/components/creator/creator-constants";
import { TECHNICAL_FLATS_BY_SLUG } from "@/types/marketplace";
import {
  STUDIO_TRANSFER_STORAGE_KEY,
  parseModificationsParam,
  sanitizeModifications,
  summarizeModificationsFa,
} from "@/lib/drafting/studio-transfer";
import { toPersianDigits } from "@/lib/format";

const STEPS = [
  { step: 1, name: "اطلاعات و نمای مدل" },
  { step: 2, name: "فایل الگو و چاپ" },
  { step: 3, name: "قیمت‌گذاری و درآمد" },
];

const BLOCK_TO_DEFAULTS: Record<
  "BODICE" | "SKIRT" | "SLEEVE" | "TROUSER",
  { category: string; slug: string }
> = {
  BODICE: { category: "OUTERWEAR", slug: "classic-tailored-blazer-coat" },
  SKIRT: { category: "SKIRTS", slug: "a-line-four-panel-skirt" },
  SLEEVE: { category: "TOPS_BLOUSES", slug: "bishop-sleeve-blouse" },
  TROUSER: { category: "TROUSERS", slug: "classic-straight-leg-trousers" },
};

const FIT_TO_EASE: Record<
  "TIGHT" | "CLASSIC" | "LOOSE",
  { bust: number; waist: number; hip: number }
> = {
  TIGHT: { bust: 1.5, waist: 1.0, hip: 2.0 },
  CLASSIC: { bust: 4.0, waist: 3.0, hip: 4.0 },
  LOOSE: { bust: 8.0, waist: 8.0, hip: 10.0 },
};

function NewPatternWizardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status, update } = useSession();

  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<PatternWizardFormData>(INITIAL_WIZARD_DATA);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successBanner, setSuccessBanner] = useState<{
    message: string;
    slug?: string;
    isPublished: boolean;
  } | null>(null);
  const [studioPrefillBanner, setStudioPrefillBanner] = useState<string | null>(null);
  const [hydratedFromParams, setHydratedFromParams] = useState(false);

  // Auth guard
  useEffect(() => {
    if (status === "unauthenticated") {
      const qs = searchParams.toString();
      const callbackUrl = qs ? `/creator/new?${qs}` : "/creator/new";
      router.push(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
    }
  }, [status, router, searchParams]);

  // Pre-fill from /studio (?fromStudio=1&block=...&method=...&fit=...) or custom requests (?title=...)
  useEffect(() => {
    if (hydratedFromParams) return;
    setHydratedFromParams(true);

    const fromStudio = searchParams.get("fromStudio") === "1";
    const rawBlock = (searchParams.get("block") || searchParams.get("baseBlock") || "").toUpperCase();
    const rawMethod = (searchParams.get("method") || "").toUpperCase();
    const rawFit = (searchParams.get("fit") || "").toUpperCase();
    const rawSeam = searchParams.get("seam");
    const rawMods = searchParams.get("mods");
    const rawTitle = searchParams.get("title") || "";

    let cachedPayload: Record<string, any> | null = null;
    if (fromStudio && typeof window !== "undefined") {
      try {
        const stored = sessionStorage.getItem(STUDIO_TRANSFER_STORAGE_KEY);
        if (stored) cachedPayload = JSON.parse(stored);
      } catch {
        cachedPayload = null;
      }
    }

    const updates: Partial<PatternWizardFormData> = {};
    const validBlocks = ["BODICE", "SKIRT", "SLEEVE", "TROUSER"] as const;
    const validMethods = ["MULLER", "METRIC", "GRLAWEIN"] as const;
    const validFits = ["TIGHT", "CLASSIC", "LOOSE"] as const;

    const matchedBlock = validBlocks.find((b) => b === (rawBlock || String(cachedPayload?.blockType || "").toUpperCase()));
    const matchedMethod = validMethods.find((m) => m === (rawMethod || String(cachedPayload?.method || "").toUpperCase()));
    const matchedFit = validFits.find((f) => f === (rawFit || String(cachedPayload?.fitPreference || "").toUpperCase()));
    const parsedSeam = rawSeam !== null ? Number(rawSeam) : Number(cachedPayload?.seamAllowanceCm);
    const hasValidSeam = Number.isFinite(parsedSeam) && parsedSeam >= 0 && parsedSeam <= 3;
    const hydratedMods =
      parseModificationsParam(rawMods) || sanitizeModifications(cachedPayload?.modifications);

    if (rawTitle.trim()) {
      updates.title = rawTitle.trim().slice(0, 150);
    }

    if (fromStudio || matchedBlock || matchedMethod || matchedFit) {
      const targetBlock = matchedBlock || INITIAL_WIZARD_DATA.baseBlock;
      const targetMethod = matchedMethod || INITIAL_WIZARD_DATA.draftingMethod;
      const targetFit = matchedFit || INITIAL_WIZARD_DATA.fitType;
      const blockDefaults = BLOCK_TO_DEFAULTS[targetBlock];
      const flat = TECHNICAL_FLATS_BY_SLUG[blockDefaults.slug];
      const effectiveSeam = hasValidSeam ? parsedSeam : 1.5;

      updates.attachmentType = "PARAMETRIC_PRESET";
      updates.baseBlock = targetBlock;
      updates.draftingMethod = targetMethod;
      updates.fitType = targetFit;
      updates.hasSeamAllowance = effectiveSeam > 0;
      updates.category = blockDefaults.category;
      updates.coverImage = `/images/patterns/${blockDefaults.slug}.svg`;
      if (flat) {
        updates.technicalFlatPresetSlug = blockDefaults.slug;
        updates.technicalFlatFront = flat.front;
        updates.technicalFlatBack = flat.back;
      }
      updates.parametricConfig = {
        baseBlock: targetBlock,
        method: targetMethod,
        seamAllowanceCm: effectiveSeam,
        easeOffsets: FIT_TO_EASE[targetFit],
        modifications: hydratedMods || {},
      };

      if (fromStudio) {
        const modTags = summarizeModificationsFa(hydratedMods);
        const modSuffix = modTags.length > 0 ? ` • تغییرات: ${modTags.join("، ")}` : "";
        setStudioPrefillBanner(
          `تنظیمات استودیو (${BLOCK_LABEL_FA[targetBlock]} • متد ${METHOD_LABEL_FA[targetMethod]} • تن‌خور ${FIT_LABEL_FA[targetFit]}${modSuffix}) به‌طور کامل منتقل شد.`
        );
      }
    }

    if (Object.keys(updates).length > 0) {
      setFormData((prev) => ({ ...prev, ...updates }));
    }
  }, [searchParams, hydratedFromParams]);

  const handleUpdate = (fields: Partial<PatternWizardFormData>) => {
    setFormData((prev) => ({ ...prev, ...fields }));
    setErrors({});
    setSubmitError(null);
  };

  const validateStep = (stepNumber: number): boolean => {
    const nextErrors: Record<string, string> = {};

    if (stepNumber === 1) {
      if (!formData.title.trim()) {
        nextErrors.title = "لطفاً عنوان فارسی الگو را وارد کنید.";
      } else if (formData.title.trim().length > 150) {
        nextErrors.title = "عنوان الگو نباید بیشتر از ۱۵۰ کاراکتر باشد.";
      }
      if (!formData.coverImage.trim()) {
        nextErrors.coverImage = "تصویر کاور مدل الزامی است.";
      }
    } else if (stepNumber === 2) {
      if (formData.attachmentType === "BLUEPRINT_PDF") {
        if (!formData.a4PdfUrl && !formData.a0PdfUrl && !formData.dxfFileUrl) {
          nextErrors.patternFile =
            "لطفاً حداقل یکی از فایل‌های PDF (A4 / A0) یا فایل صنعتی DXF را آپلود کنید.";
        }
      }
      if (formData.supportedSizes.length === 0) {
        nextErrors.supportedSizes = "حداقل یک سایز پشتیبانی‌شده را انتخاب کنید.";
      }
    } else if (stepNumber === 3) {
      if (formData.price < 0) {
        nextErrors.price = "قیمت نمی‌تواند منفی باشد.";
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(currentStep) && currentStep < 3) {
      setCurrentStep((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handlePrev = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const buildApiPayload = (isPublished: boolean) => {
    const isParametric = formData.attachmentType === "PARAMETRIC_PRESET";
    const blueprintPdfUrl = !isParametric
      ? formData.a0PdfUrl || formData.a4PdfUrl || null
      : null;

    let fileFormats: string[] = [];
    if (isParametric || formData.dxfFileUrl) {
      fileFormats = ["A4_PDF", "A0_PDF", "SVG", "DXF"];
    } else {
      if (formData.a4PdfUrl) fileFormats.push("A4_PDF");
      if (formData.a0PdfUrl) fileFormats.push("A0_PDF");
      if (fileFormats.length === 0) {
        fileFormats = ["A4_PDF", "A0_PDF"];
      }
    }

    const cleanedSteps = formData.steps
      .filter((s) => s.title.trim().length > 0)
      .map((s, idx) => ({
        stepOrder: idx + 1,
        title: s.title.trim(),
        description: s.description.trim() || s.title.trim(),
      }));

    return {
      title: formData.title.trim(),
      description:
        formData.description.trim() ||
        `الگوی خیاطی ${formData.title.trim()} طراحی‌شده با متد ${METHOD_LABEL_FA[formData.draftingMethod] || formData.draftingMethod}`,
      category: formData.category,
      baseBlock: formData.baseBlock,
      draftingMethod: formData.draftingMethod,
      fitType: formData.fitType,
      difficulty: formData.difficulty,
      price: Math.max(0, Math.round(formData.price || 0)),
      coverImage: formData.coverImage,
      galleryImages: formData.galleryImages,
      technicalFlatFront: formData.technicalFlatFront,
      technicalFlatBack: formData.technicalFlatBack,
      fabricRequirements: {
        recommendedFabrics:
          formData.recommendedFabrics.length > 0
            ? formData.recommendedFabrics
            : ["کرپ باربی"],
        bolt150cmLengthMeters: formData.bolt150cmLengthMeters,
        bolt110cmLengthMeters: formData.bolt110cmLengthMeters,
      },
      attachmentType: formData.attachmentType,
      parametricConfig: isParametric
        ? {
            baseBlock: formData.baseBlock,
            method: formData.draftingMethod,
            seamAllowanceCm: formData.hasSeamAllowance
              ? formData.parametricConfig.seamAllowanceCm ?? 1.5
              : 0,
            easeOffsets: formData.parametricConfig.easeOffsets,
            modifications: sanitizeModifications(formData.parametricConfig.modifications),
          }
        : formData.dxfFileUrl && formData.dxfMetadata
        ? {
            sourceType: "UPLOADED_DXF",
            dxfAnalysis: formData.dxfMetadata,
          }
        : null,
      blueprintPdfUrl,
      a4PdfUrl: !isParametric ? formData.a4PdfUrl : null,
      a0PdfUrl: !isParametric ? formData.a0PdfUrl : null,
      dxfFileUrl: !isParametric ? formData.dxfFileUrl : null,
      printEnabled: formData.printEnabled,
      printAddonPrice: Math.max(0, Math.round(formData.printAddonPrice || 140000)),
      supportedSizes:
        formData.supportedSizes.length > 0
          ? formData.supportedSizes
          : ["36", "38", "40", "42", "44", "46"],
      hasSeamAllowance: formData.hasSeamAllowance,
      fileFormats,
      isPublished,
      steps: cleanedSteps,
    };
  };

  const submitPattern = async (isPublished: boolean) => {
    setSubmitError(null);
    setSuccessBanner(null);

    if (isPublished) {
      for (const stepNum of [1, 2, 3]) {
        if (!validateStep(stepNum)) {
          setCurrentStep(stepNum);
          setSubmitError("لطفاً موارد مشخص‌شده در فرم را تکمیل کنید.");
          return;
        }
      }
    } else {
      // Saving draft requires at least a pattern title
      if (!validateStep(1)) {
        setCurrentStep(1);
        setSubmitError("برای ذخیره پیش‌نویس، حداقل عنوان فارسی الگو را وارد کنید.");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const payload = buildApiPayload(isPublished);
      const res = await fetch("/api/patterns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success || !json.pattern) {
        throw new Error(json.error || "ثبت الگو در سرور با خطا مواجه شد.");
      }

      if (session?.user?.role === "USER") {
        await update({ user: { role: "CREATOR" } }).catch(() => null);
      }

      const createdSlug: string | undefined = json.pattern.slug;
      setSuccessBanner({
        message: isPublished
          ? "الگوی شما با موفقیت در مارکت‌پلیس دوز منتشر شد! در حال انتقال..."
          : "پیش‌نویس الگو با موفقیت ذخیره شد. در حال بازگشت به پنل طراحان...",
        slug: createdSlug,
        isPublished,
      });

      const targetRoute =
        isPublished && createdSlug ? `/marketplace/${createdSlug}` : "/creator";

      setTimeout(() => {
        router.push(targetRoute);
      }, 900);
    } catch (err: any) {
      setSubmitError(err?.message || "خطای ارتباط با سرور. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50/50 dark:bg-slate-950" dir="rtl">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-teal-600" />
          <span>در حال آماده‌سازی ویزارد انتشار الگو...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/60 dark:bg-slate-950 py-8 px-4 sm:px-6 lg:px-8" dir="rtl">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Link href="/creator" className="hover:text-teal-600 hover:underline">
            پنل فروشندگان
          </Link>
          <span>/</span>
          <span className="font-bold text-slate-900 dark:text-white">ثبت و انتشار الگوی جدید</span>
        </div>

        {/* Studio Prefill Banner */}
        {studioPrefillBanner && (
          <div className="p-4 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-teal-900 dark:text-teal-100 text-xs sm:text-sm font-bold flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-teal-600 shrink-0" />
            <span>{studioPrefillBanner}</span>
          </div>
        )}

        {/* 3-Step Header */}
        <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-black text-slate-900 dark:text-white">
                انتشار الگوی جدید در دوز
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                مرحله {toPersianDigits(currentStep)} از ۳: {STEPS[currentStep - 1].name}
              </p>
            </div>

            <button
              type="button"
              onClick={() => submitPattern(false)}
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 self-start sm:self-auto"
            >
              <Save className="w-3.5 h-3.5" />
              <span>ذخیره پیش‌نویس</span>
            </button>
          </div>

          {/* 3-Step Progress Stepper */}
          <div className="grid grid-cols-3 gap-3">
            {STEPS.map((s) => {
              const isActive = s.step === currentStep;
              const isPassed = s.step < currentStep;
              return (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => {
                    if (s.step < currentStep || validateStep(currentStep)) {
                      setCurrentStep(s.step);
                    }
                  }}
                  className="text-right group"
                >
                  <div
                    className={`h-2 rounded-full transition-all ${
                      isActive
                        ? "bg-teal-600"
                        : isPassed
                        ? "bg-emerald-500"
                        : "bg-slate-200 dark:bg-slate-800"
                    }`}
                  />
                  <div
                    className={`text-xs font-bold mt-2 truncate transition-colors ${
                      isActive
                        ? "text-teal-700 dark:text-teal-300"
                        : isPassed
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200"
                    }`}
                  >
                    {toPersianDigits(s.step)}. {s.name}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Global Error Banner (for steps 1/2 draft save failures) */}
        {submitError && currentStep !== 3 && (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {/* Success Banner */}
        {successBanner && (
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-sm font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{successBanner.message}</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              {successBanner.isPublished && successBanner.slug && (
                <Link
                  href={`/marketplace/${successBanner.slug}`}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  مشاهده در مارکت‌پلیس
                </Link>
              )}
              <Link
                href="/creator"
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 text-emerald-800 dark:text-emerald-200"
              >
                پنل طراحان
              </Link>
            </div>
          </div>
        )}

        {/* Wizard Step Body */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          {currentStep === 1 && (
            <WizardStep1 data={formData} onChange={handleUpdate} errors={errors} />
          )}

          {currentStep === 2 && (
            <WizardStep2 data={formData} onChange={handleUpdate} errors={errors} />
          )}

          {currentStep === 3 && (
            <WizardStep3
              data={formData}
              onChange={handleUpdate}
              errors={errors}
              submitError={submitError}
              onSaveDraft={() => submitPattern(false)}
              onPublish={() => submitPattern(true)}
              isSubmitting={isSubmitting}
            />
          )}

          {/* Navigation Footer */}
          <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handlePrev}
              disabled={currentStep === 1 || isSubmitting}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-30 disabled:pointer-events-none"
            >
              <ArrowRight className="w-4 h-4" />
              <span>مرحله قبل</span>
            </button>

            {currentStep < 3 && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => submitPattern(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  ذخیره پیش‌نویس
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-md shadow-teal-500/20 transition-all"
                >
                  <span>مرحله بعد</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function NewPatternWizardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50/50 dark:bg-slate-950" dir="rtl">
          <div className="text-sm font-bold text-slate-500 animate-pulse">
            در حال بارگذاری ویزارد انتشار الگو...
          </div>
        </div>
      }
    >
      <NewPatternWizardContent />
    </Suspense>
  );
}
