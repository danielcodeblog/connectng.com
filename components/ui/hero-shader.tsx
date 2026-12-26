"use client"

import React from "react"

export function ShaderBackground({ children, className, paused }: { children?: React.ReactNode, className?: string, paused?: boolean }) {
  return (
    <div className={className || "min-h-[650px] w-full relative overflow-hidden h-full flex flex-col items-center justify-center font-sans"}>
      {/* Fast CSS Static Background Gradient (pre-softened, no live blur filter) */}
      <div
        className="fixed inset-0 z-0 pointer-events-none transform-gpu"
        style={{
          background:
            'radial-gradient(65% 55% at 25% 20%, rgba(255, 191, 0, 0.07) 0%, rgba(26, 26, 30, 0.4) 45%, transparent 75%), radial-gradient(60% 50% at 80% 75%, rgba(255, 191, 0, 0.05) 0%, rgba(18, 18, 20, 0.35) 50%, transparent 80%), #0D0D0F',
        }}
      />

      <div className="relative z-10 w-full h-full flex flex-col">
        {children}
      </div>
    </div>
  )
}