export interface ParsedGoogleMapLocation {
  cleanQuery: string;
  coordinates?: { lat: number; lng: number };
  directEmbedUrl?: string;
  externalUrl: string;
  embedSrc: string;
}

function getConfiguredMapsApiKey(): string {
  try {
    const viteKey = (import.meta as unknown as { env?: Record<string, string> }).env
      ?.VITE_GOOGLE_MAPS_API_KEY;
    if (viteKey && viteKey.trim() && viteKey !== 'MY_GOOGLE_MAPS_API_KEY') {
      return viteKey.trim();
    }
  } catch {
    // ignore
  }
  try {
    const procKey = process.env.GOOGLE_MAPS_API_KEY;
    if (procKey && procKey.trim() && procKey !== 'MY_GOOGLE_MAPS_API_KEY') {
      return procKey.trim();
    }
  } catch {
    // ignore
  }
  return '';
}

/**
 * Extracts a clean location query, coordinates, or embed URL from user input:
 * - Plain address or business name (e.g. "Av. Paulista, 1578 - São Paulo - SP")
 * - Google Maps place link (e.g. "https://www.google.com/maps/place/Av.+Paulista/@-23.5614,-46.6558,17z/...")
 * - Google Maps search link (e.g. "https://www.google.com/maps?q=...")
 * - Coordinates (e.g. "-23.561414, -46.6558819")
 * - Full <iframe src="https://www.google.com/maps/embed?..."> snippet
 */
export function resolveGoogleMapBlockUrls(params: {
  rawInput: string;
  fallbackAddress?: string;
  zoom?: number;
  mapType?: 'roadmap' | 'satellite';
  customLinkUrl?: string;
}): ParsedGoogleMapLocation {
  const {
    rawInput,
    fallbackAddress = 'Av. Paulista, 1578 - Bela Vista, São Paulo - SP',
    zoom = 16,
    mapType = 'roadmap',
    customLinkUrl,
  } = params;

  const trimmed = (rawInput || fallbackAddress || '').trim();
  const safeZoom = Math.min(20, Math.max(3, Number(zoom) || 16));
  const safeMapType = mapType === 'satellite' ? 'satellite' : 'roadmap';

  let cleanQuery = trimmed || 'São Paulo, SP, Brasil';
  let coordinates: { lat: number; lng: number } | undefined;
  let directEmbedUrl: string | undefined;

  // 1. Check if user pasted an <iframe src="..."> snippet
  const iframeSrcMatch = trimmed.match(/src=["']([^"']+)["']/i);
  const candidateUrl = iframeSrcMatch ? iframeSrcMatch[1].trim() : trimmed;

  // 2. Check if user pasted a direct google.com/maps/embed?pb=... URL
  if (/^https?:\/\/(www\.)?google\.[a-z.]+\/maps\/embed/i.test(candidateUrl)) {
    try {
      const u = new URL(candidateUrl);
      u.searchParams.delete('solution_id');
      directEmbedUrl = u.toString();
      const qParam = u.searchParams.get('q') || u.searchParams.get('center');
      if (qParam) {
        cleanQuery = decodeURIComponent(qParam.replace(/\+/g, ' '));
      } else {
        cleanQuery = fallbackAddress || 'Localização no Google Maps';
      }
    } catch {
      directEmbedUrl = candidateUrl;
    }
  } else if (/^https?:\/\//i.test(candidateUrl)) {
    // 3. Parse standard Google Maps URLs (e.g. /maps/place/Name/@lat,lng or ?q=...)
    try {
      const u = new URL(candidateUrl);

      // Extract @lat,lng from pathname if present
      const atCoordMatch = u.pathname.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
      if (atCoordMatch) {
        const lat = parseFloat(atCoordMatch[1]);
        const lng = parseFloat(atCoordMatch[2]);
        if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
          coordinates = { lat, lng };
        }
      }

      // Extract place name from /maps/place/<PlaceName>/
      const placeMatch = u.pathname.match(/\/maps\/place\/([^/@]+)/i);
      const searchMatch = u.pathname.match(/\/maps\/search\/([^/@]+)/i);
      const qParam =
        u.searchParams.get('q') ||
        u.searchParams.get('query') ||
        u.searchParams.get('destination') ||
        u.searchParams.get('daddr');

      if (qParam) {
        cleanQuery = decodeURIComponent(qParam.replace(/\+/g, ' ')).trim();
      } else if (placeMatch && placeMatch[1]) {
        cleanQuery = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
      } else if (searchMatch && searchMatch[1]) {
        cleanQuery = decodeURIComponent(searchMatch[1].replace(/\+/g, ' ')).trim();
      } else if (coordinates) {
        cleanQuery = `${coordinates.lat},${coordinates.lng}`;
      } else if (fallbackAddress && !fallbackAddress.startsWith('http')) {
        cleanQuery = fallbackAddress;
      }
    } catch {
      cleanQuery = fallbackAddress || 'São Paulo, SP';
    }
  }

  // 4. Check if cleanQuery itself is a "lat, lng" coordinate pair
  const rawCoordMatch = cleanQuery.match(/^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/);
  if (rawCoordMatch) {
    const lat = parseFloat(rawCoordMatch[1]);
    const lng = parseFloat(rawCoordMatch[2]);
    if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
      coordinates = { lat, lng };
      cleanQuery = `${lat},${lng}`;
    }
  }

  const apiKey = getConfiguredMapsApiKey();
  let embedSrc = '';

  if (directEmbedUrl) {
    embedSrc = directEmbedUrl;
  } else if (apiKey) {
    // Official Google Maps Embed API v1 (strictly allowed parameters only: key, q, center, zoom, maptype, language, region)
    if (coordinates && cleanQuery === `${coordinates.lat},${coordinates.lng}`) {
      const qs = new URLSearchParams({
        key: apiKey,
        center: `${coordinates.lat},${coordinates.lng}`,
        zoom: String(safeZoom),
        maptype: safeMapType,
        language: 'pt-BR',
        region: 'BR',
      });
      embedSrc = `https://www.google.com/maps/embed/v1/view?${qs.toString()}`;
    } else {
      const qs = new URLSearchParams({
        key: apiKey,
        q: cleanQuery,
        zoom: String(safeZoom),
        maptype: safeMapType,
        language: 'pt-BR',
        region: 'BR',
      });
      if (coordinates) {
        qs.set('center', `${coordinates.lat},${coordinates.lng}`);
      }
      embedSrc = `https://www.google.com/maps/embed/v1/place?${qs.toString()}`;
    }
  } else {
    // Universal Google Maps Embed fallback
    const qs = new URLSearchParams({
      q: cleanQuery,
      t: safeMapType === 'satellite' ? 'k' : 'm',
      z: String(safeZoom),
      hl: 'pt-BR',
      ie: 'UTF8',
      iwloc: '',
      output: 'embed',
    });
    embedSrc = `https://maps.google.com/maps?${qs.toString()}`;
  }

  // Build external "Open in Google Maps" link
  let externalUrl = '';
  if (customLinkUrl && customLinkUrl.trim().startsWith('http')) {
    externalUrl = customLinkUrl.trim();
  } else if (
    /^https?:\/\/(www\.)?(google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(
      candidateUrl
    ) &&
    !directEmbedUrl
  ) {
    externalUrl = candidateUrl;
  } else {
    const searchTarget = coordinates
      ? `${coordinates.lat},${coordinates.lng}`
      : cleanQuery;
    externalUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      searchTarget
    )}`;
  }

  return {
    cleanQuery,
    coordinates,
    directEmbedUrl,
    externalUrl,
    embedSrc,
  };
}
