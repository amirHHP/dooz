"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, ArrowLeft } from "lucide-react";

export function HeroSearchBar() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      router.push(`/marketplace?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/marketplace");
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-2 rounded-2xl border-2 border-primary/20 bg-card p-1.5 shadow-md focus-within:border-primary transition-colors max-w-xl"
    >
      <div className="relative flex-1 flex items-center">
        <Search className="h-4 w-4 text-muted-foreground mr-3 shrink-0" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="جستجوی الگوی لباس (مثلاً: مانتو کتی، شلوار واید لگ، شومیز...)"
          aria-label="جستجوی الگوی لباس"
          className="w-full bg-transparent px-3 py-2.5 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
      </div>
      <button
        type="submit"
        className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary/90 px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-extrabold text-primary-foreground shadow-sm transition-colors shrink-0"
      >
        <span>پیدا کن</span>
        <ArrowLeft className="h-3.5 w-3.5" />
      </button>
    </form>
  );
}
