import React, { useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { TypewriterSequence } from './TypewriterSequence';
import connectImg from '../src/assets/images/connect.png';
import missionFoundersMeeting from '../src/assets/images/mission_founders_meeting_1798795872177.jpg';
import missionTeamCollab from '../src/assets/images/mission_team_collab_1798795870771.jpg';
import missionInvestorPitch from '../src/assets/images/mission_investor_pitch_1798795870345.jpg';

export const LandingAbout = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <div className="w-full py-24 sm:py-32 px-4 sm:px-6 bg-[#FAF6E8] relative overflow-hidden" ref={containerRef}>
      {/* Background Connect.png Image */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <img 
          src={connectImg} 
          alt="" 
          className="w-full h-full object-cover object-center opacity-90" 
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#FAF6E8]/30 via-transparent to-[#FAF6E8]/30" />
      </div>

      {/* Soft Mauve Golden Hour Background Glow */}
      <div
        aria-hidden="true"
        className="absolute top-0 right-0 w-[440px] h-[440px] rounded-full pointer-events-none z-0"
        style={{ background: "radial-gradient(circle, rgba(224, 176, 255, 0.25) 0%, transparent 65%)" }}
      />
      <div className="max-w-7xl mx-auto w-full relative z-10">

        {/* Modern Deconstructed Heading */}
        <div data-gsap-reveal className="mb-20 sm:mb-28 flex flex-col items-center text-center">
          <span
            className="text-xs tracking-[0.25em] font-bold uppercase text-zinc-950 bg-[#E0B0FF]/40 border border-[#E0B0FF]/60 px-4 py-1.5 rounded-full mb-5 shadow-xs"
          >
            Our Mission
          </span>
          <h2 
            className="text-5xl sm:text-7xl md:text-8xl font-black text-zinc-900 leading-[1.0] tracking-tight font-sans"
          >
            Pitching, <span className="italic font-serif font-light text-[#FFBF00]">Evolved.</span>
          </h2>
        </div>

        {/* Improved Bento-grid Layout */}
        <div data-gsap-stagger className="grid lg:grid-cols-3 gap-6 items-stretch">
          
          {/* Main Prop */}
          <div
            data-gsap-card
            className="lg:col-span-2 p-6 sm:p-10 md:p-14 bg-white/90 border border-amber-200/60 shadow-[0_8px_32px_0_rgba(207,181,59,0.08)] rounded-[2.5rem] flex flex-col justify-between min-h-[240px] sm:min-h-[320px] lg:min-h-[380px]"
          >
            <TypewriterSequence 
              className="font-serif text-xl sm:text-3xl md:text-5xl font-light text-zinc-900 leading-[1.15] tracking-tight mb-6 sm:mb-12 block"
              disableAnimation
              segments={[
                { text: "We believe the strongest partnerships start with " },
                { text: "instant alignment", className: "text-[#FFBF00] font-normal italic" },
                { text: ", not endless cold emails. We are redefining how founders tell their stories and how investors deploy capital." }
              ]}
            />
            <div className="h-[1px] w-20 bg-gradient-to-r from-[#FFBF00] to-[#CFB53B]" />
          </div>

          {/* Aesthetic Element */}
          <div
            data-gsap-card
            className="relative aspect-[16/10] sm:aspect-video lg:aspect-auto lg:h-full bg-white border border-amber-200/60 shadow-[0_8px_32px_0_rgba(207,181,59,0.08)] rounded-[2.5rem] overflow-hidden min-h-[200px] sm:min-h-[280px] lg:min-h-[380px] group/img"
          >
            <img 
              src={missionFoundersMeeting} 
              className="w-full h-full object-cover object-top opacity-95 group-hover/img:opacity-100 transition-[transform,opacity] duration-500 group-hover/img:scale-105"
              alt="Founders meeting with an angel investor in a sunlit studio"
              referrerPolicy="no-referrer"
            />
          </div>

          {/* Features */}
          <div className="lg:col-span-3 grid sm:grid-cols-2 gap-6">
            {[
              { 
                bg: missionTeamCollab,
                alt: "Early-stage startup team collaborating in a sunlit office"
              },
              { 
                bg: missionInvestorPitch,
                alt: "Startup founder pitching a product demo to investors"
              }
            ].map((item, i) => (
              <div
                key={i}
                data-gsap-card
                className="p-10 rounded-[2.5rem] border bg-zinc-950 border-zinc-900 shadow-[0_8px_32px_0_rgba(0,0,0,0.15)] text-white relative overflow-hidden group min-h-[220px]"
              >
                {/* Background Image */}
                <div className="absolute inset-0 z-0">
                  <img 
                    src={item.bg} 
                    alt={item.alt} 
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center opacity-90 group-hover:scale-105 transition-transform duration-700" 
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};