import "./consultation.css";
import { useState, useEffect } from 'react';
import { Calendar, Clock, Stethoscope, Award, ShieldCheck, CheckCircle2, AlertTriangle } from 'lucide-react';
import { createBooking, formatINR } from '../../api.js';
import { getEffectiveSchedule, DOCTOR_SERVICE_ID } from '../../../shared/scheduleHelper.js';

const DOCTOR = {
  name: 'Dr. K. Anudeep ',
  qualification: 'B.V.Sc & A.H, wvs General Physician & Surgeon',
  experience: '8+ Years Experience',
  specialization: 'Dogs & Cats • Skin & Coat Care • Preventive Checkups • Nutrition Advice',
  fee: 499,
  image: '/images/vet-pets.jpg',
};

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function ConsultationPage({ data, user, authToken, onBookingSuccess, onRequireAuth }) {
  const schedule = data?.schedule || { timeSlots: [], blockedDates: [], blockedSlots: {}, bookedSlotsByDate: {} };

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
  const [confirmed, setConfirmed] = useState(null);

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

  const doctorSchedule = getEffectiveSchedule(schedule, DOCTOR_SERVICE_ID);
  const isDateBlocked = doctorSchedule.blockedDates.includes(date);
  const blockedForDate = doctorSchedule.blockedSlotsForDate(date);
  const bookedForDate = schedule.bookedSlotsByDate?.[date] || [];

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!date || !timeSlot) {
      setError('Please pick a date and an available consultation time slot.');
      return;
    }
    if (!user || !authToken) {
      if (onRequireAuth) {
        onRequireAuth({
          title: 'Log In to Confirm Doctor Appointment',
          subtitle: 'Please log in or sign up to book your consultation with Dr. Arjun Nair.',
        });
      }
      return;
    }
    setSubmitting(true);
    try {
      const booking = await createBooking(
        {
          ...form,
          serviceId: 'doctor-consultation',
          size: 'Standard',
          date,
          timeSlot,
        },
        authToken
      );
      setConfirmed(booking);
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
          <div className="section-header" style={{ marginBottom: 0 }}>
            <span className="eyebrow">Veterinary Consultation</span>
            <h2>Doctor Appointment</h2>
            <p>Book a one-on-one in-studio consultation with our veterinarian for your pet's health, skin, and coat care.</p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {confirmed && (
            <div className="alert alert-success" style={{ marginBottom: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <CheckCircle2 size={20} />
                <strong>Doctor Appointment Confirmed! (ID: {confirmed.id})</strong>
              </div>
              <p>
                Consultation with <strong>{DOCTOR.name}</strong> for <strong>{confirmed.petName}</strong> on{' '}
                <strong>{confirmed.date}</strong> at <strong>{confirmed.timeSlot}</strong> — Fee:{' '}
                <strong>{formatINR(confirmed.price)}</strong>.
              </p>
            </div>
          )}

          <div className="consultation-grid">
            {/* Single Doctor Profile Card */}
            <div className="card doctor-profile-card">
              <div className="doctor-photo-wrap">
                <img src={data?.settings?.siteImages?.doctorPhoto || DOCTOR.image} alt={DOCTOR.name} />
              </div>
              <div className="doctor-info">
                <span className="badge badge-teal" style={{ marginBottom: 8 }}>Available for Consultation</span>
                <h3>{DOCTOR.name}</h3>
                <p className="muted" style={{ fontWeight: 600, fontSize: '0.92rem', marginBottom: 10 }}>
                  {DOCTOR.qualification}
                </p>
                <div className="doctor-meta-list">
                  <span><Award size={16} /> {DOCTOR.experience}</span>
                  <span><Stethoscope size={16} /> {DOCTOR.specialization}</span>
                  <span><ShieldCheck size={16} /> Calm, gentle examination & personalized care plan</span>
                </div>
                <div className="doctor-fee-row">
                  <span>Consultation Fee</span>
                  <strong className="price-tag">{formatINR(DOCTOR.fee)}</strong>
                </div>
              </div>
            </div>

            {/* Consultation Booking Form */}
            <div className="card">
              <h3 style={{ marginBottom: 16 }}>Book Your Consultation Slot</h3>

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
                    <span>Doctor is unavailable on {date}. Please choose another day.</span>
                  </div>
                ) : (
                  <div className="slot-grid">
                    {(doctorSchedule.timeSlots || []).map((slot) => {
                      const blocked = blockedForDate.includes(slot);
                      const booked = bookedForDate.includes(slot);
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={blocked || booked}
                          className={`pill-btn ${timeSlot === slot ? 'active' : ''}`}
                          onClick={() => setTimeSlot(slot)}
                        >
                          {slot} {booked ? '(Booked)' : blocked ? '(Closed)' : ''}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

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
                      placeholder="e.g. Labrador"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Health Concern / Symptoms</label>
                  <textarea
                    className="textarea"
                    rows={3}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Briefly describe your pet's symptoms or checkup request..."
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  disabled={submitting || isDateBlocked}
                >
                  {submitting ? 'Confirming...' : `Confirm Doctor Appointment (${formatINR(DOCTOR.fee)})`}
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
