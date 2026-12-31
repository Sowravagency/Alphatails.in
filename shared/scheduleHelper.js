// Single source of truth for Global + Per-Service Schedule Resolution
// Stored cleanly inside schedule.blockedSlots.__perService (zero SQL migration needed!)

export const PER_SERVICE_KEY = '__perService';
export const DOCTOR_SERVICE_ID = 'doctor-consultation';

export function getPerServiceMap(schedule) {
  const raw = schedule?.blockedSlots?.[PER_SERVICE_KEY];
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
}

export function getEffectiveSchedule(schedule, serviceId = '') {
  const globalSlots = Array.isArray(schedule?.timeSlots) ? schedule.timeSlots : [];
  const globalBlockedDates = Array.isArray(schedule?.blockedDates) ? schedule.blockedDates : [];
  const globalBlockedSlots = (date) => {
    const arr = schedule?.blockedSlots?.[date];
    return Array.isArray(arr) ? arr : [];
  };

  const id = String(serviceId || '').trim();
  if (!id || id === 'global') {
    return {
      isCustom: false,
      timeSlots: globalSlots,
      blockedDates: globalBlockedDates,
      blockedSlotsForDate: globalBlockedSlots,
    };
  }

  const entry = getPerServiceMap(schedule)[id];
  if (!entry || typeof entry !== 'object') {
    return {
      isCustom: false,
      timeSlots: globalSlots,
      blockedDates: globalBlockedDates,
      blockedSlotsForDate: globalBlockedSlots,
    };
  }

  const hasCustomSlots = Array.isArray(entry.timeSlots) && entry.timeSlots.length > 0;
  return {
    isCustom: true,
    timeSlots: hasCustomSlots ? entry.timeSlots : globalSlots,
    blockedDates: [
      ...new Set([
        ...globalBlockedDates,
        ...(Array.isArray(entry.blockedDates) ? entry.blockedDates : []),
      ]),
    ],
    blockedSlotsForDate: (date) => [
      ...new Set([
        ...globalBlockedSlots(date),
        ...(Array.isArray(entry.blockedSlots?.[date]) ? entry.blockedSlots[date] : []),
      ]),
    ],
  };
}

// For multi-service bookings: intersect slots if any selected service has custom slots,
// and union blocked dates/slots so every selected service is strictly available.
export function getCombinedEffectiveSchedule(schedule, serviceIds = []) {
  const ids = (Array.isArray(serviceIds) ? serviceIds : [serviceIds]).filter(Boolean);
  if (ids.length === 0) return getEffectiveSchedule(schedule, '');
  if (ids.length === 1) return getEffectiveSchedule(schedule, ids[0]);

  const resolved = ids.map((id) => getEffectiveSchedule(schedule, id));
  const customSlotsLists = resolved
    .filter((r) => r.isCustom && r.timeSlots.length > 0)
    .map((r) => r.timeSlots);

  // If any service defines custom slots, show slots available in all customized services
  let timeSlots = getEffectiveSchedule(schedule, '').timeSlots;
  if (customSlotsLists.length > 0) {
    timeSlots = customSlotsLists[0].filter((slot) =>
      customSlotsLists.every((list) => list.includes(slot))
    );
  }

  const blockedDates = [...new Set(resolved.flatMap((r) => r.blockedDates))];
  const blockedSlotsForDate = (date) => [
    ...new Set(resolved.flatMap((r) => r.blockedSlotsForDate(date))),
  ];

  return {
    isCustom: resolved.some((r) => r.isCustom),
    timeSlots,
    blockedDates,
    blockedSlotsForDate,
  };
}
