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
  description?: React.ReactNode;
  imageSrc: string;
  imageAlt: string;
  className?: string;
}

const DEFAULT_CARDS: BentoCardItem[] = [
  {
    eyebrow: "01 · Matching",
    title: "Matched by stage & sector",
    imageSrc: matchingBoardroomImg,
    imageAlt: "Executive boardroom overlooking twilight city skyline",
  },
  {
    eyebrow: "02 · Dealrooms",
    title: "One room for your pitch",
    imageSrc: verifiedVaultImg,
    imageAlt: "Illuminated archival vault drawers for audited venture records",
  },
  {
    eyebrow: "03 · Fast Intros",
    title: "From intro to call fast",
    imageSrc: founderSprintImg,
    imageAlt: "Founders collaborating over pitch notes at golden hour",
  },
  {
    eyebrow: "04 · Direct Access",
    title: "Reach decision makers",
    imageSrc: partnerAtriumImg,
    imageAlt: "Venture partners meeting inside a modern stone and glass atrium",
  },
  {
    eyebrow: "05 · Global",
    title: "Backers worldwide",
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

const GLASS_CARD_BASE = clsx(
  "group relative rounded-[24px] overflow-hidden transform-gpu",
  "bg-white/[0.06] backdrop-blur-2xl",
  "border border-white/[0.16] hover:border-white/[0.3]",
  "shadow-[inset_0_1px_0_0_rgba(255,255,255,0.28),0_24px_48px_-20px_rgba(0,0,0,0.7)]",
  "transition-[border-color,background-color,box-shadow] duration-200"
);

const GLASS_CAPTION = clsx(
  "relative z-10 rounded-[16px] px-5 py-4",
  "bg-white/[0.09] backdrop-blur-xl",
  "border border-white/[0.18]",
  "shadow-[inset_0_1px_0_0_rgba(255,255,255,0.26)]"
);

export default function FUIBentoGridDark({
  eyebrow = "Why Connect Up",
  heading = "Built for founders and active backers.",
  cards = DEFAULT_CARDS,
}: FUIBentoGridDarkProps) {
  const [heroCard, dealroomCard, introCard, accessCard, globalCard] = cards;

  return (
    <div className="relative w-full py-20 sm:py-28 px-4 sm:px-8 lg:px-16 bg-[#07080D] border-y border-white/[0.08] text-white overflow-hidden [contain:layout_paint]">
      {/* Soft ambient light orbs behind glass surfaces for subtle refraction */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 left-[12%] w-[520px] h-[520px] rounded-full"
        style={{ background: "radial-gradient(circle, rgba(250, 204, 21, 0.16) 0%, transparent 65%)" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-[10%] w-[600px] h-[600px] rounded-full"
        style={{ background: "radial-gradient(circle, rgba(56, 189, 248, 0.2) 0%, transparent 65%)" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent"
      />

      <div className="relative z-10 max-w-7xl mx-auto flex flex-col">
        {/* Minimal editorial header */}
        <div data-gsap-reveal className="flex flex-col max-w-2xl mb-10 sm:mb-12">
          <span className="text-xs font-medium tracking-[0.04em] text-[#FACC15] mb-2.5">
            {eyebrow}
          </span>
          <h2 className="font-sans tracking-[-0.03em] text-3xl sm:text-4xl md:text-[3rem] font-semibold text-white leading-[1.08] [text-wrap:balance]">
            {heading}
          </h2>
        </div>

        {/* Glassy asymmetric 12-column bento grid */}
        <div
          data-gsap-stagger
          className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5"
        >
          {/* 01 · Hero full-bleed glass card (7 cols) */}
          {heroCard && (
            <motion.article
              initial={{ y: 0 }}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              data-gsap-card
              className={clsx(
                GLASS_CARD_BASE,
                "lg:col-span-7 min-h-[360px] sm:min-h-[420px] flex flex-col justify-between p-3 sm:p-4"
              )}
            >
              <div className="absolute inset-0 bg-zinc-900">
                <img
                  src={heroCard.imageSrc}
                  alt={heroCard.imageAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-white/[0.05]" />
              </div>

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.14] via-transparent to-transparent"
              />

              <div className="relative z-10 flex justify-end p-1">
                <span
                  aria-hidden="true"
                  className="w-9 h-9 rounded-full bg-white/[0.14] backdrop-blur-xl border border-white/25 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.35)] flex items-center justify-center text-white group-hover:bg-white group-hover:text-zinc-950 transition-colors duration-200"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>

              <div className={clsx(GLASS_CAPTION, "max-w-md")}>
                <span className="text-[11px] font-mono tabular-nums font-medium text-[#FDE047]">
                  {heroCard.eyebrow}
                </span>
                <h3 className="mt-1 text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-white leading-tight">
                  {heroCard.title}
                </h3>
              </div>
            </motion.article>
          )}

          {/* 02 · Framed glass split card (5 cols) */}
          {dealroomCard && (
            <motion.article
              initial={{ y: 0 }}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              data-gsap-card
              className={clsx(
                GLASS_CARD_BASE,
                "lg:col-span-5 min-h-[360px] sm:min-h-[420px] flex flex-col justify-between p-3 sm:p-4"
              )}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.12] via-transparent to-transparent"
              />

              <div className="relative flex-1 min-h-[220px] w-full rounded-[16px] overflow-hidden bg-zinc-900 border border-white/10">
                <img
                  src={dealroomCard.imageSrc}
                  alt={dealroomCard.imageAlt}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
              </div>

              <div className="relative z-10 px-2 pt-5 pb-1">
                <span className="text-[11px] font-mono tabular-nums font-medium text-[#FDE047]">
                  {dealroomCard.eyebrow}
                </span>
                <h3 className="mt-1 text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-white leading-tight">
                  {dealroomCard.title}
                </h3>
              </div>
            </motion.article>
          )}

          {/* 03 · Full-bleed glass card (4 cols) */}
          {introCard && (
            <motion.article
              initial={{ y: 0 }}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              data-gsap-card
              className={clsx(
                GLASS_CARD_BASE,
                "lg:col-span-4 min-h-[320px] sm:min-h-[350px] flex flex-col justify-end p-3 sm:p-4"
              )}
            >
              <div className="absolute inset-0 bg-zinc-900">
                <img
                  src={introCard.imageSrc}
                  alt={introCard.imageAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-white/[0.04]" />
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.12] via-transparent to-transparent"
              />

              <div className={GLASS_CAPTION}>
                <span className="text-[11px] font-mono tabular-nums font-medium text-[#FDE047]">
                  {introCard.eyebrow}
                </span>
                <h3 className="mt-1 text-lg sm:text-xl font-semibold tracking-[-0.02em] text-white leading-tight">
                  {introCard.title}
                </h3>
              </div>
            </motion.article>
          )}

          {/* 04 · Inverted framed glass card (4 cols) */}
          {accessCard && (
            <motion.article
              initial={{ y: 0 }}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              data-gsap-card
              className={clsx(
                GLASS_CARD_BASE,
                "lg:col-span-4 min-h-[320px] sm:min-h-[350px] flex flex-col justify-between p-3 sm:p-4"
              )}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.14] via-transparent to-transparent"
              />

              <div className="relative z-10 px-2 pt-2 pb-4">
                <span className="text-[11px] font-mono tabular-nums font-medium text-[#FDE047]">
                  {accessCard.eyebrow}
                </span>
                <h3 className="mt-1 text-lg sm:text-xl font-semibold tracking-[-0.02em] text-white leading-tight">
                  {accessCard.title}
                </h3>
              </div>

              <div className="relative flex-1 min-h-[190px] w-full rounded-[16px] overflow-hidden bg-zinc-900 border border-white/10">
                <img
                  src={accessCard.imageSrc}
                  alt={accessCard.imageAlt}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
              </div>
            </motion.article>
          )}

          {/* 05 · Full-bleed glass skyline card (4 cols) */}
          {globalCard && (
            <motion.article
              initial={{ y: 0 }}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              data-gsap-card
              className={clsx(
                GLASS_CARD_BASE,
                "lg:col-span-4 min-h-[320px] sm:min-h-[350px] flex flex-col justify-end p-3 sm:p-4"
              )}
            >
              <div className="absolute inset-0 bg-zinc-900">
                <img
                  src={globalCard.imageSrc}
                  alt={globalCard.imageAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-white/[0.04]" />
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.12] via-transparent to-transparent"
              />

              <div className={GLASS_CAPTION}>
                <span className="text-[11px] font-mono tabular-nums font-medium text-[#FDE047]">
                  {globalCard.eyebrow}
                </span>
                <h3 className="mt-1 text-lg sm:text-xl font-semibold tracking-[-0.02em] text-white leading-tight">
                  {globalCard.title}
                </h3>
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
  graphic,
  fade = [],
}: {
  dark?: boolean;
  className?: string;
  eyebrow: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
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
      className={clsx(GLASS_CARD_BASE, "flex flex-col justify-end p-3 sm:p-4 min-h-[340px]", className)}
    >
      <div className="absolute inset-0 overflow-hidden">
        {graphic}
        {fade.includes("top") && (
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-transparent pointer-events-none" />
        )}
        {fade.includes("bottom") && (
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent pointer-events-none" />
        )}
      </div>

      <div className={GLASS_CAPTION}>
        <div className="text-[11px] font-mono tabular-nums font-medium text-[#FDE047]">
          {eyebrow}
        </div>
        <h3 className="mt-1 text-lg sm:text-xl font-semibold tracking-[-0.02em] text-white">
          {title}
        </h3>
      </div>
    </motion.div>
  );
}
