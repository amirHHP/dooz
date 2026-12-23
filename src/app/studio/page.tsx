'use client';

import React, { useState, useEffect, useMemo, useRef, Suspense, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  BlockType,
  DraftingMethod,
  FitPreference,
  PatternGeometry,
  PatternModifications,
  PostureAdjustments,
} from '@/types/drafting';
import { SEEDED_PATTERNS } from '@/types/marketplace';
import {
  draftPattern,
  computeGradingNest,
  gradeMeasurementsForSize,
  buildStudioToWizardUrl,
  parseModificationsParam,
  applyCustomCanvasEdits,
  exportA4TiledPdf,
  exportA0PlotterPdf,
  generatePatternSvg,
  generateAAMADxf,
  STUDIO_TRANSFER_STORAGE_KEY,
  type CustomDrawnLine,
} from '@/lib/drafting';
import { StudioCanvas } from '@/components/studio/canvas';
import { StudioTimelinePlayer } from '@/components/studio/timeline-player';
import { StudioSidebar } from '@/components/studio/sidebar';
import { ProjectorModal } from '@/components/studio/projector-modal';
import { BlockThumbnail } from '@/components/studio/modeling-visuals';
import {
  BLOCK_OPTIONS,
  DEFAULT_STUDIO_MEASUREMENTS,
  IranianSizePreset,
  mapMeasurementsToStudio,
  METHOD_OPTIONS,
  normalizeBlockType,
  normalizeDraftingMethod,
  normalizeFitPreference,
  SeamAllowanceValue,
  StudioMode,
} from '@/components/studio/constants';
import { toPersianDigits } from '@/lib/format';
import {
  Scissors,
  GraduationCap,
  X,
  AlertCircle,
  Save,
  CheckCircle2,
  Users,
  ChevronDown,
  Store,
  Sparkles,
  Loader2,
  LogIn,
  FilePlus2,
  Undo2,
  Redo2,
  Projector,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react';

interface ClientSummary {
  id: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  fitPreference?: FitPreference;
  postureTags?: string[];
  measurements?: Record<string, number>;
}

interface ActivePresetMeta {
  title: string;
  slug?: string;
  easeOffsets?: Record<string, number>;
  isAiExtracted?: boolean;
}

interface FeedbackBanner {
  type: 'success' | 'error' | 'auth';
  message: string;
}

function buildDefaultDraftTitle(block: BlockType, method: DraftingMethod, clientName?: string) {
  const blockName = BLOCK_OPTIONS.find((b) => b.id === block)?.fullLabel || 'الگو';
  const methodName = METHOD_OPTIONS.find((m) => m.id === method)?.label || 'مولر';
  return clientName ? `${blockName} ${methodName} - ${clientName}` : `${blockName} (${methodName})`;
}

function parseSeamAllowance(val: unknown, fallback: SeamAllowanceValue = 1.5): SeamAllowanceValue {
  const num = Number(val);
  if (num === 0 || num === 1 || num === 1.5 || num === 2) return num;
  return fallback;
}

function StudioContent() {
  const searchParams = useSearchParams();
  const queryClientId = searchParams.get('clientId');
  const queryDraftId = searchParams.get('draftId');
  const queryPreset = searchParams.get('preset');
  const queryRawBlock = searchParams.get('block') || searchParams.get('baseBlock');
  const queryMethod = searchParams.get('method');
  const queryFit = searchParams.get('fit');
  const querySeam = searchParams.get('seam');
  const queryMode = searchParams.get('mode');
  const queryMods = searchParams.get('mods');

  // Core Drafting State
  const [blockType, setBlockType] = useState<BlockType>(() =>
    normalizeBlockType(queryRawBlock, 'SKIRT')
  );
  const [method, setMethod] = useState<DraftingMethod>(() =>
    normalizeDraftingMethod(queryMethod, 'MULLER')
  );
  const [fitPreference, setFitPreference] = useState<FitPreference>(() =>
    normalizeFitPreference(queryFit, 'CLASSIC')
  );
  const [posture, setPosture] = useState<PostureAdjustments>({});
  const [modifications, setModifications] = useState<PatternModifications>(() =>
    parseModificationsParam(queryMods) || {}
  );
  const [measurements, setMeasurements] = useState<Record<string, number>>(
    DEFAULT_STUDIO_MEASUREMENTS
  );
  const [selectedSizePreset, setSelectedSizePreset] = useState<string | null>('38');

  // Dual Mode & Cut Settings State
  const [studioMode, setStudioMode] = useState<StudioMode>(() => {
    const m = queryMode?.toUpperCase();
    if (m === 'EDUCATIONAL' || m === 'EDU') return 'EDUCATIONAL';
    return 'CUT_READY';
  });
  const [seamAllowanceCm, setSeamAllowanceCm] = useState<SeamAllowanceValue>(() =>
    parseSeamAllowance(querySeam, 1.5)
  );
  const [separatePieces, setSeparatePieces] = useState<boolean>(true);
  const [showA4Tiling, setShowA4Tiling] = useState<boolean>(false);
  const [showGradingNest, setShowGradingNest] = useState<boolean>(false);
  const [gradingGirthStepCm, setGradingGirthStepCm] = useState<number>(4);
  const [projectorOpen, setProjectorOpen] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [fullscreenSidebarOpen, setFullscreenSidebarOpen] = useState<boolean>(true);
  const [customContours, setCustomContours] = useState<Record<number, string>>({});
  const [customLines, setCustomLines] = useState<CustomDrawnLine[]>([]);

  // Undo / Redo History Stack
  interface HistorySnapshot {
    blockType: BlockType;
    method: DraftingMethod;
    fitPreference: FitPreference;
    seamAllowanceCm: SeamAllowanceValue;
    posture: PostureAdjustments;
    modifications: PatternModifications;
    measurements: Record<string, number>;
    customContours: Record<number, string>;
    customLines: CustomDrawnLine[];
  }
  const historyRef = useRef<HistorySnapshot[]>([]);
  const futureRef = useRef<HistorySnapshot[]>([]);
  const isApplyingHistoryRef = useRef(false);
  const lastSerializedRef = useRef<string>('');
  const [historyMeta, setHistoryMeta] = useState({ canUndo: false, canRedo: false });

  useEffect(() => {
    const snap: HistorySnapshot = {
      blockType,
      method,
      fitPreference,
      seamAllowanceCm,
      posture,
      modifications,
      measurements,
      customContours,
      customLines,
    };
    const serialized = JSON.stringify(snap);
    if (isApplyingHistoryRef.current) {
      isApplyingHistoryRef.current = false;
      lastSerializedRef.current = serialized;
      setHistoryMeta({
        canUndo: historyRef.current.length > 1,
        canRedo: futureRef.current.length > 0,
      });
      return;
    }
    if (serialized === lastSerializedRef.current) return;
    lastSerializedRef.current = serialized;
    historyRef.current.push(snap);
    if (historyRef.current.length > 30) {
      historyRef.current.shift();
    }
    futureRef.current = [];
    setHistoryMeta({
      canUndo: historyRef.current.length > 1,
      canRedo: false,
    });
  }, [blockType, method, fitPreference, seamAllowanceCm, posture, modifications, measurements, customContours, customLines]);

  const handleUndo = useCallback(() => {
    if (historyRef.current.length <= 1) return;
    const current = historyRef.current.pop()!;
    futureRef.current.push(current);
    const prev = historyRef.current[historyRef.current.length - 1];
    isApplyingHistoryRef.current = true;
    setBlockType(prev.blockType);
    setMethod(prev.method);
    setFitPreference(prev.fitPreference);
    setSeamAllowanceCm(prev.seamAllowanceCm);
    setPosture(prev.posture);
    setModifications(prev.modifications);
    setMeasurements(prev.measurements);
    setCustomContours(prev.customContours);
    setCustomLines(prev.customLines);
  }, []);

  const handleRedo = useCallback(() => {
    if (futureRef.current.length === 0) return;
    const next = futureRef.current.pop()!;
    historyRef.current.push(next);
    isApplyingHistoryRef.current = true;
    setBlockType(next.blockType);
    setMethod(next.method);
    setFitPreference(next.fitPreference);
    setSeamAllowanceCm(next.seamAllowanceCm);
    setPosture(next.posture);
    setModifications(next.modifications);
    setMeasurements(next.measurements);
    setCustomContours(next.customContours);
    setCustomLines(next.customLines);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen && !projectorOpen) {
        setIsFullscreen(false);
        return;
      }
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if (isInput) return;
      const isMod = e.metaKey || e.ctrlKey;
      if (!isMod) return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        (e.key.toLowerCase() === 'z' && e.shiftKey) ||
        e.key.toLowerCase() === 'y'
      ) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, isFullscreen, projectorOpen]);

  // Timeline State (Educational Mode)
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showAll, setShowAll] = useState(false);

  // Active Client & CRM Quick Switcher State
  const [activeClient, setActiveClient] = useState<{ id: string; name: string } | null>(null);
  const [clientsList, setClientsList] = useState<ClientSummary[]>([]);
  const [clientsAuthRequired, setClientsAuthRequired] = useState(false);
  const [clientsLoading, setClientsLoading] = useState(false);
  const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Saved Draft State
  const [activeDraftId, setActiveDraftId] = useState<string | null>(queryDraftId);
  const [draftTitle, setDraftTitle] = useState<string>('');
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [draftLoading, setDraftLoading] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  // Marketplace / AI Preset State
  const [activePreset, setActivePreset] = useState<ActivePresetMeta | null>(null);
  const [presetLoading, setPresetLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Close CRM dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setClientDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Load CRM clients list for quick 1-click switcher
  useEffect(() => {
    let mounted = true;
    setClientsLoading(true);
    fetch('/api/clients')
      .then(async (res) => {
        if (res.status === 401) {
          if (mounted) setClientsAuthRequired(true);
          return null;
        }
        if (!res.ok) return null;
        return res.json();
      })
      .then((data) => {
        if (!mounted || !data?.clients) return;
        setClientsAuthRequired(false);
        setClientsList(data.clients);
      })
      .catch(() => {
        // Non-blocking: quick switcher gracefully stays empty if offline
      })
      .finally(() => {
        if (mounted) setClientsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Apply a client profile cleanly
  const applyClientProfile = useCallback((c: ClientSummary) => {
    const fullName = `${c.firstName} ${c.lastName}`.trim();
    setActiveClient({ id: c.id, name: fullName });
    setMeasurements((prev) => mapMeasurementsToStudio(c.measurements, prev));
    setSelectedSizePreset(null);

    const tags: string[] = Array.isArray(c.postureTags) ? c.postureTags : [];
    setPosture({
      prominentAbdomen: tags.includes('PROMINENT_ABDOMEN'),
      swayback: tags.includes('SWAYBACK'),
      prominentHip: tags.includes('PROMINENT_HIP'),
      shoulderSlope: tags.includes('SLOPING_SHOULDERS')
        ? 'SLOPING'
        : tags.includes('SQUARE_SHOULDERS')
        ? 'SQUARE'
        : 'NORMAL',
    });

    if (c.fitPreference) {
      setFitPreference(normalizeFitPreference(c.fitPreference));
    }
    setClientError(null);
  }, []);

  // Hydrate from draftId (takes priority over raw clientId so saved adjustments aren't overwritten)
  useEffect(() => {
    if (!queryDraftId) return;

    let mounted = true;
    setDraftLoading(true);
    setFeedback(null);

    fetch(`/api/drafts/${encodeURIComponent(queryDraftId)}`)
      .then(async (res) => {
        if (res.status === 401) {
          if (mounted) {
            setFeedback({
              type: 'auth',
              message: 'برای مشاهده و ویرایش پیش‌نویس ذخیره‌شده، ابتدا وارد حساب خود شوید.',
            });
          }
          return null;
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'خطا در بازیابی پیش‌نویس');
        }
        return data;
      })
      .then((data) => {
        if (!mounted || !data?.draft) return;
        const d = data.draft;
        setActiveDraftId(d.id);
        setDraftTitle(d.title || '');
        setBlockType(normalizeBlockType(d.baseBlock, 'SKIRT'));
        setMethod(normalizeDraftingMethod(d.method, 'MULLER'));

        if (d.measurements && typeof d.measurements === 'object') {
          setMeasurements(mapMeasurementsToStudio(d.measurements, DEFAULT_STUDIO_MEASUREMENTS));
          setSelectedSizePreset(null);
        }

        const adj = (d.adjustments || {}) as Record<string, any>;
        setPosture({
          prominentAbdomen: Boolean(adj.prominentAbdomen),
          swayback: Boolean(adj.swayback),
          prominentHip: Boolean(adj.prominentHip),
          shoulderSlope:
            adj.shoulderSlope === 'SLOPING' || adj.shoulderSlope === 'SQUARE'
              ? adj.shoulderSlope
              : 'NORMAL',
        });
        if (adj.fitPreference) {
          setFitPreference(normalizeFitPreference(adj.fitPreference));
        }
        if (adj.modifications && typeof adj.modifications === 'object') {
          setModifications(adj.modifications as PatternModifications);
        }

        const st = (d.studioState || {}) as Record<string, any>;
        if (st.seamAllowanceCm !== undefined) {
          setSeamAllowanceCm(parseSeamAllowance(st.seamAllowanceCm, 1.5));
        }
        if (st.mode === 'CUT_READY' || st.mode === 'EDUCATIONAL') {
          setStudioMode(st.mode);
        }
        const hydratedStep =
          typeof st.currentIndex === 'number'
            ? st.currentIndex
            : typeof st.activeStep === 'number'
            ? st.activeStep
            : null;
        if (hydratedStep !== null && hydratedStep >= 0) {
          setCurrentIndex(hydratedStep);
        }
        if (typeof st.separatePieces === 'boolean') {
          setSeparatePieces(st.separatePieces);
        }
        if (typeof st.showA4Tiling === 'boolean') {
          setShowA4Tiling(st.showA4Tiling);
        }
        if (st.customContours && typeof st.customContours === 'object') {
          setCustomContours(st.customContours as Record<number, string>);
        }
        if (Array.isArray(st.customLines)) {
          setCustomLines(st.customLines as CustomDrawnLine[]);
        }

        if (d.client) {
          setActiveClient({
            id: d.client.id,
            name: `${d.client.firstName} ${d.client.lastName}`.trim(),
          });
        }
      })
      .catch((err) => {
        if (!mounted) return;
        setFeedback({
          type: 'error',
          message: err?.message || 'خطا در بارگذاری پیش‌نویس',
        });
      })
      .finally(() => {
        if (mounted) setDraftLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [queryDraftId]);

  // Hydrate from Client CRM bridge if clientId is provided (without draftId)
  useEffect(() => {
    if (!queryClientId || queryDraftId) {
      if (!queryClientId && !queryDraftId) {
        setActiveClient(null);
      }
      return;
    }

    let mounted = true;
    setClientError(null);

    fetch(`/api/clients/${encodeURIComponent(queryClientId)}`)
      .then(async (res) => {
        if (res.status === 401) {
          throw new Error('برای بارگذاری اندازه‌های مشتری ابتدا وارد حساب کاربری شوید.');
        }
        if (!res.ok) throw new Error('پرونده مشتری مورد نظر یافت نشد');
        return res.json();
      })
      .then((data) => {
        if (!mounted || !data?.client) return;
        applyClientProfile(data.client);
      })
      .catch((err) => {
        if (!mounted) return;
        setClientError(err?.message || 'خطا در بارگذاری پرونده مشتری');
      });

    return () => {
      mounted = false;
    };
  }, [queryClientId, queryDraftId, applyClientProfile]);

  // Hydrate from Marketplace or AI Preset query param
  useEffect(() => {
    if (!queryPreset) {
      setActivePreset(null);
      return;
    }

    if (queryPreset === 'ai-extracted') {
      setActivePreset({
        title: 'پیکربندی پیشنهادی دستیار هوش مصنوعی دوز',
        isAiExtracted: true,
      });
      return;
    }

    let mounted = true;
    setPresetLoading(true);

    const applyPatternObj = (p: any) => {
      if (!mounted || !p) return;
      if (p.baseBlock || p.parametricConfig?.baseBlock) {
        setBlockType(normalizeBlockType(p.baseBlock || p.parametricConfig?.baseBlock, 'BODICE'));
      }
      if (p.draftingMethod || p.parametricConfig?.method) {
        setMethod(normalizeDraftingMethod(p.draftingMethod || p.parametricConfig?.method, 'MULLER'));
      }
      if (p.fitType) {
        setFitPreference(normalizeFitPreference(p.fitType, 'CLASSIC'));
      }
      if (typeof p.hasSeamAllowance === 'boolean') {
        setSeamAllowanceCm(p.hasSeamAllowance ? 1.5 : 0);
      }

      const cfg = p.parametricConfig && typeof p.parametricConfig === 'object' ? p.parametricConfig : {};
      if (cfg.measurements && typeof cfg.measurements === 'object') {
        setMeasurements((prev) => mapMeasurementsToStudio(cfg.measurements, prev));
        setSelectedSizePreset(null);
      }

      setActivePreset({
        title: p.title || 'الگوی مارکت‌پلیس',
        slug: p.slug,
        easeOffsets:
          cfg.easeOffsets && typeof cfg.easeOffsets === 'object'
            ? (cfg.easeOffsets as Record<string, number>)
            : undefined,
      });
    };

    fetch(`/api/patterns/${encodeURIComponent(queryPreset)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('not-found');
        const data = await res.json();
        if (!data?.pattern) throw new Error('empty');
        applyPatternObj(data.pattern);
      })
      .catch(() => {
        const seeded = SEEDED_PATTERNS.find(
          (p) => p.id === queryPreset || p.slug === queryPreset
        );
        if (seeded) {
          applyPatternObj(seeded);
        }
      })
      .finally(() => {
        if (mounted) setPresetLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [queryPreset]);

  const handleBlockChange = (newBlock: BlockType) => {
    setBlockType(newBlock);
    setModifications({});
    setCustomContours({});
    setCustomLines([]);
    setCurrentIndex(0);
    setIsPlaying(false);
  };

  const handleModeChange = (nextMode: StudioMode) => {
    setStudioMode(nextMode);
    setIsPlaying(false);
    if (nextMode === 'CUT_READY') {
      setSeparatePieces(true);
    } else {
      setSeparatePieces(false);
    }
  };

  const handleMeasurementChange = (key: string, val: number) => {
    setSelectedSizePreset(null);
    setMeasurements((prev) => ({
      ...prev,
      [key]: val,
    }));
  };

  const handleApplySizePreset = (preset: IranianSizePreset) => {
    setSelectedSizePreset(preset.size);
    setMeasurements({ ...preset.measurements });
  };

  const handleSelectClientFromDropdown = async (client: ClientSummary | null) => {
    setClientDropdownOpen(false);
    if (!client) {
      setActiveClient(null);
      setClientError(null);
      return;
    }
    if (client.measurements) {
      applyClientProfile(client);
      return;
    }
    try {
      const res = await fetch(`/api/clients/${encodeURIComponent(client.id)}`);
      const data = await res.json();
      if (res.ok && data?.client) {
        applyClientProfile(data.client);
      }
    } catch {
      setClientError('خطا در دریافت اندازه‌های مشتری');
    }
  };

  // Apply preset easeOffsets cleanly when computing pattern geometry
  const effectiveMeasurements = useMemo(() => {
    if (!activePreset?.easeOffsets) return measurements;
    const offsets = activePreset.easeOffsets;
    const next = { ...measurements };
    if (typeof offsets.bust === 'number') next.bust = (next.bust ?? 88) + offsets.bust;
    if (typeof offsets.waist === 'number') next.waist = (next.waist ?? 70) + offsets.waist;
    if (typeof offsets.hip === 'number') next.hip = (next.hip ?? 94) + offsets.hip;
    if (typeof offsets.bicep === 'number') next.armCirc = (next.armCirc ?? 27.5) + offsets.bicep;
    if (typeof offsets.wrist === 'number') next.wristCirc = (next.wristCirc ?? 16) + offsets.wrist;
    // Preserve skirt geometric invariant waist < hip
    if (next.waist >= next.hip) {
      next.waist = Math.max(45, next.hip - 2);
    }
    return next;
  }, [measurements, activePreset]);

  // Recalculate pattern deterministically on every parameter change
  const { draftResult, draftWarning } = useMemo<{
    draftResult: PatternGeometry;
    draftWarning: string | null;
  }>(() => {
    const effectiveSeparate = studioMode === 'CUT_READY' ? true : separatePieces;
    try {
      const res = draftPattern({
        blockType,
        method,
        fitPreference,
        measurements: effectiveMeasurements,
        postureAdjustments: posture,
        seamAllowanceCm,
        separatePieces: effectiveSeparate,
        modifications,
      });
      return { draftResult: res, draftWarning: null };
    } catch (e: any) {
      const msg =
        blockType === 'SKIRT' && (effectiveMeasurements.waist ?? 70) >= (effectiveMeasurements.hip ?? 94)
          ? 'در الگوی دامن، دور کمر باید کوچک‌تر از دور باسن باشد. نمای پیش‌فرض نمایش داده شد.'
          : e?.message || 'مقادیر وارد شده خارج از محدوده استاندارد هندسه الگو است.';
      const fallback = draftPattern({
        blockType: 'SKIRT',
        method: 'MULLER',
        fitPreference: 'CLASSIC',
        measurements: DEFAULT_STUDIO_MEASUREMENTS,
        seamAllowanceCm,
        separatePieces: effectiveSeparate,
      });
      return { draftResult: fallback, draftWarning: msg };
    }
  }, [blockType, method, fitPreference, effectiveMeasurements, posture, studioMode, separatePieces, seamAllowanceCm, modifications]);

  const effectiveDraftResult = useMemo<PatternGeometry>(() => {
    if (Object.keys(customContours).length === 0 && customLines.length === 0) {
      return draftResult;
    }
    const merged = applyCustomCanvasEdits(draftResult, customContours, customLines);
    return {
      ...merged,
      exportA4Pdf: () => exportA4TiledPdf(merged),
      exportA0Pdf: () => exportA0PlotterPdf(merged),
      exportSvg: () => generatePatternSvg(merged),
      exportDxf: () => generateAAMADxf(merged),
    };
  }, [draftResult, customContours, customLines]);

  const steps = draftResult?.steps || [];
  const safeStepIndex = steps.length > 0 ? Math.min(currentIndex, steps.length - 1) : 0;
  const currentStep = steps[safeStepIndex] || steps[0];
  const activeElements = currentStep?.elements || [];

  const handleSaveDraft = async (forceNew = false) => {
    setIsSavingDraft(true);
    setFeedback(null);

    const resolvedTitle =
      draftTitle.trim() || buildDefaultDraftTitle(blockType, method, activeClient?.name);

    const payload = {
      title: resolvedTitle,
      baseBlock: blockType,
      method,
      clientId: activeClient?.id ?? null,
      measurements,
      adjustments: {
        ...posture,
        fitPreference,
        modifications,
      },
      studioState: {
        seamAllowanceCm,
        separatePieces,
        mode: studioMode,
        currentIndex: safeStepIndex,
        showA4Tiling,
        customContours,
        customLines,
      },
    };

    try {
      const isUpdating = Boolean(activeDraftId) && !forceNew;
      const endpoint = isUpdating
        ? `/api/drafts/${encodeURIComponent(activeDraftId!)}`
        : '/api/drafts';
      const res = await fetch(endpoint, {
        method: isUpdating ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        setFeedback({
          type: 'auth',
          message: 'برای ذخیره پیش‌نویس در حساب کاربری خود، ابتدا وارد شوید.',
        });
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.draft) {
        throw new Error(data.error || 'خطا در ذخیره پیش‌نویس');
      }

      setActiveDraftId(data.draft.id);
      setDraftTitle(data.draft.title || resolvedTitle);
      setFeedback({
        type: 'success',
        message: isUpdating
          ? `پیش‌نویس «${data.draft.title}» به‌روزرسانی شد.`
          : `پیش‌نویس جدید «${data.draft.title}» ذخیره شد.`,
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'خطا در ارتباط با سرور هنگام ذخیره پیش‌نویس',
      });
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleExport = async (format: 'A4_PDF' | 'A0_PDF' | 'SVG' | 'DXF') => {
    setIsExporting(true);
    try {
      let content: string | Uint8Array;
      let filename = `dooz-${blockType.toLowerCase()}-${method.toLowerCase()}`;
      let mimeType = 'text/plain';

      switch (format) {
        case 'A4_PDF':
          content = await effectiveDraftResult.exportA4Pdf();
          filename += '-a4-tiled.pdf';
          mimeType = 'application/pdf';
          break;
        case 'A0_PDF':
          content = await effectiveDraftResult.exportA0Pdf();
          filename += '-a0-plotter.pdf';
          mimeType = 'application/pdf';
          break;
        case 'SVG':
          content = effectiveDraftResult.exportSvg();
          filename += '.svg';
          mimeType = 'image/svg+xml';
          break;
        case 'DXF':
          content = effectiveDraftResult.exportDxf();
          filename += '.dxf';
          mimeType = 'application/dxf';
          break;
      }

      const blob = new Blob([content as BlobPart], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export error:', err);
      setFeedback({
        type: 'error',
        message: 'خطا در تولید فایل خروجی الگو. لطفاً دوباره تلاش کنید.',
      });
    } finally {
      setIsExporting(false);
    }
  };

  const gradingLayers = useMemo(() => {
    if (!showGradingNest) return [];
    return computeGradingNest({
      blockType,
      method,
      fitPreference,
      baseMeasurements: effectiveMeasurements,
      baseSizeLabel: selectedSizePreset,
      postureAdjustments: posture,
      seamAllowanceCm,
      separatePieces: studioMode === 'CUT_READY' ? true : separatePieces,
      modifications,
      girthStepCm: gradingGirthStepCm,
    });
  }, [
    showGradingNest,
    blockType,
    method,
    fitPreference,
    effectiveMeasurements,
    selectedSizePreset,
    posture,
    seamAllowanceCm,
    studioMode,
    separatePieces,
    modifications,
    gradingGirthStepCm,
  ]);

  // Multi-size production drafts for Marker Nesting series (36-38-40 / 38-40-42)
  const multiSizeDrafts = useMemo(() => {
    const targetSizes = ['36', '38', '40', '42'];
    const baseSizeNum = Number(selectedSizePreset);
    const inferredBase =
      Number.isFinite(baseSizeNum) && baseSizeNum >= 34 && baseSizeNum <= 52 ? baseSizeNum : 38;
    const result: Array<{ size: string; draftResult: PatternGeometry }> = [];
    for (const sz of targetSizes) {
      try {
        const gradedMeas = gradeMeasurementsForSize(
          effectiveMeasurements,
          inferredBase,
          Number(sz),
          gradingGirthStepCm
        );
        result.push({
          size: sz,
          draftResult: draftPattern({
            blockType,
            method,
            fitPreference,
            measurements: gradedMeas,
            postureAdjustments: posture,
            seamAllowanceCm,
            separatePieces: true,
            modifications,
          }),
        });
      } catch {
        // Skip invalid size gracefully
      }
    }
    return result;
  }, [
    blockType,
    method,
    fitPreference,
    effectiveMeasurements,
    selectedSizePreset,
    posture,
    seamAllowanceCm,
    modifications,
    gradingGirthStepCm,
  ]);

  const publishHref = buildStudioToWizardUrl({
    blockType,
    method,
    fitPreference,
    seamAllowanceCm,
    modifications,
    title: draftTitle.trim() || undefined,
  });

  const handleCachePublishTransfer = () => {
    if (typeof window === 'undefined') return;
    try {
      sessionStorage.setItem(
        STUDIO_TRANSFER_STORAGE_KEY,
        JSON.stringify({
          blockType,
          method,
          fitPreference,
          seamAllowanceCm,
          modifications,
          measurements,
          title: draftTitle.trim() || undefined,
        })
      );
    } catch {
      // Ignore storage quota issues; URL carries full parameters too
    }
  };

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 w-screen h-screen bg-background flex flex-col overflow-hidden'
          : 'container mx-auto max-w-7xl px-3 sm:px-4 py-4 sm:py-5 space-y-4'
      }
    >
      {/* Crisp, Uncrowded Single Workspace Header */}
      <header
        className={
          isFullscreen
            ? 'shrink-0 bg-card border-b px-3 py-2 flex flex-wrap items-center justify-between gap-2 z-30'
            : 'bg-card border rounded-2xl p-3 sm:p-4 shadow-sm space-y-3'
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Block Selector (Only in Header - zero duplicate in sidebar) */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-muted-foreground pl-1">پایه الگو:</span>
            <div className="inline-flex items-center gap-1 bg-muted/50 p-1 rounded-xl border">
              {BLOCK_OPTIONS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handleBlockChange(b.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    blockType === b.id
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-foreground/80 hover:bg-background hover:text-foreground'
                  }`}
                >
                  <BlockThumbnail block={b.id} />
                  <span>{b.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Dual Studio Mode Switcher */}
          <div className="inline-flex items-center gap-1 bg-muted/60 p-1 rounded-xl border">
            <button
              type="button"
              onClick={() => handleModeChange('CUT_READY')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                studioMode === 'CUT_READY'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Scissors className="h-3.5 w-3.5" />
              <span>حالت آماده برش (خیاط)</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('EDUCATIONAL')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                studioMode === 'EDUCATIONAL'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5" />
              <span>حالت آموزشی (رسم مرحله‌ای)</span>
            </button>
          </div>
        </div>

        {/* Workspace Action Bar: CRM Client Switcher + Draft Title/Save + Publish CTA */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t">
          {/* Left-side in RTL: Client CRM Switcher & Draft Save */}
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
            {/* CRM Quick Client Switcher Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setClientDropdownOpen((prev) => !prev)}
                className={`inline-flex items-center gap-2 h-9 px-3 rounded-xl border text-xs font-bold transition-colors ${
                  activeClient
                    ? 'bg-primary/10 border-primary/40 text-primary'
                    : 'bg-background hover:bg-muted text-foreground'
                }`}
              >
                <Users className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate max-w-[160px]">
                  {activeClient ? `مشتری: ${activeClient.name}` : 'انتخاب مشتری (CRM)'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 opacity-70 shrink-0" />
              </button>

              {clientDropdownOpen && (
                <div className="absolute right-0 mt-1.5 w-72 rounded-2xl border bg-popover text-popover-foreground shadow-xl z-40 p-2 space-y-1">
                  <div className="px-2 py-1 text-[11px] font-bold text-muted-foreground border-b flex items-center justify-between">
                    <span>پرونده مشتریان شما</span>
                    {clientsLoading && <Loader2 className="h-3 w-3 animate-spin" />}
                  </div>

                  {clientsAuthRequired ? (
                    <div className="p-3 text-center space-y-2">
                      <p className="text-xs text-muted-foreground">
                        برای دسترسی به پرونده مشتریان خود وارد حساب کاربری شوید.
                      </p>
                      <Link
                        href="/login?callbackUrl=/studio"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold"
                      >
                        <LogIn className="h-3.5 w-3.5" />
                        <span>ورود به حساب</span>
                      </Link>
                    </div>
                  ) : (
                    <div className="max-h-60 overflow-y-auto space-y-1">
                      <button
                        type="button"
                        onClick={() => handleSelectClientFromDropdown(null)}
                        className={`w-full text-right px-2.5 py-2 rounded-xl text-xs transition-colors flex items-center justify-between ${
                          !activeClient
                            ? 'bg-muted font-bold text-foreground'
                            : 'hover:bg-muted text-muted-foreground'
                        }`}
                      >
                        <span>بدون مشتری (اندازه آزاد / استاندارد)</span>
                      </button>

                      {clientsList.length === 0 ? (
                        <div className="p-3 text-center text-xs text-muted-foreground space-y-1.5">
                          <p>هنوز پرونده مشتری ثبت نشده است.</p>
                          <Link
                            href="/clients"
                            className="inline-block text-primary font-bold hover:underline"
                          >
                            مدیریت مشتریان
                          </Link>
                        </div>
                      ) : (
                        clientsList.map((c) => {
                          const isSelected = activeClient?.id === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => handleSelectClientFromDropdown(c)}
                              className={`w-full text-right px-2.5 py-2 rounded-xl text-xs transition-colors flex items-center justify-between ${
                                isSelected
                                  ? 'bg-primary/10 text-primary font-bold'
                                  : 'hover:bg-muted text-foreground'
                              }`}
                            >
                              <span className="truncate">
                                {c.firstName} {c.lastName}
                              </span>
                              <span className="text-[10px] text-muted-foreground font-mono shrink-0">
                                {c.fitPreference === 'TIGHT'
                                  ? 'جذب'
                                  : c.fitPreference === 'LOOSE'
                                  ? 'آزاد'
                                  : 'کلاسیک'}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Editable Draft Title + Save Draft Button */}
            <div className="flex items-center gap-1.5 flex-1 max-w-md min-w-[220px]">
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder={buildDefaultDraftTitle(blockType, method, activeClient?.name)}
                aria-label="عنوان پیش‌نویس"
                className="h-9 flex-1 min-w-0 rounded-xl border bg-background px-3 text-xs font-medium text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
              <button
                type="button"
                disabled={isSavingDraft}
                onClick={() => handleSaveDraft(false)}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60 text-xs font-bold transition-colors shrink-0 shadow-sm"
              >
                {isSavingDraft ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{activeDraftId ? 'به‌روزرسانی پیش‌نویس' : 'ذخیره پیش‌نویس'}</span>
              </button>
              {activeDraftId && (
                <button
                  type="button"
                  disabled={isSavingDraft}
                  onClick={() => handleSaveDraft(true)}
                  title="ذخیره به عنوان پیش‌نویس جدید"
                  className="inline-flex items-center justify-center h-9 w-9 rounded-xl border bg-background hover:bg-muted text-foreground transition-colors shrink-0"
                >
                  <FilePlus2 className="h-4 w-4 text-primary" />
                </button>
              )}
            </div>
          </div>

          {/* Publish to Marketplace CTA + Undo/Redo + Projector Quick Action */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="inline-flex items-center rounded-xl border bg-background p-0.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={!historyMeta.canUndo}
                title="واگرد (Ctrl+Z)"
                aria-label="واگرد"
                className="p-1.5 rounded-lg hover:bg-muted disabled:opacity-35 text-foreground transition-colors"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={!historyMeta.canRedo}
                title="انجام دوباره (Ctrl+Shift+Z)"
                aria-label="انجام دوباره"
                className="p-1.5 rounded-lg hover:bg-muted disabled:opacity-35 text-foreground transition-colors"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border bg-background hover:bg-muted text-foreground text-xs font-bold transition-colors"
              title={isFullscreen ? 'خروج از حالت تمام‌صفحه (ESC)' : 'تمام‌صفحه مدل فیگما'}
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5 text-primary" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5 text-teal-600" />
              )}
              <span className="hidden sm:inline">{isFullscreen ? 'خروج' : 'تمام‌صفحه'}</span>
            </button>

            {isFullscreen && (
              <button
                type="button"
                onClick={() => setFullscreenSidebarOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl border bg-background hover:bg-muted text-foreground text-xs font-bold transition-colors"
                title={fullscreenSidebarOpen ? 'بستن پنل تنظیمات' : 'باز کردن پنل تنظیمات'}
              >
                {fullscreenSidebarOpen ? (
                  <PanelRightClose className="h-4 w-4 text-primary" />
                ) : (
                  <PanelRightOpen className="h-4 w-4 text-primary" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setProjectorOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white text-xs font-bold transition-colors"
              title="حالت ویدئوپروژکتور برای برش بدون چاپ"
            >
              <Projector className="h-3.5 w-3.5 text-teal-400 dark:text-teal-700" />
              <span>پروژکتور</span>
            </button>

            <Link
              href={publishHref}
              onClick={handleCachePublishTransfer}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-primary/30 bg-primary/5 hover:bg-primary/10 text-primary text-xs font-bold transition-colors shrink-0"
            >
              <Store className="h-3.5 w-3.5" />
              <span>انتشار برای فروش</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Hydrated Preset Banner (Marketplace or AI Extracted) */}
      {(activePreset || presetLoading) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-4 py-3 text-xs">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-amber-600 shrink-0" />
            <div>
              {presetLoading ? (
                <span className="font-bold text-foreground">در حال بارگذاری تنظیمات الگو...</span>
              ) : (
                <>
                  <span className="font-bold text-foreground">
                    {activePreset?.isAiExtracted
                      ? activePreset.title
                      : `پیکربندی الگوی «${activePreset?.title}» اعمال شد`}
                  </span>
                  {activePreset?.easeOffsets && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span className="text-[11px] text-muted-foreground">آزادی‌های الگو:</span>
                      {Object.entries(activePreset.easeOffsets).map(([k, v]) => (
                        <span
                          key={k}
                          className="px-2 py-0.5 rounded-md bg-background border text-[10px] font-bold text-amber-800 dark:text-amber-200"
                        >
                          {k === 'bust'
                            ? 'سینه'
                            : k === 'waist'
                            ? 'کمر'
                            : k === 'hip'
                            ? 'باسن'
                            : k === 'bicep'
                            ? 'بازو'
                            : k === 'wrist'
                            ? 'مچ'
                            : k}{' '}
                          +{toPersianDigits(v)} cm
                        </span>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activePreset?.slug && (
              <Link
                href={`/marketplace/${activePreset.slug}`}
                className="px-2.5 py-1 rounded-lg border bg-background hover:bg-muted font-bold text-foreground transition-colors"
              >
                صفحه محصول
              </Link>
            )}
            <button
              type="button"
              onClick={() => setActivePreset(null)}
              className="p-1 rounded-lg hover:bg-amber-200/40 text-muted-foreground hover:text-foreground"
              title="حذف پیش‌تنظیم الگو"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Active Client CRM Bridge Banner */}
      {activeClient && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-primary/10 border border-primary/20 px-4 py-3 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shrink-0">
              <Scissors className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-foreground">
                در حال طراحی الگو برای{' '}
                <span className="text-primary font-black">{activeClient.name}</span>
              </p>
              <p className="text-[11px] text-muted-foreground">
                اندازه‌های آنتروپومتریک و ویژگی‌های وضعیتی مشتری اعمال شده‌اند.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/clients/${activeClient.id}`}
              className="text-xs font-bold px-3 py-1.5 rounded-lg border bg-background hover:bg-muted text-foreground transition-colors"
            >
              مشاهده پرونده
            </Link>
            <button
              type="button"
              onClick={() => setActiveClient(null)}
              className="p-1.5 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground transition-colors"
              title="بستن حالت مشتری"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Save Draft / Auth / Error Toast Banner */}
      {feedback && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
            feedback.type === 'success'
              ? 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100'
              : feedback.type === 'auth'
              ? 'border-amber-300 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-100'
              : 'border-red-300 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-100'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
            )}
            <span className="font-bold">{feedback.message}</span>
          </div>

          <div className="flex items-center gap-2">
            {feedback.type === 'auth' && (
              <Link
                href="/login?callbackUrl=/studio"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground font-bold"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>ورود / ثبت‌نام</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-1 rounded-lg hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Client Error or Drafting Geometry Warning */}
      {(clientError || draftWarning || draftLoading) && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber-300 bg-amber-50/90 dark:bg-amber-950/40 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200">
          {draftLoading ? (
            <Loader2 className="h-4 w-4 animate-spin shrink-0 text-primary" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
          )}
          <span>
            {draftLoading
              ? 'در حال بارگذاری پیش‌نویس ذخیره شده...'
              : clientError || draftWarning}
          </span>
        </div>
      )}

      {/* Main CAD Studio Workspace */}
      <div
        className={
          isFullscreen
            ? 'flex-1 min-h-0 flex flex-row overflow-hidden'
            : 'flex flex-col lg:flex-row gap-5 items-start'
        }
      >
        {/* Canvas + Mode Summary / Timeline Player */}
        <div
          className={
            isFullscreen
              ? 'flex-1 h-full min-w-0 overflow-hidden'
              : 'flex-1 w-full min-w-0 space-y-4'
          }
        >
          <StudioCanvas
            draftResult={effectiveDraftResult}
            studioMode={studioMode}
            currentStepIndex={safeStepIndex}
            showAll={showAll}
            activeElements={activeElements}
            showA4Tiling={showA4Tiling}
            onToggleA4Tiling={() => setShowA4Tiling((prev) => !prev)}
            seamAllowanceCm={seamAllowanceCm}
            showGradingNest={showGradingNest}
            onToggleGradingNest={() => setShowGradingNest((prev) => !prev)}
            gradingLayers={gradingLayers}
            gradingGirthStepCm={gradingGirthStepCm}
            onChangeGradingGirthStep={setGradingGirthStepCm}
            onUpdateContour={(idx, nextPath) =>
              setCustomContours((prev) => ({ ...prev, [idx]: nextPath }))
            }
            onResetCustomContours={() => setCustomContours({})}
            hasCustomContours={Object.keys(customContours).length > 0}
            customLines={customLines}
            onAddCustomLine={(ln) => setCustomLines((prev) => [...prev, ln])}
            onRemoveCustomLine={(id) =>
              setCustomLines((prev) => prev.filter((l) => l.id !== id))
            }
            onClearCustomLines={() => setCustomLines([])}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => setIsFullscreen((v) => !v)}
          />

          {!isFullscreen && (
            <StudioTimelinePlayer
              studioMode={studioMode}
              onSwitchMode={handleModeChange}
              draftResult={draftResult}
              seamAllowanceCm={seamAllowanceCm}
              steps={steps}
              currentIndex={safeStepIndex}
              setCurrentIndex={setCurrentIndex}
              isPlaying={isPlaying}
              setIsPlaying={setIsPlaying}
              showAll={showAll}
              setShowAll={setShowAll}
            />
          )}
        </div>

        {/* Docked Right Inspector Sidebar */}
        {(!isFullscreen || fullscreenSidebarOpen) && (
          <StudioSidebar
            blockType={blockType}
            studioMode={studioMode}
            method={method}
            setMethod={setMethod}
            fitPreference={fitPreference}
            setFitPreference={setFitPreference}
            seamAllowanceCm={seamAllowanceCm}
            setSeamAllowanceCm={setSeamAllowanceCm}
            separatePieces={separatePieces}
            setSeparatePieces={setSeparatePieces}
            posture={posture}
            setPosture={setPosture}
            modifications={modifications}
            setModifications={setModifications}
            measurements={measurements}
            onMeasurementChange={handleMeasurementChange}
            selectedSizePreset={selectedSizePreset}
            onApplySizePreset={handleApplySizePreset}
            draftResult={effectiveDraftResult}
            multiSizeDrafts={multiSizeDrafts}
            showA4Tiling={showA4Tiling}
            onToggleA4Tiling={() => setShowA4Tiling((prev) => !prev)}
            onOpenProjector={() => setProjectorOpen(true)}
            publishHref={publishHref}
            onPublishClick={handleCachePublishTransfer}
            onExport={handleExport}
            isExporting={isExporting}
            isFullscreen={isFullscreen}
          />
        )}
      </div>

      {/* Fullscreen Paperless Projector Modal */}
      <ProjectorModal
        open={projectorOpen}
        onClose={() => setProjectorOpen(false)}
        draftResult={effectiveDraftResult}
        seamAllowanceCm={seamAllowanceCm}
      />
    </div>
  );
}

export default function StudioPage() {
  return (
    <Suspense
      fallback={
        <div className="container mx-auto max-w-7xl px-4 py-12 text-center text-muted-foreground">
          <div className="animate-pulse">در حال بارگذاری استودیو الگوسازی دوز...</div>
        </div>
      }
    >
      <StudioContent />
    </Suspense>
  );
}
