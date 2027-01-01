import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Heart, ThumbsDown, Flame, Users, Briefcase, ChevronRight, Menu, X, ArrowRight, TrendingUp, Sparkles, Building2, Shield, Rocket, Mail, LogIn, User, Play, Pause } from 'lucide-react';
import { ShaderBackground } from './ui/hero-shader';
import { FounderSlider } from './ui/founder-slider-1';
import { NavHeader } from './ui/nav-header';
import ImageMask from './ui/image-mask';
import { FAQSection } from './FAQSection';
import { LandingNavbar } from './LandingNavbar';

import { LandingHome } from './LandingHome';
import { LogoMarquee } from './LogoMarquee';
import { LandingAbout } from './LandingAbout';
import { LandingWhy } from './LandingWhy';
import { Pricing } from './Pricing';
import FooterSection5 from './ui/footer-section-5';
import foundersBg from '../src/assets/images/founders.png';
import goldenGateBg from '../src/assets/images/golden_gate_bridge_1785141940553.jpg';
import { runResponsiveLandingMotion } from '../lib/gsapMotion';

const reviews = [
  {
    id: 1,
    name: "Olugbenga Agboola",
    affiliation: "Founder, Flutterwave",
    quote: "Build something investors can already see customers using.",
    imageSrc: "https://www.lagoonhospitals.com/wp-content/uploads/2022/11/GB.jpg",
    thumbnailSrc: "https://www.lagoonhospitals.com/wp-content/uploads/2022/11/GB.jpg",
  },
  {
    id: 2,
    name: "Shola Akinlade",
    affiliation: "Founder, Paystack",
    quote: "Clarity in storytelling matters.",
    imageSrc: "https://fastly.restofworld.org/uploads/2022/05/Africa-SholaAkinladePressKit-EDITED.png?width=300&dpr=2&crop=1:1",
    thumbnailSrc: "https://fastly.restofworld.org/uploads/2022/05/Africa-SholaAkinladePressKit-EDITED.png?width=300&dpr=2&crop=1:1",
  },
  {
    id: 3,
    name: "Iyinoluwa Aboyeji",
    affiliation: "Founder, Future Africa",
    quote: "Investors invest in people first before products.",
    imageSrc: "https://fastly.restofworld.org/uploads/2022/05/Africa-IyinoluwaAboyejiCourtesy-EDITED.png?width=300&dpr=2&crop=1:1",
    thumbnailSrc: "https://fastly.restofworld.org/uploads/2022/05/Africa-IyinoluwaAboyejiCourtesy-EDITED.png?width=300&dpr=2&crop=1:1",
  },
  {
    id: 4,
    name: "Naval Ravikant",
    affiliation: "Co-Founder, AngelList",
    quote: "Play long-term games with long-term people.",
    imageSrc: "https://upload.wikimedia.org/wikipedia/commons/5/55/Naval_Ravikant_%28cropped%29.jpg",
    thumbnailSrc: "https://upload.wikimedia.org/wikipedia/commons/5/55/Naval_Ravikant_%28cropped%29.jpg",
  },
  {
    id: 5,
    name: "Ron Conway",
    affiliation: "Founder, SV Angel",
    quote: "Invest in founders with deep conviction and a product people genuinely need.",
    imageSrc: "https://upload.wikimedia.org/wikipedia/commons/5/5c/Ron_Conway_1_%28cropped%29.jpg",
    thumbnailSrc: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/Ron_Conway_1_%28cropped%29.jpg/330px-Ron_Conway_1_%28cropped%29.jpg",
  },
];

interface LandingSiteProps {
  onLoginClick: () => void;
  onSignUpClick?: () => void;
  onAdminLoginClick?: () => void;
  onLegalView?: (view: 'privacy' | 'terms') => void;
  onNavigateToBlog?: () => void;
  onNavigateToContact?: () => void;
}

