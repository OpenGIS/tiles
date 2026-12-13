import { Popup } from 'maplibre-gl';

import { escapeHtml } from './layers.js';

const KIND_LABELS = {
  hut: 'Hut',
  shelter: 'Shelter',
  viewpoint: 'Viewpoint',
  campsite: 'Campsite',
  picnic_site: 'Picnic site',
  drinking_water: 'Drinking water',
  trailhead: 'Trailhead',
  pass: 'Mountain pass',
  ranger_station: 'Ranger station',
  castle: 'Castle',
  information: 'Information',
  parking: 'Parking',
  park: 'Park',
  toilets: 'Toilets',
  playground: 'Playground',
  ferry: 'Ferry terminal',
  lighthouse: 'Lighthouse',
  skiing: 'Ski resort',
};

const ELEVATION_PATTERN = /^(-?\d+(?:\.\d+)?)\s*(?:m|metres?)?$/i;

const elevationFormatter = new Intl.NumberFormat('en-GB', {
  maximumFractionDigits: 1,
});

function prettyKind(kind) {
  const text = String(kind).trim().replace(/[_-]/g, ' ');
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
}

function kindLabel(kind) {
  if (typeof kind !== 'string' || kind.trim() === '') {
    return '';
  }

  return KIND_LABELS[kind] ?? prettyKind(kind);
}

function formatElevation(ele) {
  if (ele === null || ele === undefined) {
    return '';
  }

  const text = String(ele).trim();
  if (text === '') {
    return '';
  }

  const match = text.match(ELEVATION_PATTERN);
  if (!match) {
    return escapeHtml(text);
  }

  return `${elevationFormatter.format(Number(match[1]))} m`;
}

export function poiPopupHtml(properties) {
  const { kind, name, ele } = properties ?? {};

  const label = kindLabel(kind);
  const title = typeof name === 'string' && name.trim() !== '' ? name.trim() : label;

  const detailParts = [];
  if (label && title !== label) {
    detailParts.push(escapeHtml(label));
  }

  const elevation = formatElevation(ele);
  if (elevation) {
    detailParts.push(elevation);
  }

  const heading = `<strong>${escapeHtml(title || 'Point of interest')}</strong>`;
  const details = detailParts.join(' · ');

  return details ? `${heading}<br>${details}` : heading;
}

export function bindPoiPopups(map) {
  const popup = new Popup({ closeOnClick: false, maxWidth: '18rem' });
  const poiLayers = ['pois-circle', 'pois-labels'];

  map.on('click', (event) => {
    if (event.originalEvent?.target?.closest('.maplibregl-popup')) {
      return;
    }

    const layers = poiLayers.filter((id) => map.getLayer(id));
    if (layers.length === 0) {
      popup.remove();
      return;
    }

    const feature = map.queryRenderedFeatures(event.point, { layers })[0];
    if (!feature) {
      popup.remove();
      return;
    }

    const lngLat = feature.geometry?.type === 'Point' ? feature.geometry.coordinates : event.lngLat;

    popup.remove().setLngLat(lngLat).setHTML(poiPopupHtml(feature.properties)).addTo(map);
  });
}
