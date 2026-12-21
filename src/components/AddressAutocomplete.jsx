import { useState, useEffect, useRef } from 'react';
import { MapPin, Navigation, ExternalLink, Loader2 } from 'lucide-react';
import { STORE_COORDS } from '../../shared/deliveryPricing.js';

const GMAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
// Strict India bounding box: minLon, minLat, maxLon, maxLat
const INDIA_BBOX = '68.1,6.5,97.4,37.1';

function loadGoogleMapsScript(apiKey) {
  return new Promise((resolve, reject) => {
    if (window.google?.maps?.places) {
      resolve(window.google.maps);
      return;
    }
    const existing = document.getElementById('alphatails-gmaps-script');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google?.maps));
      existing.addEventListener('error', reject);
      return;
    }
    const script = document.createElement('script');
    script.id = 'alphatails-gmaps-script';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google?.maps);
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

function isInIndia(lat, lon, countryCode, label) {
  const nLat = Number(lat);
  const nLon = Number(lon);
  if (Number.isFinite(nLat) && Number.isFinite(nLon)) {
    if (nLat < 6.4 || nLat > 37.2 || nLon < 68.0 || nLon > 97.5) return false;
  }
  if (countryCode && String(countryCode).toUpperCase() !== 'IN') return false;
  if (label && !countryCode && !String(label).toLowerCase().includes('india')) return false;
  return true;
}

function formatPhotonFeature(f) {
  const p = f.properties || {};
  const coords = f.geometry?.coordinates || [];
  const lat = coords[1];
  const lon = coords[0];
  if (!isInIndia(lat, lon, p.countrycode, p.country)) return null;

  const streetLine = [p.housenumber, p.street].filter(Boolean).join(' ');
  const parts = [
    p.name,
    streetLine,
    p.locality,
    p.district || p.suburb,
    p.city || p.town || p.village,
    p.county,
    p.state,
    p.postcode,
    p.country || 'India',
  ].filter(Boolean);

  const unique = [];
  for (const part of parts) {
    if (!unique.some((u) => u.toLowerCase() === String(part).toLowerCase())) {
      unique.push(part);
    }
  }
  const label = unique.join(', ');
  if (!label) return null;

  return {
    id: `ph-${p.osm_type || 'p'}-${p.osm_id || Math.random().toString(36).slice(2)}`,
    title: p.name || streetLine || p.district || unique[0] || '',
    label,
    lat: Number(lat),
    lon: Number(lon),
  };
}

async function searchPhotonIndia(query, userCoords) {
  const lat = userCoords?.lat ?? STORE_COORDS.lat;
  const lon = userCoords?.lon ?? STORE_COORDS.lng;
  const url =
    `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}` +
    `&limit=8&lang=en&lat=${lat}&lon=${lon}&bbox=${INDIA_BBOX}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = await res.json().catch(() => ({}));
  const features = Array.isArray(data.features) ? data.features : [];
  return features.map(formatPhotonFeature).filter(Boolean).slice(0, 6);
}

async function searchNominatimIndia(query) {
  const viewbox = '79.10,13.90,79.75,13.35'; // Tirupati & nearby AP bias (not bounded, still strict countrycodes=in)
  const url =
    `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1` +
    `&countrycodes=in&limit=6&viewbox=${viewbox}&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) return [];
  const data = await res.json().catch(() => []);
  if (!Array.isArray(data)) return [];
  return data
    .filter((item) => isInIndia(item.lat, item.lon, item.address?.country_code, item.display_name))
    .map((item) => {
      const a = item.address || {};
      const streetLine = [a.house_number, a.road || a.street].filter(Boolean).join(' ');
      const title =
        item.name ||
        streetLine ||
        a.suburb ||
        a.neighbourhood ||
        item.display_name.split(',')[0];
      return {
        id: `nom-${item.place_id}`,
        title,
        label: item.display_name,
        lat: Number(item.lat),
        lon: Number(item.lon),
      };
    });
}

