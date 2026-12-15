import type { Metadata } from 'next';
import LoginFlow from './LoginFlow';
import '../bookings/bookings.css';

export const metadata: Metadata = {
  title: 'Sign in | TripVerse',
  description: 'Sign in to continue with your TripVerse booking.',
};

export default function LoginPage() {
  return <LoginFlow />;
}
