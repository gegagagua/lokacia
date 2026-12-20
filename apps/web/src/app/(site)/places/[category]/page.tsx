import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { pageMetadata } from '@/components/portal/seo';
import { PlaceList } from '@/components/site/place-list';
import { categoryFromPath } from '@/lib/categories';
import { listPlaces } from '@/lib/places';

type Props = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: Props) {
  const path = (await params).category;
  const category = categoryFromPath(path);
  if (!category) notFound();
  const [t, places] = await Promise.all([getTranslations('site'), listPlaces(category)]);
  const title = t(`categoriesPlural.${category}`);
  return pageMetadata({ title, description: t('places.categoryLead', { category: title }), path: `/places/${path}`, noindex: places.length === 0 });
}

export default async function PlacesInCategory({ params }: Props) {
  const category = categoryFromPath((await params).category);
  if (!category) notFound();
  return <PlaceList category={category} />;
}
