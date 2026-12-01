import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Agentic Disaster Assessment and Response', description: '3D tactical console for UAV flood assessment' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body>{children}</body></html>);
}
