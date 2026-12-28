import { ev } from '@/lib/track';
import { getTranslations } from 'next-intl/server';
import type { PlacePublicDto } from '@lokacia/contracts/core';
import { ClientMessages } from '@/i18n/messages-provider';
import { PlaceMap } from './place-map';

/** Address, entrance, parking, route. Shown on the business page and behind the link in the SMS. */
export async function Directions({ place }: { place: Pick<PlacePublicDto, 'name' | 'address' | 'lat' | 'lng' | 'directions' | 'parking'> }) {
  const t = await getTranslations('booking');
  return (
    <section>
      <h2 className="text-[24px]">{t('where')}</h2>
      <p className="mt-2 text-[18px]">{place.address}</p>
      <dl className="mt-4 flex flex-col gap-3">
        {place.directions && (
          <div>
            <dt className="font-bold">{t('entrance')}</dt>
            <dd className="max-w-[60ch] whitespace-pre-line">{place.directions}</dd>
          </div>
        )}
        {place.parking && (
          <div>
            <dt className="font-bold">{t('parking')}</dt>
            <dd className="max-w-[60ch] whitespace-pre-line">{place.parking}</dd>
          </div>
        )}
      </dl>
      {place.lat !== null && place.lng !== null && (
        <div className="mt-5 flex flex-wrap gap-3">
          <a className="btn btn-primary" href={`https://waze.com/ul?ll=${place.lat},${place.lng}&navigate=yes`} target="_blank" rel="noopener noreferrer" {...ev('place_route', { place: place.name })}>
            {t('route')}
          </a>
          <ClientMessages only={['booking']}>
            <PlaceMap lat={place.lat} lng={place.lng} name={place.name} />
          </ClientMessages>
        </div>
      )}
    </section>
  );
}
