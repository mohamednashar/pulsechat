'use client';

import { useEffect } from 'react';
import { useParams } from 'next/navigation';
import ChatWindow from '../../../components/chat/ChatWindow';
import { useChatStore } from '../../../lib/stores/chatStore';

export default function ConversationPage() {
  const { conversationId } = useParams();
  const setActive = useChatStore((s) => s.setActive);

  useEffect(() => {
    setActive(conversationId);
  }, [conversationId, setActive]);

  return <ChatWindow conversationId={conversationId} />;
}
