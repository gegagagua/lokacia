import { getTranslations } from 'next-intl/server';
import { pageMetadata } from '@/components/portal/seo';
import { PlaceList } from '@/components/site/place-list';
import { listPlaces } from '@/lib/places';

export async function generateMetadata() {
  const t = await getTranslations('site.places');
  // an empty directory is a thin page: index it once there is something to find
  return pageMetadata({ title: t('metaTitle'), description: t('metaDescription'), path: '/places', noindex: (await listPlaces()).length === 0 });
}

export default function Places() {
  return <PlaceList />;
}
