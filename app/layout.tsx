import type { Metadata } from 'next';
import './globals.css';
import '@/components/geo-boundary/geo-boundary.css';

export const metadata: Metadata = {
  title: 'Geo Boundary POC',
  description: 'Assign geo boundaries to offices',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
