'use client';
import dynamic from 'next/dynamic';
import * as React from 'react';
import { useTranslations } from 'next-intl';

const MapView = dynamic(() => import('@lokacia/ui/map').then((m) => m.MapView), { ssr: false });

/** The map library is large, so it loads only when the visitor asks for it. */
export function PlaceMap({ lat, lng, name }: { lat: number; lng: number; name: string }) {
  const t = useTranslations('booking');
  const [open, setOpen] = React.useState(false);
  const points = React.useMemo(() => [{ id: 'place', lat, lng, title: name }], [lat, lng, name]);
  if (!open)
    return (
      <button type="button" className="btn btn-quiet" onClick={() => setOpen(true)}>
        {t('openMap')}
      </button>
    );
  return <MapView center={[lng, lat]} zoom={15} points={points} ariaLabel={t('mapLabel', { name })} className="h-80 w-full overflow-hidden rounded-photo" />;
}
