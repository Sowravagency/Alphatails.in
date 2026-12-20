import "./appointment.css";
import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calendar, Clock, CheckCircle2, AlertTriangle, Inbox } from 'lucide-react';
import { createBooking, formatINR } from '../../api.js';

function todayISO() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export default function AppointmentPage({ data, user, authToken, onBookingSuccess, onRequireAuth }) {
  const [searchParams] = useSearchParams();
  const categories = data?.categories || [];
  const services = data?.services || [];
  const schedule = data?.schedule || { timeSlots: [], blockedDates: [], blockedSlots: {}, bookedSlotsByDate: {} };

  const initialCat = searchParams.get('category') || categories[0]?.id || 'bathing';
  const [activeCatId, setActiveCatId] = useState(initialCat);
  const [activeSubCatId, setActiveSubCatId] = useState('all');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [date, setDate] = useState(todayISO());
  const [timeSlot, setTimeSlot] = useState('');
  const [form, setForm] = useState({
    customerName: '',
    phone: '',
    email: '',
    petName: '',
    petBreed: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const activeCategory = categories.find((c) => c.id === activeCatId);
  const activeSubCategories = Array.isArray(activeCategory?.subCategories)
    ? activeCategory.subCategories
    : [];
  const catServices = useMemo(() => {
    const inCat = services.filter((s) => s.categoryId === activeCatId);
    if (activeSubCatId === 'all' || activeSubCategories.length === 0) return inCat;
    return inCat.filter((s) => s.subCategoryId === activeSubCatId);
  }, [services, activeCatId, activeSubCatId, activeSubCategories.length]);

  useEffect(() => {
    setActiveSubCatId('all');
  }, [activeCatId]);

  useEffect(() => {
    if (categories.length > 0 && !categories.some((c) => c.id === activeCatId)) {
      setActiveCatId(categories[0].id);
    }
  }, [categories, activeCatId]);

  useEffect(() => {
    if (catServices.length === 0) {
      setSelectedServiceId('');
      setSelectedSize('');
      setTimeSlot('');
      setError('');
      return;
    }
    if (!catServices.some((s) => s.id === selectedServiceId)) {
      const first = catServices[0];
      setSelectedServiceId(first.id);
      setSelectedSize(Object.keys(first.prices)[0] || '');
    }
  }, [catServices, selectedServiceId]);

  // Only resolve selectedService from the ACTIVE category's services
  const selectedService = catServices.find((s) => s.id === selectedServiceId) || null;

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        customerName: prev.customerName || user.name || '',
        phone: prev.phone || user.phone || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [user]);

  useEffect(() => {
    if (selectedService) {
      const keys = Object.keys(selectedService.prices);
      if (!keys.includes(selectedSize)) {
        setSelectedSize(keys[0] || '');
      }
    }
  }, [selectedService, selectedSize]);

  const isDateBlocked = schedule.blockedDates?.includes(date);
  const blockedForDate = schedule.blockedSlots?.[date] || [];
  const bookedForDate = schedule.bookedSlotsByDate?.[date] || [];

  const chosenPrice = selectedService?.prices?.[selectedSize] ?? 0;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!selectedService || !selectedSize || !date || !timeSlot) {
      setError('Please select a service, size, date, and available time slot.');
      return;
    }
    // Pop up Login / Sign Up modal ONLY when clicking Confirm Booking
    if (!user || !authToken) {
      if (onRequireAuth) {
        onRequireAuth({
          title: 'Log In to Confirm Booking',
          subtitle: 'Please log in or sign up to confirm your grooming appointment.',
        });
      }
      return;
    }
    setSubmitting(true);
    try {
      const booking = await createBooking(
        {
          ...form,
          serviceId: selectedService.id,
          size: selectedSize,
          date,
          timeSlot,
        },
        authToken
      );
      setConfirmedBooking(booking);
      setTimeSlot('');
      setForm((prev) => ({ ...prev, petName: '', petBreed: '', notes: '' }));
      onBookingSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <section className="section section-tint">
        <div className="container">
          <div className="section-header" style={{ marginBottom: 20 }}>
            <span className="eyebrow">Book an Appointment</span>
            <h2>Grooming, Bathing & Hygiene Studio</h2>
            <p>
              Select a category, choose your pet's breed size, and pick an open grooming time slot.
            </p>
          </div>

          <div className="tabs" style={{ marginBottom: activeSubCategories.length > 0 ? 12 : 0 }}>
            {categories.map((cat, idx) => (
              <button
                key={cat.id}
                type="button"
                className={`tab-btn ${activeCatId === cat.id ? 'active' : ''}`}
                onClick={() => {
                  setActiveCatId(cat.id);
                  setActiveSubCatId('all');
                  setConfirmedBooking(null);
                  setError('');
                }}
              >
                {idx + 1}. {cat.name}
              </button>
            ))}
          </div>

          {activeSubCategories.length > 0 && (
            <div className="size-pills" style={{ marginTop: 6 }}>
              <button
                type="button"
                className={`pill-btn ${activeSubCatId === 'all' ? 'active' : ''}`}
                onClick={() => setActiveSubCatId('all')}
              >
                All {activeCategory?.name}
              </button>
              {activeSubCategories.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  className={`pill-btn ${activeSubCatId === sub.id ? 'active' : ''}`}
                  onClick={() => setActiveSubCatId(sub.id)}
                >
                  {sub.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section">
        <div className="container">
          {confirmedBooking && (
            <div className="alert alert-success" style={{ marginBottom: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <CheckCircle2 size={20} />
                <strong>Appointment Booked! (ID: {confirmedBooking.id})</strong>
              </div>
              <p>
                <strong>{confirmedBooking.serviceName}</strong> ({confirmedBooking.size}) for{' '}
                <strong>{confirmedBooking.petName}</strong> on{' '}
                <strong>{confirmedBooking.date}</strong> at{' '}
                <strong>{confirmedBooking.timeSlot}</strong> — Total:{' '}
                <strong>{formatINR(confirmedBooking.price)}</strong>.
              </p>
            </div>
          )}

          {catServices.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 48, maxWidth: 580, margin: '0 auto' }}>
              <div className="card-icon" style={{ margin: '0 auto 14px' }}>
                <Inbox size={24} />
              </div>
              <h3>No Services Available in {activeCategory?.name || 'This Category'} Yet</h3>
              <p className="muted" style={{ marginTop: 8 }}>
                Services, pricing, and booking time slots for this category will appear here once added by our studio.
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 26 }}>
              {/* Step 1: Clean Responsive Service Grid */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                  <h3>Step 1: Choose Service</h3>
                  <span className="muted" style={{ fontSize: '0.88rem' }}>
                    {catServices.length} service{catServices.length === 1 ? '' : 's'} available
                  </span>
                </div>

                <div className="service-grid">
                  {catServices.map((srv) => {
                    const isSelected = srv.id === selectedServiceId;
                    const priceValues = Object.values(srv.prices);
                    const minPrice = Math.min(...priceValues);
                    const maxPrice = Math.max(...priceValues);
                    return (
                      <div
                        key={srv.id}
                        role="button"
                        tabIndex={0}
                        className={`service-card ${isSelected ? 'selected' : ''}`}
                        onClick={() => setSelectedServiceId(srv.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedServiceId(srv.id);
                          }
                        }}
                      >
                        <div className="service-card-top">
                          <h4 className="service-card-title">{srv.name}</h4>
                          {isSelected && (
                            <span className="service-card-check" aria-label="Selected">
                              <CheckCircle2 size={14} />
                            </span>
                          )}
                        </div>
                        {srv.description && (
                          <p className="service-card-desc">{srv.description}</p>
                        )}
                        <div className="service-card-footer">
                          <span className="service-price-pill">
                            {minPrice === maxPrice
                              ? formatINR(minPrice)
                              : `${formatINR(minPrice)} – ${formatINR(maxPrice)}`}
                          </span>
                          <span className="service-card-cta">
                            {isSelected ? 'Selected' : 'Select →'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Size, Date, Time Slot & Pet Details */}
              <div className="card">
                <h3 style={{ marginBottom: 18 }}>Step 2: Pick Size, Date, Time Slot & Details</h3>

                <div className="booking-step-grid">
                  {/* Left Column: Size, Date, Time Slots, Summary */}
                  <div>
                    {selectedService && (
                      <div className="form-group">
                        <label>Select Breed Size / Option *</label>
                        <div className="size-pills">
                          {Object.entries(selectedService.prices).map(([sizeLabel, price]) => (
                            <button
                              key={sizeLabel}
                              type="button"
                              className={`pill-btn ${selectedSize === sizeLabel ? 'active' : ''}`}
                              onClick={() => setSelectedSize(sizeLabel)}
                            >
                              {sizeLabel}: {formatINR(price)}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="form-group">
                      <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Calendar size={15} /> Preferred Date *
                      </label>
                      <input
                        type="date"
                        className="input"
                        min={todayISO()}
                        value={date}
                        onChange={(e) => {
                          setDate(e.target.value);
                          setTimeSlot('');
                        }}
                      />
                    </div>

                    <div className="form-group">
                      <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Clock size={15} /> Available Time Slots *
                      </label>
                      {isDateBlocked ? (
                        <div className="alert alert-error" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <AlertTriangle size={18} />
                          <span>Sorry, the studio is unavailable on {date}. Please choose another day.</span>
                        </div>
                      ) : (
                        <div className="slot-grid">
                          {(schedule.timeSlots || []).map((slot) => {
                            const blocked = blockedForDate.includes(slot);
                            const booked = bookedForDate.includes(slot);
                            const disabled = blocked || booked;
                            return (
                              <button
                                key={slot}
                                type="button"
                                disabled={disabled}
                                className={`pill-btn ${timeSlot === slot ? 'active' : ''}`}
                                onClick={() => setTimeSlot(slot)}
                                title={blocked ? 'Blocked by studio' : booked ? 'Already booked' : 'Available'}
                              >
                                {slot} {booked ? '(Booked)' : blocked ? '(Closed)' : ''}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {selectedService && (
                      <div
                        style={{
                          background: 'var(--brand-light)',
                          padding: 14,
                          borderRadius: 12,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 12,
                        }}
                      >
                        <div>
                          <strong style={{ display: 'block', fontSize: '0.94rem' }}>{selectedService.name}</strong>
                          <span className="muted" style={{ fontSize: '0.84rem' }}>
                            {selectedSize} {timeSlot ? `• ${date} at ${timeSlot}` : ''}
                          </span>
                        </div>
                        <span className="price-tag">{formatINR(chosenPrice)}</span>
                      </div>
                    )}
                  </div>

                  {/* Right Column: Pet Parent & Pet Details Form */}
                  <div>
                    {error && <div className="alert alert-error">{error}</div>}

                    <form onSubmit={handleSubmit}>
                      <div className="grid-2" style={{ gap: 12 }}>
                        <div className="form-group">
                          <label>Pet Parent Name *</label>
                          <input
                            className="input"
                            required
                            value={form.customerName}
                            onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                            placeholder="Your name"
                          />
                        </div>
                        <div className="form-group">
                          <label>Phone Number *</label>
                          <input
                            className="input"
                            required
                            value={form.phone}
                            onChange={(e) => setForm({ ...form, phone: e.target.value })}
                            placeholder="+91 86392 15804"
                          />
                        </div>
                      </div>

                      <div className="grid-2" style={{ gap: 12 }}>
                        <div className="form-group">
                          <label>Pet Name *</label>
                          <input
                            className="input"
                            required
                            value={form.petName}
                            onChange={(e) => setForm({ ...form, petName: e.target.value })}
                            placeholder="e.g. Bruno"
                          />
                        </div>
                        <div className="form-group">
                          <label>Pet Breed</label>
                          <input
                            className="input"
                            value={form.petBreed}
                            onChange={(e) => setForm({ ...form, petBreed: e.target.value })}
                            placeholder="e.g. Golden Retriever"
                          />
                        </div>
                      </div>

                      <div className="form-group">
                        <label>Email (optional)</label>
                        <input
                          className="input"
                          type="email"
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
                          placeholder="you@example.com"
                        />
                      </div>

                      <div className="form-group">
                        <label>Special Notes (coat condition, allergies, temperament)</label>
                        <textarea
                          className="textarea"
                          rows={2}
                          value={form.notes}
                          onChange={(e) => setForm({ ...form, notes: e.target.value })}
                          placeholder="Any special care instructions..."
                        />
                      </div>

                      <button
                        type="submit"
                        className="btn btn-primary"
                        style={{ width: '100%' }}
                        disabled={submitting || isDateBlocked}
                      >
                        {submitting ? 'Confirming...' : `Confirm Booking (${formatINR(chosenPrice)})`}
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
