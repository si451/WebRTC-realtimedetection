"use client"

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';

// Dynamic import for client-only component
const ProperMobileClient = dynamic(() => import('./proper-mobile-client'), { ssr: false });

interface MobilePageProps {
  params: Promise<{
    sessionId: string;
  }>;
}

const MobilePage = ({ params }: MobilePageProps) => {
  const [sessionId, setSessionId] = useState<string>('');
  
  useEffect(() => {
    params.then(({ sessionId: id }) => setSessionId(id));
  }, [params]);
  
  if (!sessionId) {
    return (
      <div className="min-h-screen bg-slate-900 text-white p-4 flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4">📱</div>
          <div className="text-xl">Loading Mobile Camera...</div>
        </div>
      </div>
    );
  }
  
  return <ProperMobileClient sessionId={sessionId} />;
};

export default MobilePage;