export default function AddressAutocomplete({ value, onChange, onCoordsChange, required = true }) {
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [noResults, setNoResults] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);
  const [selectedCoords, setSelectedCoords] = useState(null);
  const [userCoords, setUserCoords] = useState(null);
  const serviceRef = useRef(null);
  const timerRef = useRef(null);
  const lastSelectedRef = useRef('');
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!GMAPS_KEY) return;
    loadGoogleMapsScript(GMAPS_KEY)
      .then((maps) => {
        if (maps?.places?.AutocompleteService) {
          serviceRef.current = new maps.places.AutocompleteService();
          setGoogleReady(true);
        }
      })
      .catch(() => setGoogleReady(false));
  }, []);

  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    const query = (value || '').trim();
    if (query === lastSelectedRef.current) return;
    if (query.length < 3) {
      setSuggestions([]);
      setNoResults(false);
      setOpen(false);
      return;
    }

    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      setLoading(true);
      setNoResults(false);
      try {
        if (googleReady && serviceRef.current) {
          serviceRef.current.getPlacePredictions(
            { input: query, componentRestrictions: { country: 'in' } },
            (preds, status) => {
              setLoading(false);
              if (status === 'OK' && Array.isArray(preds) && preds.length > 0) {
                const mapped = preds.map((p) => ({
                  id: p.place_id,
                  title: p.structured_formatting?.main_text || p.description,
                  label: p.description,
                }));
                setSuggestions(mapped);
                setOpen(true);
                // Auto-geocode top match when typing a manual full address
                if (query.length >= 6 && window.google?.maps?.Geocoder) {
                  new window.google.maps.Geocoder().geocode(
                    { address: mapped[0].label, componentRestrictions: { country: 'IN' } },
                    (res, st) => {
                      if (st === 'OK' && res?.[0]?.geometry?.location) {
                        const lat = res[0].geometry.location.lat();
                        const lng = res[0].geometry.location.lng();
                        setSelectedCoords({ lat, lon: lng });
                        if (onCoordsChange) onCoordsChange({ lat, lng });
                      }
                    }
                  );
                }
              } else {
                setSuggestions([]);
                setNoResults(true);
                setOpen(true);
              }
            }
          );
          return;
        }

        // Strict India-only search: Nominatim gives accurate street names & pincodes,
        // Photon gives fast fuzzy matching. Combine both & deduplicate!
        const [nomResults, phResults] = await Promise.all([
          searchNominatimIndia(query).catch(() => []),
          searchPhotonIndia(query, userCoords).catch(() => []),
        ]);

        const seen = new Set();
        const combined = [...nomResults, ...phResults].filter((item) => {
          const key = item.label.toLowerCase().slice(0, 48);
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        }).slice(0, 6);

        setSuggestions(combined);
        setNoResults(combined.length === 0);
        setOpen(true);

        // Automatically update delivery fee coordinates even if the customer types manually
        if (combined.length > 0 && query.length >= 5) {
          const best = combined[0];
          setSelectedCoords({ lat: best.lat, lon: best.lon });
          if (onCoordsChange) onCoordsChange({ lat: best.lat, lng: best.lon });
        }
      } catch {
        setSuggestions([]);
        setNoResults(true);
        setOpen(false);
      } finally {
        setLoading(false);
      }
    }, 320);

    return () => clearTimeout(timerRef.current);
  }, [value, googleReady, userCoords, onCoordsChange]);

  function handleSelect(item) {
    lastSelectedRef.current = item.label;
    onChange(item.label);
    if (Number.isFinite(item.lat) && Number.isFinite(item.lon)) {
      setSelectedCoords({ lat: item.lat, lon: item.lon });
      if (onCoordsChange) onCoordsChange({ lat: item.lat, lng: item.lon });
    } else if (googleReady && window.google?.maps?.Geocoder) {
      new window.google.maps.Geocoder().geocode(
        { address: item.label, componentRestrictions: { country: 'IN' } },
        (results, status) => {
          if (status === 'OK' && results?.[0]?.geometry?.location) {
            const lat = results[0].geometry.location.lat();
            const lng = results[0].geometry.location.lng();
            setSelectedCoords({ lat, lon: lng });
            if (onCoordsChange) onCoordsChange({ lat, lng });
          } else {
            setSelectedCoords(null);
            if (onCoordsChange) onCoordsChange(null);
          }
        }
      );
    } else {
      setSelectedCoords(null);
      if (onCoordsChange) onCoordsChange(null);
    }
    setSuggestions([]);
    setNoResults(false);
    setOpen(false);
  }

  function handleUseMyLocation() {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          if (!isInIndia(latitude, longitude, 'IN')) {
            setNoResults(true);
            return;
          }
          setUserCoords({ lat: latitude, lon: longitude });
          setSelectedCoords({ lat: latitude, lon: longitude });
          if (onCoordsChange) onCoordsChange({ lat: latitude, lng: longitude });
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${latitude}&lon=${longitude}`
          );
          const data = await res.json().catch(() => ({}));
          const addr = data.display_name || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
          lastSelectedRef.current = addr;
          onChange(addr);
          setOpen(false);
        } catch {
          // ignore
        } finally {
          setLocating(false);
        }
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  const mapQuery = selectedCoords
    ? `${selectedCoords.lat},${selectedCoords.lon}`
    : (value || '').trim();
  const mapsLink = mapQuery
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`
    : '';
  const showMapPreview = Boolean(selectedCoords);

  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <div ref={wrapRef} style={{ position: 'relative' }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            className="input"
            required={required}
            value={value}
            onChange={(e) => {
              if (e.target.value !== lastSelectedRef.current) {
                lastSelectedRef.current = '';
                setSelectedCoords(null);
                if (onCoordsChange) onCoordsChange(null);
              }
              onChange(e.target.value);
            }}
            onFocus={() => {
              if (suggestions.length > 0) setOpen(true);
            }}
            placeholder="Street, area, landmark, city or pincode (India)..."
            autoComplete="off"
          />
          <button
            type="button"
            className="btn btn-outline btn-sm"
            title="Use my current GPS location"
            onClick={handleUseMyLocation}
            disabled={locating}
            style={{ flexShrink: 0 }}
          >
            {locating ? <Loader2 size={15} /> : <Navigation size={15} />}
          </button>
        </div>

        {open && (loading || suggestions.length > 0 || noResults) && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 'calc(100% + 4px)',
              zIndex: 80,
              background: '#ffffff',
              border: '1px solid var(--border)',
              borderRadius: 12,
              boxShadow: '0 14px 30px rgba(2,48,71,0.18)',
              maxHeight: 240,
              overflowY: 'auto',
            }}
          >
            {loading && (
              <div className="muted" style={{ padding: '10px 12px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Loader2 size={13} /> Searching streets &amp; places in India...
              </div>
            )}
            {!loading && suggestions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item)}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  border: 'none',
                  borderBottom: '1px solid rgba(2,48,71,0.06)',
                  background: 'transparent',
                  padding: '10px 12px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  fontSize: '0.84rem',
                  color: 'var(--ink)',
                }}
              >
                <MapPin size={15} color="#00796B" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div style={{ fontWeight: 700, color: '#023047' }}>{item.title}</div>
                  <div className="muted" style={{ fontSize: '0.76rem' }}>{item.label}</div>
                </div>
              </button>
            ))}
            {!loading && noResults && (
              <div className="muted" style={{ padding: '10px 12px', fontSize: '0.82rem' }}>
                No matching Indian location found. Try street/area name or pincode, or tap GPS.
              </div>
            )}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span className="muted" style={{ fontSize: '0.76rem' }}>
          India only • Auto-calculates delivery from Korlagunta, Tirupati
        </span>
        {mapsLink && (
          <a
            href={mapsLink}
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--brand)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
          >
            Verify on Google Maps <ExternalLink size={12} />
          </a>
        )}
      </div>

      {showMapPreview && mapQuery && (
        <div style={{ borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border)', marginTop: 2 }}>
          <iframe
            title="Delivery location map preview"
            src={`https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&t=&z=16&ie=UTF8&iwloc=&output=embed`}
            style={{ width: '100%', height: 150, border: 0, display: 'block' }}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      )}
    </div>
  );
}
