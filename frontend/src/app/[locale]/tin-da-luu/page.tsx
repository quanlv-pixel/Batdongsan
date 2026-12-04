import React from 'react';
import { setRequestLocale } from 'next-intl/server';
import { resolveLocale } from '@/i18n/routing';
import { SavedListingsPageClient } from './SavedListingsPageClient';

export default async function SavedListingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveLocale(rawLocale);
  setRequestLocale(locale);

  return <SavedListingsPageClient />;
}
