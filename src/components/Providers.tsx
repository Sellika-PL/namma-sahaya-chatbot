
'use client';

import React from 'react';
import { SessionProvider } from 'next-auth/react';
import { LanguageProvider } from '@/context/LanguageContext';
import LanguageOverlay from '@/components/LanguageOverlay';

export default function Providers({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SessionProvider>
      <LanguageProvider>
        <LanguageOverlay />
        {children}
      </LanguageProvider>
    </SessionProvider>
  );
}
