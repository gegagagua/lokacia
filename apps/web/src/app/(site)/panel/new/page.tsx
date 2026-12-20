import { NewPlace } from '@/components/panel/new-place';
import { PLACE_CATEGORIES } from '@lokacia/contracts/core';

export default async function Page({ searchParams }: { searchParams: Promise<{ name?: string; category?: string }> }) {
  const q = await searchParams;
  return <NewPlace name={typeof q.name === 'string' ? q.name.slice(0, 80) : ''} category={PLACE_CATEGORIES.find((c) => c === q.category) ?? 'salon'} />;
}
