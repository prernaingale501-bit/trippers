import type { Metadata } from 'next';
import './style.css';

export const metadata: Metadata = {
  title: 'TripVerse — The world is closer than you think',
  description:
    'Discover extraordinary places and plan your next journey with TripVerse.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
