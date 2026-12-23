import React from "react";

function ShimmerBase({ className = "" }: { className?: string; key?: any }) {
  return (
    <div className={`relative overflow-hidden rounded bg-surface-muted ${className}`}>
      <div
        className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 dark:via-white/10 to-transparent"
        style={{
          backgroundSize: "200% 100%",
          animation: "shimmer-effect 1.6s infinite linear",
        }}
      />
    </div>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="flex h-[360px] flex-col justify-between space-y-4 rounded-xl border border-line bg-surface p-4">
      <div className="space-y-3">
        <ShimmerBase className="aspect-[4/3] w-full rounded-lg" />
        <div className="flex items-center justify-between pt-1">
          <ShimmerBase className="h-3.5 w-1/3" />
          <ShimmerBase className="h-3.5 w-1/5" />
        </div>
        <ShimmerBase className="h-4 w-4/5" />
        <ShimmerBase className="h-3.5 w-3/5" />
      </div>
      <div className="space-y-2.5 border-t border-line pt-3">
        <ShimmerBase className="h-5 w-20" />
        <ShimmerBase className="h-9 w-full rounded-lg" />
      </div>
    </div>
  );
}

export function TestimonialSkeleton() {
  return (
    <div className="space-y-4 rounded-xl border border-line bg-surface p-6">
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <ShimmerBase key={i} className="h-3 w-3 rounded-full" />
        ))}
      </div>
      <div className="space-y-2">
        <ShimmerBase className="h-3.5 w-full" />
        <ShimmerBase className="h-3.5 w-11/12" />
        <ShimmerBase className="h-3.5 w-4/5" />
      </div>
      <div className="flex items-center gap-3 pt-2">
        <ShimmerBase className="h-10 w-10 rounded-full" />
        <div className="flex-1 space-y-1.5">
          <ShimmerBase className="h-3.5 w-1/3" />
          <ShimmerBase className="h-3 w-1/4" />
        </div>
      </div>
    </div>
  );
}

export function FeaturedItemSkeleton() {
  return (
    <div className="grid min-h-[360px] grid-cols-1 items-center gap-8 rounded-2xl border border-line bg-surface p-6 sm:p-8 md:grid-cols-2">
      <div className="space-y-5">
        <div className="space-y-3">
          <ShimmerBase className="h-4 w-28" />
          <ShimmerBase className="h-9 w-5/6" />
          <ShimmerBase className="h-9 w-2/3" />
        </div>
        <div className="space-y-2">
          <ShimmerBase className="h-3.5 w-full" />
          <ShimmerBase className="h-3.5 w-4/5" />
        </div>
        <div className="flex gap-3">
          <ShimmerBase className="h-10 w-32 rounded-lg" />
          <ShimmerBase className="h-10 w-28 rounded-lg" />
        </div>
      </div>
      <ShimmerBase className="mx-auto aspect-video w-full max-w-md rounded-xl" />
    </div>
  );
}

export function CategorySkeleton() {
  return (
    <div className="flex flex-col items-center space-y-2.5">
      <ShimmerBase className="h-16 w-16 rounded-xl sm:h-20 sm:w-20" />
      <ShimmerBase className="h-3.5 w-14" />
    </div>
  );
}

export function BlogCardSkeleton() {
  return (
    <div className="flex h-[390px] flex-col overflow-hidden rounded-xl border border-line bg-surface">
      <ShimmerBase className="h-44 w-full rounded-none" />
      <div className="flex flex-1 flex-col justify-between p-5">
        <div className="space-y-3">
          <ShimmerBase className="h-3 w-20" />
          <ShimmerBase className="h-5 w-11/12" />
          <ShimmerBase className="h-3.5 w-full" />
        </div>
        <ShimmerBase className="h-4 w-24" />
      </div>
    </div>
  );
}

export function TeamMemberSkeleton() {
  return (
    <div className="space-y-4 text-center">
      <ShimmerBase className="mx-auto h-36 w-36 rounded-full" />
      <div className="space-y-1.5">
        <ShimmerBase className="mx-auto h-4 w-28" />
        <ShimmerBase className="mx-auto h-3 w-20" />
      </div>
    </div>
  );
}

export function GallerySkeleton() {
  return (
    <div className="relative aspect-square overflow-hidden rounded-xl">
      <ShimmerBase className="h-full w-full" />
    </div>
  );
}

export function FAQSkeleton() {
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between">
        <ShimmerBase className="h-4 w-3/4" />
        <ShimmerBase className="h-4 w-4 rounded-full" />
      </div>
      <ShimmerBase className="h-3.5 w-5/6" />
    </div>
  );
}

export function CartItemSkeleton() {
  return (
    <div className="flex items-center gap-4 border-b border-line py-4">
      <ShimmerBase className="h-16 w-16 shrink-0 rounded-lg" />
      <div className="flex-1 space-y-2">
        <div className="flex items-start justify-between">
          <ShimmerBase className="h-4 w-1/2" />
          <ShimmerBase className="h-4 w-16" />
        </div>
        <ShimmerBase className="h-3.5 w-1/4" />
      </div>
    </div>
  );
}

export function OrderHistorySkeleton() {
  return (
    <div className="space-y-5 rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-col justify-between gap-3 border-b border-line pb-4 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <ShimmerBase className="h-4 w-32" />
          <ShimmerBase className="h-3 w-40" />
        </div>
        <ShimmerBase className="h-6 w-24 rounded-full" />
      </div>
      <div className="space-y-3">
        {[1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <ShimmerBase className="h-12 w-12 shrink-0 rounded-lg" />
            <div className="flex-1 space-y-1.5">
              <ShimmerBase className="h-4 w-2/3" />
              <ShimmerBase className="h-3 w-1/4" />
            </div>
            <ShimmerBase className="h-4 w-14" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SearchResultSkeleton() {
  return (
    <div className="flex gap-4 rounded-xl p-3">
      <ShimmerBase className="h-12 w-12 shrink-0 rounded-lg" />
      <div className="flex-1 space-y-2">
        <div className="flex justify-between">
          <ShimmerBase className="h-4 w-2/5" />
          <ShimmerBase className="h-4 w-12" />
        </div>
        <ShimmerBase className="h-3 w-3/4" />
      </div>
    </div>
  );
}

export function RecommendationSkeleton() {
  return (
    <div className="flex items-center gap-3 p-2">
      <ShimmerBase className="h-14 w-14 shrink-0 rounded-lg" />
      <div className="flex-1 space-y-1.5">
        <ShimmerBase className="h-3.5 w-4/5" />
        <ShimmerBase className="h-3 w-1/3" />
      </div>
    </div>
  );
}
