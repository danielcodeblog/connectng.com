"use client";

import React from "react";
import { clsx } from "clsx";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";

import matchingBoardroomImg from "@/src/assets/images/bento_matching_boardroom_1794679452133.jpg";
import verifiedVaultImg from "@/src/assets/images/bento_verified_vault_1794679452190.jpg";
import founderSprintImg from "@/src/assets/images/bento_founder_sprint_1794679452825.jpg";
import partnerAtriumImg from "@/src/assets/images/bento_partner_atrium_1794679452671.jpg";
import globalSkylineImg from "@/src/assets/images/bento_global_skyline_1794679453191.jpg";

export interface BentoCardItem {
  eyebrow: React.ReactNode;
  title: React.ReactNode;
  description: React.ReactNode;
  imageSrc: string;
  imageAlt: string;
  className?: string;
  meta?: string;
}

const DEFAULT_CARDS: BentoCardItem[] = [
  {
    eyebrow: "01. Smart Matching",
    title: "Matched by stage and sector",
    description:
      "Connect directly with active VCs, funds, and angel investors already writing checks for your thesis.",
    meta: "Pre-seed · Seed · Series A",
    imageSrc: matchingBoardroomImg,
    imageAlt: "Executive boardroom overlooking twilight city skyline",
  },
  {
    eyebrow: "02. Verified Dealrooms",
    title: "One structured room for your pitch",
    description:
      "Present your deck, live metrics, and traction updates cleanly without scattered email attachments.",
    meta: "Pitch deck · Metrics · Updates",
    imageSrc: verifiedVaultImg,
    imageAlt: "Illuminated archival vault drawers for audited venture records",
  },
  {
    eyebrow: "03. Fast Intros",
    title: "Go from intro to call fast",
    description:
      "Skip cold follow-ups and move straight into scheduled conversations with aligned backers.",
    meta: "Direct calendar · Zero gatekeepers",
    imageSrc: founderSprintImg,
    imageAlt: "Founders collaborating over pitch notes at golden hour",
  },
  {
    eyebrow: "04. Direct Access",
    title: "Reach real decision makers",
    description:
      "Message venture partners and active angels directly instead of waiting in inbox queues.",
    meta: "Partners · Angels · Syndicates",
    imageSrc: partnerAtriumImg,
    imageAlt: "Venture partners meeting inside a modern stone and glass atrium",
  },
  {
    eyebrow: "05. Global Reach",
    title: "Backers across every major hub",
    description:
      "Build investor relationships well beyond your local network across four continents.",
    meta: "San Francisco · London · Lagos · Singapore",
    imageSrc: globalSkylineImg,
    imageAlt: "Global financial skyline illuminated at twilight",
  },
];

export interface FUIBentoGridDarkProps {
  eyebrow?: string;
  heading?: string;
  subheading?: string;
  cards?: BentoCardItem[];
}

