'use client';

import React, { useState } from 'react';
import { PatternImage } from '@/components/ui/pattern-image';

export interface PatternGalleryProps {
  coverImage: string;
  galleryImages?: string[];
  slug: string;
  title: string;
}

export function PatternGallery({
  coverImage,
  galleryImages = [],
  slug,
  title,
}: PatternGalleryProps) {
  const images = Array.from(
    new Set([coverImage, ...(Array.isArray(galleryImages) ? galleryImages : [])].filter(Boolean))
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const activeImage = images[activeIndex] || coverImage;

  return (
    <div className="space-y-3">
      <div className="aspect-[4/3] rounded-3xl bg-muted/60 overflow-hidden border shadow-sm">
        <PatternImage
          src={activeImage}
          slug={slug}
          alt={title}
          className="w-full h-full object-cover"
        />
      </div>

      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((img, i) => {
            const isSelected = i === activeIndex;
            return (
              <button
                key={`${img}-${i}`}
                type="button"
                onClick={() => setActiveIndex(i)}
                aria-label={`نمایش تصویر ${i + 1}`}
                className={`h-20 w-24 rounded-xl border-2 overflow-hidden shrink-0 bg-muted transition-all ${
                  isSelected
                    ? 'border-primary ring-2 ring-primary/25 shadow-sm'
                    : 'border-border opacity-80 hover:opacity-100'
                }`}
              >
                <PatternImage
                  src={img}
                  slug={slug}
                  alt={`${title} - ${i + 1}`}
                  className="w-full h-full object-cover"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
