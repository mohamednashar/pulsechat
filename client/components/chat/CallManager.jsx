'use client';

import { useEffect } from 'react';
import CallModal from './CallModal';
import { useCallStore } from '../../lib/stores/callStore';

export default function CallManager() {
  const init = useCallStore((s) => s.init);
  const call = useCallStore((s) => s.call);

  useEffect(() => {
    init();
  }, [init]);

  return <CallModal call={call} />;
}
