import "./appointment.css";
import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calendar, Clock, CheckCircle2, AlertTriangle, Inbox, X } from 'lucide-react';
import { createBooking, validateCoupon, formatINR } from '../../api.js';
import { getCombinedEffectiveSchedule } from '../../../shared/scheduleHelper.js';

function todayISO() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const HOME_VISIT_FEE_PER_SERVICE = 499;

export default function AppointmentPage({ data, user, authToken, onBookingSuccess, onRequireAuth }) {
  const [searchParams] = useSearchParams();
  const categories = data?.categories || [];
  const services = data?.services || [];
  const schedule = data?.schedule || { timeSlots: [], blockedDates: [], blockedSlots: {}, bookedSlotsByDate: {} };

  const initialCat = searchParams.get('category') || categories[0]?.id || 'bathing';
  const [activeCatId, setActiveCatId] = useState(initialCat);
  const [activeSubCatId, setActiveSubCatId] = useState('all');
  const [selectedServices, setSelectedServices] = useState([]); // [{ serviceId, size }]
  const [homeVisit, setHomeVisit] = useState(false);
  const [homeAddress, setHomeAddress] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);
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

  // Drop any selected service that no longer exists in live data
  useEffect(() => {
    setSelectedServices((prev) => prev.filter((item) => services.some((s) => s.id === item.serviceId)));
  }, [services]);

  function toggleService(srv) {
    setSelectedServices((prev) => {
      if (prev.some((item) => item.serviceId === srv.id)) {
        return prev.filter((item) => item.serviceId !== srv.id);
      }
      const defaultSize = Object.keys(srv.prices || {})[0] || '';
      return [...prev, { serviceId: srv.id, size: defaultSize }];
    });
    setError('');
  }

  function updateServiceSize(serviceId, sizeLabel) {
    setSelectedServices((prev) =>
      prev.map((item) => (item.serviceId === serviceId ? { ...item, size: sizeLabel } : item))
    );
  }

  function removeService(serviceId) {
    setSelectedServices((prev) => prev.filter((item) => item.serviceId !== serviceId));
  }

  // Resolved selected services (can span multiple categories!)
  const resolvedSelected = useMemo(() => {
    return selectedServices
      .map((item) => {
        const srv = services.find((s) => s.id === item.serviceId);
        if (!srv) return null;
        const sizeKeys = Object.keys(srv.prices || {});
        const size = sizeKeys.includes(item.size) ? item.size : (sizeKeys[0] || '');
        const price = srv.prices?.[size] ?? 0;
        const cat = categories.find((c) => c.id === srv.categoryId);
        return { serviceId: srv.id, service: srv, categoryName: cat?.name || srv.categoryId, size, price };
      })
      .filter(Boolean);
  }, [selectedServices, services, categories]);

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

  const effectiveSchedule = useMemo(
    () => getCombinedEffectiveSchedule(schedule, resolvedSelected.map((x) => x.serviceId)),
    [schedule, resolvedSelected]
  );
  const isDateBlocked = effectiveSchedule.blockedDates.includes(date);
  const blockedForDate = effectiveSchedule.blockedSlotsForDate(date);
  const bookedForDate = schedule.bookedSlotsByDate?.[date] || [];

  const servicesSubtotal = resolvedSelected.reduce((sum, item) => sum + item.price, 0);
  const homeVisitCharge = homeVisit ? resolvedSelected.length * HOME_VISIT_FEE_PER_SERVICE : 0;
  const grossTotal = servicesSubtotal + homeVisitCharge;
  const discountAmount = appliedCoupon ? Math.min(grossTotal, appliedCoupon.discountAmount || 0) : 0;
  const totalPrice = Math.max(0, grossTotal - discountAmount);

  async function handleApplyCoupon() {
    setCouponError('');
    if (resolvedSelected.length === 0) {
      setCouponError('Please select at least one service first.');
      return;
    }
    if (!couponInput.trim()) {
      setCouponError('Enter a coupon code.');
      return;
    }
    setApplyingCoupon(true);
    try {
      const res = await validateCoupon(couponInput.trim(), grossTotal, 'services');
      setAppliedCoupon(res);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err.message);
    } finally {
      setApplyingCoupon(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (resolvedSelected.length === 0) {
      setError('Please select at least one service to book.');
      return;
    }
    if (!date || !timeSlot) {
      setError('Please select a date and available time slot.');
      return;
    }
    if (homeVisit && !homeAddress.trim()) {
      setError('Please enter your home address for the Home Visit service.');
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
          services: resolvedSelected.map((x) => ({ serviceId: x.serviceId, size: x.size })),
          serviceId: resolvedSelected[0].serviceId,
          size: resolvedSelected[0].size,
          homeVisit,
          homeAddress: homeVisit ? homeAddress.trim() : '',
          couponCode: appliedCoupon?.coupon?.code || '',
          date,
          timeSlot,
        },
        authToken
      );
      setConfirmedBooking(booking);
      setSelectedServices([]);
      setHomeVisit(false);
      setHomeAddress('');
      setAppliedCoupon(null);
      setCouponInput('');
      setCouponError('');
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
              {/* Step 1: Clean Responsive Service Grid (multi-select) */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                  <div>
                    <h3>Step 1: Choose One or More Services</h3>
                    <p className="muted" style={{ fontSize: '0.86rem', marginTop: 2 }}>
                      Click multiple services — even across different categories — to book them together for one pet.
                    </p>
                  </div>
                  <span className="muted" style={{ fontSize: '0.88rem' }}>
                    {catServices.length} service{catServices.length === 1 ? '' : 's'} available
                  </span>
                </div>

                {resolvedSelected.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: 8,
                      padding: '10px 14px',
                      marginBottom: 14,
                      background: 'var(--brand-light)',
                      border: '1px solid rgba(0, 121, 107, 0.25)',
                      borderRadius: 12,
                    }}
                  >
                    <strong style={{ fontSize: '0.86rem', color: 'var(--brand)', marginRight: 4 }}>
                      {resolvedSelected.length} Selected ({formatINR(totalPrice)}):
                    </strong>
                    {resolvedSelected.map((item) => (
                      <span
                        key={item.serviceId}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          background: '#ffffff',
                          border: '1px solid var(--border)',
                          borderRadius: 999,
                          padding: '3px 10px',
                          fontSize: '0.82rem',
                          fontWeight: 600,
                        }}
                      >
                        {item.service.name}
                        <button
                          type="button"
                          onClick={() => removeService(item.serviceId)}
                          aria-label={`Remove ${item.service.name}`}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'inline-flex', color: 'var(--ink-muted)' }}
                        >
                          <X size={13} />
                        </button>
                      </span>
                    ))}
                    <button
                      type="button"
                      onClick={() => setSelectedServices([])}
                      style={{
                        marginLeft: 'auto',
                        background: 'none',
                        border: 'none',
                        color: 'var(--brand)',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Clear all
                    </button>
                  </div>
                )}

                <div className="service-grid">
                  {catServices.map((srv) => {
                    const isSelected = selectedServices.some((item) => item.serviceId === srv.id);
                    const priceValues = Object.values(srv.prices);
                    const minPrice = Math.min(...priceValues);
                    const maxPrice = Math.max(...priceValues);
                    return (
                      <div
                        key={srv.id}
                        role="button"
                        tabIndex={0}
                        aria-pressed={isSelected}
                        className={`service-card ${isSelected ? 'selected' : ''}`}
                        onClick={() => toggleService(srv)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            toggleService(srv);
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
                            {isSelected ? 'Added ✓' : '+ Add'}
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
                  {/* Left Column: Selected Services & Sizes, Date, Time Slots, Summary */}
                  <div>
                    <div className="form-group">
                      <label>Selected Services & Breed Size *</label>
                      {resolvedSelected.length === 0 ? (
                        <div style={{ padding: 14, borderRadius: 12, border: '1px dashed var(--border)', color: 'var(--ink-muted)', fontSize: '0.88rem' }}>
                          No services added yet. Click one or more service cards above to add them to this booking.
                        </div>
                      ) : (
                        <div style={{ display: 'grid', gap: 10 }}>
                          {resolvedSelected.map((item) => (
                            <div
                              key={item.serviceId}
                              style={{
                                padding: 12,
                                borderRadius: 12,
                                border: '1px solid var(--border)',
                                background: '#fafdfd',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                                <div>
                                  <strong style={{ fontSize: '0.92rem' }}>{item.service.name}</strong>
                                  <span className="muted" style={{ display: 'block', fontSize: '0.78rem' }}>{item.categoryName}</span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                  <strong style={{ color: 'var(--brand)', fontSize: '0.9rem' }}>{formatINR(item.price)}</strong>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline"
                                    style={{ padding: '2px 6px' }}
                                    aria-label={`Remove ${item.service.name}`}
                                    onClick={() => removeService(item.serviceId)}
                                  >
                                    <X size={13} />
                                  </button>
                                </div>
                              </div>
                              <div className="size-pills">
                                {Object.entries(item.service.prices).map(([sizeLabel, price]) => (
                                  <button
                                    key={sizeLabel}
                                    type="button"
                                    className={`pill-btn ${item.size === sizeLabel ? 'active' : ''}`}
                                    onClick={() => updateServiceSize(item.serviceId, sizeLabel)}
                                  >
                                    {sizeLabel}: {formatINR(price)}
                                  </button>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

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
                          {(effectiveSchedule.timeSlots || []).map((slot) => {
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

                    <div className="form-group">
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 12,
                          padding: 12,
                          borderRadius: 12,
                          border: homeVisit ? '2px solid var(--brand)' : '1px solid var(--border)',
                          background: homeVisit ? '#e9fafb' : '#ffffff',
                          cursor: 'pointer',
                          marginBottom: homeVisit ? 10 : 0,
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <input
                            type="checkbox"
                            checked={homeVisit}
                            onChange={(e) => setHomeVisit(e.target.checked)}
                          />
                          <span>
                            <strong style={{ display: 'block', fontSize: '0.92rem' }}>Need Home Visit?</strong>
                            <span className="muted" style={{ fontSize: '0.78rem' }}>
                              Our team comes to your doorstep (+{formatINR(HOME_VISIT_FEE_PER_SERVICE)} per service)
                            </span>
                          </span>
                        </span>
                        <strong style={{ color: 'var(--brand)', whiteSpace: 'nowrap', fontSize: '0.9rem' }}>
                          +{formatINR(HOME_VISIT_FEE_PER_SERVICE)}/svc
                        </strong>
                      </label>
                      {homeVisit && (
                        <input
                          className="input"
                          required
                          value={homeAddress}
                          onChange={(e) => setHomeAddress(e.target.value)}
                          placeholder="Enter full home address & landmark *"
                        />
                      )}
                    </div>

                    {resolvedSelected.length > 0 && (
                      <div className="form-group">
                        <label>Have a Coupon Code?</label>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <input
                            className="input"
                            placeholder="Enter code (e.g. WELCOME10)"
                            value={couponInput}
                            onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                            disabled={Boolean(appliedCoupon)}
                          />
                          {appliedCoupon ? (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => {
                                setAppliedCoupon(null);
                                setCouponInput('');
                                setCouponError('');
                              }}
                            >
                              Remove
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={handleApplyCoupon}
                              disabled={applyingCoupon}
                            >
                              {applyingCoupon ? '...' : 'Apply'}
                            </button>
                          )}
                        </div>
                        {couponError && (
                          <div style={{ color: 'var(--danger)', fontSize: '0.8rem', marginTop: 6 }}>{couponError}</div>
                        )}
                        {appliedCoupon && (
                          <div style={{ color: 'var(--brand)', fontSize: '0.82rem', fontWeight: 700, marginTop: 6 }}>
                            Coupon "{appliedCoupon.coupon.code}" applied — you save {formatINR(discountAmount)}!
                          </div>
                        )}
                      </div>
                    )}

                    {resolvedSelected.length > 0 && (
                      <div
                        style={{
                          background: 'var(--brand-light)',
                          padding: 14,
                          borderRadius: 12,
                          display: 'grid',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem' }}>
                          <span>Services ({resolvedSelected.length})</span>
                          <span>{formatINR(servicesSubtotal)}</span>
                        </div>
                        {homeVisit && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', color: 'var(--brand)', fontWeight: 600 }}>
                            <span>Home Visit ({resolvedSelected.length} × {formatINR(HOME_VISIT_FEE_PER_SERVICE)})</span>
                            <span>+ {formatINR(homeVisitCharge)}</span>
                          </div>
                        )}
                        {discountAmount > 0 && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', color: 'var(--brand)', fontWeight: 700 }}>
                            <span>Coupon Discount ({appliedCoupon?.coupon?.code})</span>
                            <span>- {formatINR(discountAmount)}</span>
                          </div>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px dashed rgba(2,48,71,0.18)', paddingTop: 6 }}>
                          <div>
                            <strong style={{ display: 'block', fontSize: '0.94rem' }}>Total Estimate</strong>
                            <span className="muted" style={{ fontSize: '0.78rem' }}>
                              {resolvedSelected.map((x) => x.service.name).join(' + ')}
                              {timeSlot ? ` • ${date} at ${timeSlot}` : ''}
                            </span>
                          </div>
                          <span className="price-tag">{formatINR(totalPrice)}</span>
                        </div>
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
                            placeholder="+91 73960 54974"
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
                        disabled={submitting || isDateBlocked || resolvedSelected.length === 0}
                      >
                        {submitting
                          ? 'Confirming...'
                          : resolvedSelected.length === 0
                            ? 'Select at least 1 service'
                            : `Confirm Booking (${resolvedSelected.length} ${resolvedSelected.length === 1 ? 'service' : 'services'} • ${formatINR(totalPrice)})`}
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
