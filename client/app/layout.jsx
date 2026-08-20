import './globals.css';
import { Inter } from 'next/font/google';
import Providers from './providers';
import { ToastHost } from '../components/ui/Toast';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata = {
  title: 'PulseChat — Real-time messaging & collaboration',
  description: 'Modern real-time chat and collaboration platform with workspaces, tasks, notes and more.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning className={inter.variable}>
      <body className="h-full overflow-hidden font-sans">
        <Providers>
          <ToastHost />
          {children}
        </Providers>
      </body>
    </html>
  );
}
