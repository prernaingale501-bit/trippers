import type { Metadata } from 'next';
import { Suspense } from 'react';
import DestinationGuide from './DestinationGuide';

export const metadata: Metadata = {
  title: 'Explore destinations | TripVerse',
  description: 'Explore destination photos, local sights, and nearby places.',
};

export default function DestinationPage() {
  return (
    <Suspense fallback={<main className="wrap guide-loading">Loading photos…</main>}>
      <DestinationGuide />
    </Suspense>
  );
}