export default function FUIBentoGridDark({
  eyebrow = "Why Connect Up",
  heading = "Connect with venture firms, investors, and angels.",
  subheading = "One focused place to present your startup and meet backers aligned with your stage.",
  cards = DEFAULT_CARDS,
}: FUIBentoGridDarkProps) {
  const [heroCard, dealroomCard, introCard, accessCard, globalCard] = cards;

  return (
    <div className="relative w-full py-20 sm:py-28 px-4 sm:px-8 lg:px-16 bg-[#08080A] border-y border-white/[0.08] text-white overflow-hidden [contain:layout_paint]">
      {/* Subtle architectural hairline top highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"
      />

      <div className="relative z-10 max-w-7xl mx-auto flex flex-col">
        {/* Asymmetric editorial header inspired by modern Dribbble SaaS showcases */}
        <div
          data-gsap-reveal
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end pb-10 sm:pb-12 border-b border-white/[0.08]"
        >
          <div className="lg:col-span-7 flex flex-col">
            <span className="text-xs font-medium tracking-[0.04em] text-[#FACC15] mb-3">
              {eyebrow}
            </span>
            <h2 className="font-sans tracking-[-0.03em] text-3xl sm:text-4xl md:text-[3.1rem] font-semibold text-white leading-[1.08] [text-wrap:balance]">
              {heading}
            </h2>
          </div>

          <div className="lg:col-span-5 flex flex-col lg:items-end lg:text-right justify-end">
            <p className="max-w-md text-[15px] sm:text-base leading-relaxed text-zinc-400">
              {subheading}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 font-mono tabular-nums">
              <span>5 core capabilities</span>
              <span aria-hidden="true">·</span>
              <span>Mutual opt-in</span>
              <span aria-hidden="true">·</span>
              <span>Direct messaging</span>
            </div>
          </div>
        </div>

        {/* Asymmetric 12-column editorial bento grid */}
        <div
          data-gsap-stagger
          className="mt-8 sm:mt-10 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5"
        >
          {/* Row 1 Left: 01 Hero Full-Bleed Card (7 cols) */}
          {heroCard && (
            <motion.article
              initial={{ y: 0 }}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              data-gsap-card
              className={clsx(
                "group relative lg:col-span-7 min-h-[380px] sm:min-h-[440px] rounded-[24px] overflow-hidden",
                "bg-[#111114] border border-white/[0.1] hover:border-white/[0.22]",
                "flex flex-col justify-between p-7 sm:p-9 transition-colors duration-200 transform-gpu"
              )}
            >
              <div className="absolute inset-0 bg-zinc-900">
                <img
                  src={heroCard.imageSrc}
                  alt={heroCard.imageAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/15" />
              </div>

              <div className="relative z-10 flex items-center justify-between gap-4">
                <span className="text-xs font-mono tabular-nums font-medium text-[#FACC15]">
                  {heroCard.eyebrow}
                </span>
                <span
                  aria-hidden="true"
                  className="w-9 h-9 rounded-full bg-white/10 backdrop-blur-md border border-white/15 flex items-center justify-center text-white/80 group-hover:bg-white group-hover:text-zinc-950 transition-colors duration-200"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>

              <div className="relative z-10 max-w-xl">
                <h3 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-white leading-[1.15]">
                  {heroCard.title}
                </h3>
                <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-zinc-200/90">
                  {heroCard.description}
                </p>
                {heroCard.meta && (
                  <p className="mt-5 pt-4 border-t border-white/15 text-xs text-zinc-300/85 tracking-wide">
                    {heroCard.meta}
                  </p>
                )}
              </div>
            </motion.article>
          )}

          {/* Row 1 Right: 02 Framed Editorial Split Card (5 cols) */}
          {dealroomCard && (
            <motion.article
              initial={{ y: 0 }}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              data-gsap-card
              className={clsx(
                "group relative lg:col-span-5 min-h-[380px] sm:min-h-[440px] rounded-[24px] overflow-hidden",
                "bg-[#111114] border border-white/[0.1] hover:border-white/[0.22]",
                "flex flex-col justify-between p-2 transition-colors duration-200 transform-gpu"
              )}
            >
              <div className="relative aspect-[16/10] w-full rounded-[16px] overflow-hidden bg-zinc-900">
                <img
                  src={dealroomCard.imageSrc}
                  alt={dealroomCard.imageAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111114]/60 via-transparent to-transparent" />
              </div>

              <div className="flex-1 flex flex-col justify-between px-5 pt-6 pb-5 sm:px-7 sm:pb-6">
                <div>
                  <span className="text-xs font-mono tabular-nums font-medium text-[#FACC15]">
                    {dealroomCard.eyebrow}
                  </span>
                  <h3 className="mt-2.5 text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-white leading-[1.2]">
                    {dealroomCard.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                    {dealroomCard.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between text-xs text-zinc-400">
                  <span>{dealroomCard.meta || "Organized venture profile"}</span>
                  <span className="font-mono tabular-nums text-zinc-500">02 / 05</span>
                </div>
              </div>
            </motion.article>
          )}

          {/* Row 2 Left: 03 Full-Bleed Visual Card (4 cols) */}
          {introCard && (
            <motion.article
              initial={{ y: 0 }}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              data-gsap-card
              className={clsx(
                "group relative lg:col-span-4 min-h-[340px] sm:min-h-[380px] rounded-[24px] overflow-hidden",
                "bg-[#111114] border border-white/[0.1] hover:border-white/[0.22]",
                "flex flex-col justify-between p-6 sm:p-7 transition-colors duration-200 transform-gpu"
              )}
            >
              <div className="absolute inset-0 bg-zinc-900">
                <img
                  src={introCard.imageSrc}
                  alt={introCard.imageAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/15" />
              </div>

              <span className="relative z-10 text-xs font-mono tabular-nums font-medium text-[#FACC15]">
                {introCard.eyebrow}
              </span>

              <div className="relative z-10">
                <h3 className="text-xl sm:text-[1.4rem] font-semibold tracking-[-0.02em] text-white leading-[1.2]">
                  {introCard.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-200/85">
                  {introCard.description}
                </p>
                {introCard.meta && (
                  <p className="mt-4 pt-3 border-t border-white/15 text-xs text-zinc-300/80">
                    {introCard.meta}
                  </p>
                )}
              </div>
            </motion.article>
          )}

          {/* Row 2 Center: 04 Typography-First Inverted Split Card (4 cols) */}
          {accessCard && (
            <motion.article
              initial={{ y: 0 }}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              data-gsap-card
              className={clsx(
                "group relative lg:col-span-4 min-h-[340px] sm:min-h-[380px] rounded-[24px] overflow-hidden",
                "bg-[#141418] border border-white/[0.1] hover:border-white/[0.22]",
                "flex flex-col justify-between p-2 transition-colors duration-200 transform-gpu"
              )}
            >
              <div className="px-4 pt-5 pb-4 sm:px-5 sm:pt-6">
                <span className="text-xs font-mono tabular-nums font-medium text-[#FACC15]">
                  {accessCard.eyebrow}
                </span>
                <h3 className="mt-2.5 text-xl sm:text-[1.4rem] font-semibold tracking-[-0.02em] text-white leading-[1.2]">
                  {accessCard.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  {accessCard.description}
                </p>
              </div>

              <div className="relative aspect-[16/9] w-full rounded-[16px] overflow-hidden bg-zinc-900 mt-2">
                <img
                  src={accessCard.imageSrc}
                  alt={accessCard.imageAlt}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                {accessCard.meta && (
                  <span className="relative z-10 flex h-full items-end px-4 pb-3.5 text-xs text-zinc-100/90">
                    {accessCard.meta}
                  </span>
                )}
              </div>
            </motion.article>
          )}

          {/* Row 2 Right: 05 Full-Bleed Skyline Card (4 cols) */}
          {globalCard && (
            <motion.article
              initial={{ y: 0 }}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              data-gsap-card
              className={clsx(
                "group relative lg:col-span-4 min-h-[340px] sm:min-h-[380px] rounded-[24px] overflow-hidden",
                "bg-[#111114] border border-white/[0.1] hover:border-white/[0.22]",
                "flex flex-col justify-between p-6 sm:p-7 transition-colors duration-200 transform-gpu"
              )}
            >
              <div className="absolute inset-0 bg-zinc-900">
                <img
                  src={globalCard.imageSrc}
                  alt={globalCard.imageAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/45 to-black/15" />
              </div>

              <span className="relative z-10 text-xs font-mono tabular-nums font-medium text-[#FACC15]">
                {globalCard.eyebrow}
              </span>

              <div className="relative z-10">
                <h3 className="text-xl sm:text-[1.4rem] font-semibold tracking-[-0.02em] text-white leading-[1.2]">
                  {globalCard.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-200/85">
                  {globalCard.description}
                </p>
                {globalCard.meta && (
                  <p className="mt-4 pt-3 border-t border-white/15 text-xs text-zinc-300/80">
                    {globalCard.meta}
                  </p>
                )}
              </div>
            </motion.article>
          )}
        </div>
      </div>
    </div>
  );
}

export function BentoCard({
  dark = false,
  className = "",
  eyebrow,
  title,
  description,
  graphic,
  fade = [],
}: {
  dark?: boolean;
  className?: string;
  eyebrow: React.ReactNode;
  title: React.ReactNode;
  description: React.ReactNode;
  graphic?: React.ReactNode;
  fade?: ("top" | "bottom")[];
}) {
  return (
    <motion.div
      initial={{ y: 0 }}
      whileHover={{ y: -3 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      data-dark={dark ? "true" : undefined}
      data-gsap-card
      className={clsx(
        "group relative flex flex-col justify-between overflow-hidden rounded-[24px]",
        "bg-[#111114] border border-white/[0.1] hover:border-white/[0.22]",
        "transition-colors duration-200 transform-gpu",
        className
      )}
    >
      <div className="relative h-[22rem] sm:h-[24rem] shrink-0 overflow-hidden">
        {graphic}
        {fade.includes("top") && (
          <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-transparent to-transparent pointer-events-none" />
        )}
        {fade.includes("bottom") && (
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent pointer-events-none" />
        )}
      </div>

      <div className="relative p-6 sm:p-7 z-20 isolate mt-[-120px] text-white">
        <div className="text-xs font-mono tabular-nums font-medium text-[#FACC15]">
          {eyebrow}
        </div>
        <h3 className="mt-2 text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-white">
          {title}
        </h3>
        <p className="mt-2 max-w-[540px] text-sm leading-relaxed text-zinc-200/85">
          {description}
        </p>
      </div>
    </motion.div>
  );
}
