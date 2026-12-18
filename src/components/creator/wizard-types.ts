import type { PatternModifications } from "@/types/drafting";
import { TECHNICAL_FLATS_BY_SLUG } from "@/types/marketplace";

export interface WizardStepItem {
  title: string;
  description: string;
}

export interface PatternWizardFormData {
  // Step 1: Model Info & Visuals
  title: string;
  category: string;
  description: string;
  draftingMethod: "MULLER" | "METRIC" | "GRLAWEIN";
  fitType: "TIGHT" | "CLASSIC" | "LOOSE";
  difficulty: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  coverImage: string;
  galleryImages: string[];
  technicalFlatPresetSlug: string | null;
  technicalFlatFront: string;
  technicalFlatBack: string;
  uploadedFlatFrontUrl: string | null;
  uploadedFlatBackUrl: string | null;

  // Step 2: Pattern Files, Sizing & Print-on-Demand
  attachmentType: "PARAMETRIC_PRESET" | "BLUEPRINT_PDF";
  baseBlock: "BODICE" | "SKIRT" | "SLEEVE" | "TROUSER";
  parametricConfig: {
    baseBlock: "BODICE" | "SKIRT" | "SLEEVE" | "TROUSER";
    method: "MULLER" | "METRIC" | "GRLAWEIN";
    seamAllowanceCm?: number;
    easeOffsets: {
      bust: number;
      waist: number;
      hip: number;
    };
    modifications?: PatternModifications;
  };
  a4PdfUrl: string | null;
  a0PdfUrl: string | null;
  dxfFileUrl: string | null;
  dxfMetadata?: {
    layers: Array<{ name: string; semanticKind: string; entityCount: number }>;
    detectedSizes: string[];
    pieceCount: number;
    boundsMm: {
      widthMm: number;
      heightMm: number;
      widthCm: number;
      heightCm: number;
    };
    unitLabel: string;
  } | null;
  pdfMetadata?: {
    a4?: { pageCount: number; widthMm: number; heightMm: number; paperKind: string; paperLabelFa: string } | null;
    a0?: { pageCount: number; widthMm: number; heightMm: number; paperKind: string; paperLabelFa: string } | null;
  };
  supportedSizes: string[];
  hasSeamAllowance: boolean;
  printEnabled: boolean;
  printAddonPrice: number;
  recommendedFabrics: string[];
  bolt150cmLengthMeters: number;
  bolt110cmLengthMeters: number;
  steps: WizardStepItem[];

  // Step 3: Pricing & Publishing
  price: number;
}

const DEFAULT_PRESET_SLUG = "classic-tailored-blazer-coat";

export const INITIAL_WIZARD_DATA: PatternWizardFormData = {
  title: "",
  category: "OUTERWEAR",
  description: "",
  draftingMethod: "MULLER",
  fitType: "CLASSIC",
  difficulty: "INTERMEDIATE",
  coverImage: `/images/patterns/${DEFAULT_PRESET_SLUG}.svg`,
  galleryImages: [],
  technicalFlatPresetSlug: DEFAULT_PRESET_SLUG,
  technicalFlatFront: TECHNICAL_FLATS_BY_SLUG[DEFAULT_PRESET_SLUG].front,
  technicalFlatBack: TECHNICAL_FLATS_BY_SLUG[DEFAULT_PRESET_SLUG].back,
  uploadedFlatFrontUrl: null,
  uploadedFlatBackUrl: null,

  attachmentType: "BLUEPRINT_PDF",
  baseBlock: "BODICE",
  parametricConfig: {
    baseBlock: "BODICE",
    method: "MULLER",
    seamAllowanceCm: 1.5,
    easeOffsets: {
      bust: 4,
      waist: 3,
      hip: 4,
    },
    modifications: {},
  },
  a4PdfUrl: null,
  a0PdfUrl: null,
  dxfFileUrl: null,
  dxfMetadata: null,
  pdfMetadata: {},
  supportedSizes: ["36", "38", "40", "42", "44", "46"],
  hasSeamAllowance: true,
  printEnabled: true,
  printAddonPrice: 140000,
  recommendedFabrics: ["کرپ باربی", "لینن طبیعی"],
  bolt150cmLengthMeters: 2.0,
  bolt110cmLengthMeters: 3.1,
  steps: [],

  price: 250000,
};
