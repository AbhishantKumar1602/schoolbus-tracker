import { useState } from 'react';

export type PortalLang = 'en' | 'hi';

const LANG_STORAGE_KEY = 'schoolbus_lang_v1';

const DICTIONARY = {
  en: {
    onDuty: 'On Duty',
    offDuty: 'Off Duty',
    startDuty: 'START DUTY',
    endDuty: 'END DUTY',
    sos: 'SOS',
    morningShift: 'Morning (Pickup → School)',
    afternoonShift: 'Afternoon (School → Home)',
    boardStudent: 'Board Student',
    absent: 'Absent',
    droppedHome: 'Dropped Safely at Home',
    shuttleStops: 'Shuttle Stops',
    completed: 'Completed',
    nextPickup: 'NEXT PICKUP',
    nextDrop: 'NEXT HOME DROP',
    finalSchool: 'FINAL STOP • SCHOOL',
    tapStartDuty: 'Tap START DUTY above to mark attendance',
    call: 'Call',
    exit: 'Exit',
    signOut: 'Sign Out',
    liveTrack: 'Live Track',
    updateReq: 'Update Req',
    busAndLog: 'Bus & Log',
    callDriver: 'Call Driver',
    markAbsentToday: 'Mark Absent Today',
    undoAbsent: 'Undo Absent',
    standby: 'Standby',
    enRoute: 'En Route',
    onBus: 'On Bus',
    safe: 'Safe',
    approachingPickup: (name: string, dist: string) => `Pickup approaching: ${name}, ${dist}`,
    approachingDrop: (name: string, dist: string) => `Home drop approaching: ${name}, ${dist}`,
  },
  hi: {
    onDuty: 'ड्यूटी पर',
    offDuty: 'ऑफ ड्यूटी',
    startDuty: 'ड्यूटी शुरू करें',
    endDuty: 'ड्यूटी समाप्त करें',
    sos: 'आपातकाल (SOS)',
    morningShift: 'सुबह (पिकअप → स्कूल)',
    afternoonShift: 'दोपहर (स्कूल → घर)',
    boardStudent: 'बस में चढ़ाया',
    absent: 'अनुपस्थित',
    droppedHome: 'घर सुरक्षित छोड़ा',
    shuttleStops: 'स्टॉप सूची',
    completed: 'पूर्ण',
    nextPickup: 'अगला पिकअप',
    nextDrop: 'अगला होम ड्रॉप',
    finalSchool: 'अंतिम स्टॉप • स्कूल',
    tapStartDuty: 'हाज़िरी लगाने के लिए ऊपर "ड्यूटी शुरू करें" दबाएं',
    call: 'कॉल',
    exit: 'बाहर',
    signOut: 'लॉग आउट',
    liveTrack: 'लाइव ट्रैक',
    updateReq: 'अपडेट अनुरोध',
    busAndLog: 'बस और लॉग',
    callDriver: 'ड्राइवर को कॉल करें',
    markAbsentToday: 'आज अनुपस्थित मार्क करें',
    undoAbsent: 'अनुपस्थिति रद्द करें',
    standby: 'स्टैंडबाय',
    enRoute: 'रास्ते में',
    onBus: 'बस में',
    safe: 'सुरक्षित',
    approachingPickup: (name: string, dist: string) => `अगला पिकअप आ रहा है: ${name}, ${dist}`,
    approachingDrop: (name: string, dist: string) => `अगला होम ड्रॉप आ रहा है: ${name}, ${dist}`,
  },
} as const;

export function getSavedLang(): PortalLang {
  try {
    return localStorage.getItem(LANG_STORAGE_KEY) === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

export function usePortalLang() {
  const [lang, setLangState] = useState<PortalLang>(() => getSavedLang());

  const toggleLang = () => {
    setLangState((prev) => {
      const next: PortalLang = prev === 'en' ? 'hi' : 'en';
      try {
        localStorage.setItem(LANG_STORAGE_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  };

  return {
    lang,
    toggleLang,
    t: DICTIONARY[lang],
  };
}
