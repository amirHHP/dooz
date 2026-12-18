'use client';

import React from 'react';
import type { BlockType, DartTransferTarget, NecklineStyle } from '@/types/drafting';

export function NecklineThumbnail({ style, active }: { style: NecklineStyle; active?: boolean }) {
  const stroke = active ? 'currentColor' : '#0f766e';
  const neckPath =
    style === 'V_NECK'
      ? 'M 14 7 L 24 22 L 34 7'
      : style === 'SCOOP'
      ? 'M 14 7 C 14 21, 34 21, 34 7'
      : style === 'BOAT'
      ? 'M 8 8 C 16 14, 32 14, 40 8'
      : style === 'SQUARE'
      ? 'M 14 7 L 14 18 L 34 18 L 34 7'
      : 'M 15 7 C 16 15, 32 15, 33 7';

  return (
    <svg viewBox="0 0 48 34" className="w-10 h-7 mx-auto" fill="none" aria-hidden="true">
      {/* Subtle garment shoulders & torso */}
      <path
        d="M 6 9 L 15 7 M 33 7 L 42 9 L 44 18 L 37 20 L 36 31 L 12 31 L 11 20 L 4 18 Z"
        stroke={stroke}
        strokeOpacity={active ? 0.55 : 0.45}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Highlighted neckline */}
      <path
        d={neckPath}
        stroke={stroke}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DartThumbnail({ target, active }: { target: DartTransferTarget; active?: boolean }) {
  const stroke = active ? 'currentColor' : '#4338ca';
  const dartPath =
    target === 'SHOULDER'
      ? 'M 27 6 L 28 19 L 31 6'
      : target === 'SIDE_SEAM'
      ? 'M 38 16 L 28 19 L 38 22'
      : target === 'ARMHOLE'
      ? 'M 37 10 L 28 19 L 39 14'
      : 'M 25 31 L 28 19 L 31 31';

  return (
    <svg viewBox="0 0 48 36" className="w-9 h-7 shrink-0" fill="none" aria-hidden="true">
      {/* Front bodice half outline */}
      <path
        d="M 10 6 L 22 6 C 23 11, 24 12, 24 12 M 22 6 L 36 8 C 36 14, 38 16, 40 16 L 38 31 L 10 31 Z"
        stroke={stroke}
        strokeOpacity={active ? 0.65 : 0.45}
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      {/* Bust apex dot */}
      <circle cx="28" cy="19" r="1.6" fill={stroke} />
      {/* Active dart wedge */}
      <path d={dartPath} stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PrincessSeamIcon({ active }: { active?: boolean }) {
  const stroke = active ? 'currentColor' : '#0f766e';
  return (
    <svg viewBox="0 0 48 36" className="w-10 h-8 shrink-0" fill="none" aria-hidden="true">
      <path d="M 8 6 L 19 6 L 18 30 L 8 30 Z" stroke={stroke} strokeWidth="1.4" fill="currentColor" fillOpacity="0.08" />
      <path d="M 22 6 L 30 6 C 27 14, 27 22, 30 30 L 21 30 Z" stroke={stroke} strokeWidth="1.4" fill="currentColor" fillOpacity="0.14" />
      <path d="M 33 6 C 36 14, 36 22, 33 30 L 41 30 L 41 6 Z" stroke={stroke} strokeWidth="1.4" fill="currentColor" fillOpacity="0.08" />
    </svg>
  );
}

export function BlockThumbnail({ block }: { block: BlockType }) {
  if (block === 'SKIRT') {
    return (
      <svg viewBox="0 0 28 28" className="w-5 h-5" fill="none" aria-hidden="true">
        <path d="M 8 5 L 20 5 L 24 23 L 4 23 Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <line x1="14" y1="5" x2="14" y2="23" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 2" />
      </svg>
    );
  }
  if (block === 'TROUSER') {
    return (
      <svg viewBox="0 0 28 28" className="w-5 h-5" fill="none" aria-hidden="true">
        <path d="M 7 4 L 21 4 L 22 24 L 16 24 L 14 12 L 12 24 L 6 24 Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    );
  }
  if (block === 'SLEEVE') {
    return (
      <svg viewBox="0 0 28 28" className="w-5 h-5" fill="none" aria-hidden="true">
        <path d="M 5 12 C 9 4, 19 4, 23 12 L 19 24 L 9 24 Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 28" className="w-5 h-5" fill="none" aria-hidden="true">
      <path d="M 9 5 L 19 5 L 24 9 L 21 13 L 19 12 L 19 23 L 9 23 L 9 12 L 7 13 L 4 9 Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}
