import type { Metadata } from 'next';

// Landing Components
import AllIncludedSection from './(main)/home/AllIncludedSection';
import BenefitsSection from './(main)/home/BenefitsSection';
import ContactSection from './(main)/home/ContactSection';
import CtaBanner from './(main)/home/CtaBanner';
import DemoSection from './(main)/home/DemoSection';
import FaqSection from './(main)/home/FaqSection';
import FloatingNav from './(main)/home/FloatingNav';
import FooterSection from './(main)/home/FooterSection';
import HeroSection from './(main)/home/HeroSection';
// ValueStripSection intentionally omitted: the template goes hero → payment marquee.
import JourneySection from './(main)/home/JourneySection';

// Server-rendered landing: crawlers always get real HTML, never an empty shell.
import LandingMotion from './(main)/home/LandingMotion';
import LandingSessionRedirect from './(main)/home/LandingSessionRedirect';
import PaymentMethodsSection from './(main)/home/PaymentMethodsSection';
import PricingSection from './(main)/home/PricingSection';
import StatsSection from './(main)/home/StatsSection';
import TrustSection from './(main)/home/TrustSection';

export const metadata: Metadata = {
  description:
    'Crea tu tienda online en minutos con Store Lite: inventario, pedidos y pagos en un solo lugar.',
  alternates: { canonical: '/' },
};

// Vista exclusiva para NO AUTENTICADOS (La landing page).
// La sesión se resuelve en cliente vía LandingSessionRedirect: si hay usuario,
// redirige a /onboarding sin ocultar el contenido estático del server.
export default function HomePage() {
  return (
    <div>
      <LandingSessionRedirect />
      <FloatingNav />
      <LandingMotion>
        <HeroSection />
        <PaymentMethodsSection />
        <BenefitsSection />
        <DemoSection />
        <StatsSection />
        <JourneySection />
        <AllIncludedSection />
        <PricingSection />
        <TrustSection />
        <ContactSection />
        <FaqSection />
        <CtaBanner />
      </LandingMotion>
      <FooterSection />
    </div>
  );
}