export default function LandingSite({ 
  onLoginClick, 
  onSignUpClick,
  onAdminLoginClick, 
  onLegalView,
  onNavigateToBlog,
  onNavigateToContact 
}: LandingSiteProps) {
    const [currentPage, setCurrentPage] = useState<'home' | 'about' | 'why' | 'founders' | 'pricing'>('home');
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    
    const contentRef = useRef<HTMLDivElement>(null);
    const [showVideo, setShowVideo] = useState(false);
  
    useEffect(() => {
      // Check if we are on mobile/tablet to disable heavy features
      setShowVideo(true);
    }, []);

    useEffect(() => {
      const pathId = window.location.pathname.toLowerCase().replace(/\/+$/, '');
      const hashId = window.location.hash.replace(/^#/, '').toLowerCase();
      const targetId = pathId === '/faq' ? 'faq' : hashId;
      if (targetId === 'about' || targetId === 'why' || targetId === 'founders' || targetId === 'pricing' || targetId === 'faq') {
        if (targetId !== 'faq') {
          setCurrentPage(targetId);
        }
        const scrollTimer = window.setTimeout(() => {
          const element = document.getElementById(targetId);
          if (element) {
            const offset = 80;
            const offsetPosition = element.getBoundingClientRect().top + window.pageYOffset - offset;
            window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
          }
        }, 120);
        return () => window.clearTimeout(scrollTimer);
      }
    }, []);

    useEffect(() => {
      return runResponsiveLandingMotion(contentRef.current);
    }, []);
  
    const [isScrolled, setIsScrolled] = useState(false);
  
    useEffect(() => {
      let ticking = false;
      const handleScroll = () => {
        if (!ticking) {
          window.requestAnimationFrame(() => {
            const scrollPos = window.scrollY;
            setIsScrolled((prev) => (prev ? scrollPos > 16 : scrollPos > 40));
            ticking = false;
          });
          ticking = true;
        }
      };
  
      window.addEventListener('scroll', handleScroll, { passive: true });
      handleScroll();
      
      // Use IntersectionObserver for active section tracking with stable callback
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const sectionId = entry.target.id;
            if (sectionId) {
              setCurrentPage((prev) => (prev === sectionId ? prev : (sectionId as any)));
            }
          }
        });
      }, {
        rootMargin: '-20% 0px -65% 0px'
      });
  
      const sections = ['home', 'about', 'why', 'founders', 'pricing'];
      sections.forEach(id => {
        const el = document.getElementById(id);
        if (el) observer.observe(el);
      });
      
      return () => {
        window.removeEventListener('scroll', handleScroll);
        observer.disconnect();
      };
    }, []);
  
    useEffect(() => {
      if (isMobileMenuOpen) {
        document.body.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = '';
      }
      return () => {
        document.body.style.overflow = '';
      };
    }, [isMobileMenuOpen]);

    const navigateTo = (page: 'home' | 'about' | 'why' | 'founders' | 'pricing' | 'faq' | 'blog' | 'contact') => {
      if (page === 'blog') {
        setIsMobileMenuOpen(false);
        if (onNavigateToBlog) {
          onNavigateToBlog();
        } else {
          try {
            window.history.pushState({}, '', '/blog');
          } catch {
            window.location.hash = '#blog';
          }
        }
        return;
      }
      if (page === 'contact') {
        setIsMobileMenuOpen(false);
        if (onNavigateToContact) {
          onNavigateToContact();
        } else {
          try {
            window.history.pushState({}, '', '/contact');
          } catch {
            window.location.hash = '#contact';
          }
        }
        return;
      }

      if (page !== 'faq') {
        setCurrentPage(page);
      }
      setIsMobileMenuOpen(false);
      if (page === 'faq') {
        try {
          window.history.pushState({}, '', '/faq');
        } catch {
          window.location.hash = '#faq';
        }
      }
      const element = document.getElementById(page);
      if (element) {
        if (page === 'home') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          const offset = 80;
          const elementPosition = element.getBoundingClientRect().top;
          const offsetPosition = elementPosition + window.pageYOffset - offset;

          window.scrollTo({
            top: offsetPosition,
            behavior: 'smooth',
          });
        }
      }
    };

  const handleButtonHover = (e: React.MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => {
    // scale effect removed for "no slow loading"
  };
  
  const handleButtonLeave = (e: React.MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => {
    // scale effect removed for "no slow loading"
  };

  return (
    <ShaderBackground paused={isMobileMenuOpen} className="font-poppins bg-[#0D0D0F] text-white min-h-screen flex flex-col relative selection:bg-[#FFBF00] selection:text-black overflow-x-clip max-w-full">
      {/* Shared Landing Navbar */}
      <LandingNavbar 
        currentPage={currentPage}
        onNavigate={navigateTo}
        onLoginClick={onLoginClick}
        onSignUpClick={onSignUpClick}
        isScrolled={isScrolled}
        onMobileMenuToggle={setIsMobileMenuOpen}
      />

      {/* Main Content Area */}
      <main ref={contentRef} className="flex-1 w-full flex flex-col overflow-x-clip max-w-full">
        <section id="home" className="w-full">
            <LandingHome onNavigate={navigateTo} onLoginClick={onLoginClick} showVideo={showVideo} />
        </section>
        <LogoMarquee />
        <section id="about" className="w-full">
            <LandingAbout />
        </section>
        <section id="why" className="w-full">
            <LandingWhy />
        </section>
        <section id="founders" className="w-full relative py-12 md:py-24 bg-zinc-950 overflow-hidden [contain:layout_paint]">
          <div
            data-gsap-parallax="soft"
            className="absolute -inset-y-[10%] inset-x-0 bg-cover bg-center bg-no-repeat opacity-40 pointer-events-none will-change-transform transform-gpu"
            style={{ backgroundImage: `url(${foundersBg})` }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-zinc-950/80 via-zinc-950/40 to-zinc-950/90 pointer-events-none" />
          <div data-gsap-reveal className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <FounderSlider founders={reviews} className="rounded-3xl" />
          </div>
        </section>
        <section id="pricing" className="w-full relative z-10 overflow-x-clip max-w-full bg-white">
          <Pricing onPlanSelect={onLoginClick} />
        </section>
        <FAQSection />

        {/* Partnering CTA Banner Section */}
        <section className="w-full relative py-28 md:py-36 flex items-center justify-center overflow-hidden [contain:layout_paint] bg-zinc-900 border-t border-white/10">
          <div
            data-gsap-parallax="soft"
            className="absolute -inset-y-[12%] inset-x-0 bg-cover bg-center bg-no-repeat opacity-80 scale-105 will-change-transform transform-gpu"
            style={{
              backgroundImage: `url(${goldenGateBg})`
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/40 to-black/60" />

          <div data-gsap-reveal className="max-w-5xl mx-auto px-6 text-center relative z-10">
            <h2 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-display font-medium text-white tracking-tight leading-tight drop-shadow-md">
              Build what's next.
            </h2>
          </div>
        </section>
      </main>

      {/* Footer */}
      <FooterSection5 onNavigate={navigateTo} onLegalView={onLegalView} onLoginClick={onLoginClick} />

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes scaleX {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }
      `}} />
    </ShaderBackground>
  );
}