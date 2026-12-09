import { getBusinessTrustScore } from '@/actions/business/getBusinessTrustScore';
import { resolvePublicBusinessSlug } from '@/core/business/publicSlug';
import ComplaintBanner from '@/features/business/components/ComplaintBanner';
import { notFound } from 'next/navigation';
import { StorefrontThemeScope } from '../(app)/components/StorefrontThemeScope';

export default async function PublicLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const business = await resolvePublicBusinessSlug(slug);

  if (!business || !business.isActive) {
    return notFound();
  }

  // Fetch trust score for complaint banner
  const trustScore = await getBusinessTrustScore(business.id);

  return (
    <StorefrontThemeScope businessId={business.id} slug={slug}>
      {trustScore && (
        <ComplaintBanner
          verifiedComplaints30d={trustScore.verifiedComplaints30d}
          deactivationRisk={trustScore.deactivationRisk}
          businessName={trustScore.businessName}
          incompleteRate30d={trustScore.incompleteRate30d}
        />
      )}
      {children}
    </StorefrontThemeScope>
  );
}
