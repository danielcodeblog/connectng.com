import React, { useState } from "react";
import { FlutedGlass } from "@paper-design/shaders-react";
import { ConnectUpIcon } from "./ConnectUpLogo";

const companyName = "ConnectUp";

const ConnectUpLogo = ({ className }: { className?: string }) => {
  return (
    <div className={`flex items-center gap-1 cursor-pointer p-0 select-none ${className}`}>
      <ConnectUpIcon className="w-8 h-8 -ml-1" />
      <span className="font-[800] text-2xl tracking-tighter -ml-0.5 leading-none">
        <span className="text-white">connect</span>
        <span className="text-zinc-950">up</span>
      </span>
    </div>
  );
};

const footerLinks = [
  {
    title: "Platform",
    links: [
      { name: "Home", href: "/" },
      { name: "For Founders", href: "/founders" },
      { name: "For Investors", href: "/investor" },
      { name: "FAQ", href: "/faq" },
      { name: "Pricing", href: "/#pricing" },
    ],
  },
  {
    title: "Company",
    links: [
      { name: "About", href: "/about" },
      { name: "Blog", href: "/blog" },
      { name: "Contact", href: "/contact" },
      { name: "Privacy", href: "/privacy" },
      { name: "Terms", href: "/terms" },
    ],
  },
  {
    title: "Social",
    links: [
      { name: "X", href: "https://x.com/connectupp" },
      { name: "Instagram", href: "https://www.instagram.com/_connectup/" },
      { name: "LinkedIn", href: "https://www.linkedin.com/in/connectup-b8a327456/" },
      { name: "Sign In", href: "/auth" },
    ],
  },
];

interface FooterSection5Props {
  onNavigate?: (page: 'home' | 'about' | 'why' | 'blog' | 'founders' | 'pricing' | 'faq' | 'contact') => void;
  onLegalView?: (view: 'privacy' | 'terms') => void;
  onLoginClick?: () => void;
}

export default function FooterSection5({ onNavigate, onLegalView, onLoginClick }: FooterSection5Props) {
  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, name: string, href: string) => {
    if (href.startsWith("https://")) {
      return;
    }
    e.preventDefault();
    if (href === "/") {
      onNavigate?.('home');
    } else if (href === "/about") {
      onNavigate?.('about');
    } else if (href === "/#why") {
      onNavigate?.('why');
    } else if (href === "/#pricing") {
      onNavigate?.('pricing');
    } else if (href === "/faq") {
      onNavigate?.('faq');
    } else if (href === "/blog") {
      onNavigate?.('blog');
    } else if (href === "/contact") {
      onNavigate?.('contact');
    } else if (href === "/terms" || name === "Terms") {
      try {
        window.history.pushState({}, '', '/terms');
      } catch {}
      onLegalView?.('terms');
    } else if (href === "/privacy" || name === "Privacy") {
      try {
        window.history.pushState({}, '', '/privacy');
      } catch {}
      onLegalView?.('privacy');
    } else if (href === "/founders" || href === "/investor" || href === "/auth") {
      try {
        window.history.pushState({}, '', href);
        window.dispatchEvent(new PopStateEvent('popstate'));
      } catch {
        onLoginClick?.();
      }
      if (!onNavigate && onLoginClick) {
        onLoginClick();
      }
    }
  };

  return (
    <footer className="w-full bg-[#FFBF00] relative overflow-hidden antialiased [font-synthesis:none] border-t border-black/10">
      {/* Accent gradient line at the top of the footer */}
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/50 via-black/10 to-transparent z-20" />

      {/* Main Panel Section */}
      <div className="relative w-full bg-[#FFBF00] z-10 min-h-[350px]">
        {/* Background Shader */}
        <div className="absolute inset-0 z-0 pointer-events-none opacity-20 [contain:layout_paint] transform-gpu">
          <FlutedGlass
            size={0.89}
            shape="lines"
            angle={0}
            distortionShape="prism"
            distortion={0.5}
            shift={0}
            blur={0}
            edges={0.25}
            stretch={0}
            scale={1.11}
            fit="cover"
            highlights={0.3}
            shadows={0.3}
            grainMixer={0.1}
            grainOverlay={0.1}
            colorBack="#00000000"
            colorHighlight="#FFFFFF"
            colorShadow="#000000"
            className="w-full h-full bg-transparent"
          />
        </div>

        {/* Ambient Glows (radial gradients, zero blur filter cost) */}
        <div
          aria-hidden="true"
          className="absolute top-1/2 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[460px] h-[460px] rounded-full pointer-events-none z-0"
          style={{ background: "radial-gradient(circle, rgba(224, 176, 255, 0.3) 0%, transparent 65%)" }}
        />
        <div
          aria-hidden="true"
          className="absolute bottom-12 right-1/4 translate-x-1/2 w-[380px] h-[380px] rounded-full pointer-events-none z-0"
          style={{ background: "radial-gradient(circle, rgba(207, 181, 59, 0.3) 0%, transparent 65%)" }}
        />

        {/* Content */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-20 flex flex-col justify-between gap-16">
          <div className="flex flex-col md:flex-row justify-between gap-16 md:gap-8 items-start">
            {/* Left Side */}
            <div className="flex flex-col justify-between max-w-[300px] w-full relative z-10 text-left">
              <div className="flex flex-col items-start">
                {/* Brand Logo */}
                <a
                  href="/"
                  onClick={(e) => handleLinkClick(e, "Home", "/")}
                  aria-label="Connect Up Home"
                >
                  <ConnectUpLogo className="mb-4" />
                </a>
                <h2 className="text-white/90 text-lg md:text-xl font-light leading-snug max-w-[280px] text-left">
                  Redefining capital formation <br />
                  <span className="font-extrabold text-white">
                    for the next generation.
                  </span>
                </h2>
                <p className="text-zinc-900/70 text-sm mt-3 font-medium leading-relaxed max-w-[280px] text-left">
                  Connecting ambitious individuals directly with venture capital firms, institutional investors, and active angel investors globally.
                </p>
              </div>
            </div>

            {/* Right Side - Links */}
            <nav aria-label="Footer Navigation" className="grid grid-cols-2 sm:grid-cols-3 gap-10 md:gap-14 lg:mt-0 mt-6 text-left">
              {footerLinks.map((section) => {
                const mid = Math.ceil(section.title.length / 2);
                const firstHalf = section.title.slice(0, mid);
                const secondHalf = section.title.slice(mid);
                return (
                  <div key={section.title} className="flex flex-col gap-5 items-start">
                    <h3 className="font-extrabold text-lg md:text-xl tracking-wider uppercase">
                      <span className="text-white">{firstHalf}</span>
                      <span className="text-zinc-950">{secondHalf}</span>
                    </h3>
                    <ul className="flex flex-col gap-3.5 md:gap-4">
                      {section.links.map((link) => {
                        const isExternal = link.href.startsWith("https://");
                        return (
                          <li key={link.name}>
                            <a
                              href={link.href}
                              target={isExternal ? "_blank" : undefined}
                              rel={isExternal ? "noopener noreferrer" : undefined}
                              onClick={(e) => handleLinkClick(e, link.name, link.href)}
                              className="text-white/85 hover:text-white hover:underline transition-all text-base md:text-[17px] font-semibold"
                            >
                              {link.name}
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </nav>
          </div>

          <div className="pt-8 border-t border-black/10 flex flex-col md:flex-row justify-between items-center gap-6 relative z-10">
            <p className="font-medium text-zinc-950/70 text-xs md:text-[13px]">
              © 2026 {companyName}. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}