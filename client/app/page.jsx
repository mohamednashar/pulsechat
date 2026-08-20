import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import LandingPage from '../components/landing/LandingPage';

export default function Home() {
  if (cookies().get('pulsechat_token')) redirect('/chat');
  return <LandingPage />;
}
