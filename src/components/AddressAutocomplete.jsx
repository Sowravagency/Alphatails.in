import { useState, useEffect, useRef } from 'react';
import { MapPin, Navigation, ExternalLink, Loader2 } from 'lucide-react';

const GMAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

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

export default function AddressAutocomplete({ value, onChange, required = true }) {
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);
  const serviceRef = useRef(null);
  const timerRef = useRef(null);
  const skipSearchRef = useRef(false);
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
    if (skipSearchRef.current) {
      skipSearchRef.current = false;
      return;
    }
    const query = (value || '').trim();
    if (query.length < 3) {
      setSuggestions([]);
      setOpen(false);
      return;
    }
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        if (googleReady && serviceRef.current) {
          serviceRef.current.getPlacePredictions(
            { input: query, componentRestrictions: { country: 'in' } },
            (preds, status) => {
              setLoading(false);
              if (status === 'OK' && Array.isArray(preds)) {
                setSuggestions(
                  preds.map((p) => ({
                    id: p.place_id,
                    label: p.description,
                  }))
                );
                setOpen(true);
              } else {
                setSuggestions([]);
                setOpen(false);
              }
            }
          );
        } else {
          const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=in&limit=5&q=${encodeURIComponent(query)}`;
          const res = await fetch(url, {
            headers: { Accept: 'application/json' },
          });
          const data = await res.json().catch(() => []);
          if (Array.isArray(data) && data.length > 0) {
            setSuggestions(
              data.map((item) => ({
                id: String(item.place_id),
                label: item.display_name,
                lat: item.lat,
                lon: item.lon,
              }))
            );
            setOpen(true);
          } else {
            setSuggestions([]);
            setOpen(false);
          }
          setLoading(false);
        }
      } catch {
        setLoading(false);
        setSuggestions([]);
        setOpen(false);
      }
    }, 320);

    return () => clearTimeout(timerRef.current);
  }, [value, googleReady]);

  function handleSelect(label) {
    skipSearchRef.current = true;
    onChange(label);
    setSuggestions([]);
    setOpen(false);
  }

  function handleUseMyLocation() {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
          );
          const data = await res.json().catch(() => ({}));
          if (data.display_name) {
            handleSelect(data.display_name);
          } else {
            handleSelect(`${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);
          }
        } catch {
          // ignore
        } finally {
          setLocating(false);
        }
      },
      () => setLocating(false),
      { timeout: 8000 }
    );
  }

  const mapsLink = value?.trim()
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(value.trim())}`
    : '';

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
        <input
          className="input"
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => {
            if (suggestions.length > 0) setOpen(true);
          }}
          placeholder="Type area, landmark, street or pincode..."
          autoComplete="off"
        />
        <button
          type="button"
          className="btn btn-outline btn-sm"
          title="Use my current location"
          onClick={handleUseMyLocation}
          disabled={locating}
          style={{ flexShrink: 0 }}
        >
          {locating ? <Loader2 size={15} /> : <Navigation size={15} />}
        </button>
      </div>

      {loading && (
        <div className="muted" style={{ fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 5, marginBottom: 4 }}>
          <Loader2 size={12} /> Searching locations...
        </div>
      )}

      {open && suggestions.length > 0 && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: '44px',
            zIndex: 60,
            background: '#ffffff',
            border: '1px solid var(--border)',
            borderRadius: 12,
            boxShadow: '0 12px 28px rgba(2,48,71,0.16)',
            maxHeight: 220,
            overflowY: 'auto',
          }}
        >
          {suggestions.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.label)}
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
              <MapPin size={14} color="#00796B" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span className="muted" style={{ fontSize: '0.76rem' }}>
          {googleReady ? 'Powered by Google Maps' : 'Type 3+ letters to pick a location'}
        </span>
        {mapsLink && (
          <a
            href={mapsLink}
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--brand)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
          >
            Open in Google Maps <ExternalLink size={12} />
          </a>
        )}
      </div>
    </div>
  );
}
