export type TripStatus = 'not_started' | 'running' | 'ended';
export type TripType = 'morning' | 'afternoon';
export type AttendanceStatus = 'waiting' | 'absent' | 'boarded' | 'dropped';
export type UserRole = 'super_admin' | 'admin' | 'driver' | 'student';

export interface Organization {
  id: string;
  slug: string; // e.g. "sdav" -> /sdav
  name: string;
  address?: string;
  adminName?: string;
  adminEmail: string;
  adminUid?: string;
  status: 'active' | 'suspended';
  createdAt: number;
}

export interface PortalSession {
  role: UserRole;
  orgSlug: string | null; // null for super_admin on /
  id: string;
  name: string;
  loginId: string;
  busId?: string;
  busIds?: string[];
  driverId?: string;
  studentId?: string;
  studentIds?: string[];
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'super_admin' | 'staff';
  createdAt: number;
}

export interface SchoolConfig {
  name: string;
  address: string;
  phone?: string;
  lat: number;
  lng: number;
  morningWindowStart: string; // e.g. "05:00"
  morningWindowEnd: string;   // e.g. "08:00"
  afternoonWindowStart: string; // e.g. "13:30"
  afternoonWindowEnd: string;   // e.g. "16:30"
  holidays?: string[]; // YYYY-MM-DD no-school dates
}

export interface TransportLevel {
  id: string;
  name: string;
  description: string;
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  licenseNumber: string;
  licenseExpiry: string;
  address: string;
  emergencyContact: string;
  loginMethod: 'phone_otp' | 'username_password';
  username?: string;
  active: boolean;
  assignedBusId?: string;
  policeVerificationStatus?: 'verified' | 'pending' | 'expired';
  policeVerificationRef?: string;
  policeVerificationDate?: string;
  medicalExpiry?: string;
  badgeNumber?: string;
  trackingConsentAt?: number;
}

export interface Bus {
  id: string;
  busNumber: string;
  plate: string;
  capacity: number;
  model: string;
  transportLevelId: string;
  driverId?: string;
  routeId?: string;
  attendantName?: string;
  attendantPhone?: string;
  fitnessExpiry?: string;
  insuranceExpiry?: string;
  pucExpiry?: string;
  permitExpiry?: string;
  status: TripStatus;
  liveLocation?: {
    lat: number;
    lng: number;
    updatedAt: number;
    speedKmh?: number;
    accuracyMeters?: number;
    gpsActive?: boolean;
  };
}

export interface RouteStop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  expectedTime: string;
  order: number;
}

export interface Route {
  id: string;
  name: string;
  dropAtSchool: boolean;
  stops: RouteStop[];
}

export interface ParentalConsentRecord {
  status: 'pending' | 'granted' | 'withdrawn';
  noticeVersion: string;
  guardianName: string;
  guardianPhone: string;
  verificationMethod: 'school_verified_guardian' | 'parent_portal_declaration' | 'digilocker_token';
  verificationRef?: string;
  purposeCommuteSafety: boolean;
  grantedAt?: number;
  withdrawnAt?: number;
  recordedBy: 'parent' | 'school_admin';
}

export interface Student {
  id: string;
  admissionNo: string;
  name: string;
  className: string;
  section: string;
  homeAddress: string;
  pickupStopId?: string;
  pickupLat?: number;
  pickupLng?: number;
  pickupLocked: boolean;
  busId?: string;
  routeId?: string;
  transportLevelId?: string;
  parentName: string;
  parentPhone: string;
  emergencyPhone?: string;
  loginId?: string;
  photoUrl?: string;
  authorizedGuardians?: { name: string; phone: string; relation: string }[];
  parentalConsent?: ParentalConsentRecord;
}

export interface PickupChangeRequest {
  id: string;
  studentId: string;
  studentName: string;
  requestedBy: string;
  reason: string;
  newStudentName?: string;
  newParentName?: string;
  newParentPhone?: string;
  newEmergencyPhone?: string;
  newAddress?: string;
  newLat?: number;
  newLng?: number;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: number;
}

export interface StudentTripAttendance {
  studentId: string;
  status: AttendanceStatus;
  inTime?: number;
  inLat?: number;
  inLng?: number;
  outTime?: number;
  outLat?: number;
  outLng?: number;
}

export interface Trip {
  id: string;
  busId: string;
  driverId: string;
  routeId: string;
  type: TripType;
  status: TripStatus;
  startedAt?: number;
  endedAt?: number;
  safetyConfirmed: boolean;
  attendance: Record<string, StudentTripAttendance>;
}

export interface TripAttendanceRecord extends StudentTripAttendance {
  id: string; // `${tripId}_${studentId}`
  tripId: string;
  busId: string;
  type: TripType;
  tripStatus: TripStatus;
  startedAt?: number;
  endedAt?: number;
}

export interface AlertItem {
  id: string;
  busId: string;
  type: 'late_start' | 'long_stop' | 'off_route' | 'overspeed' | 'sos' | 'breakdown' | 'delay';
  message: string;
  createdAt: number;
  resolved: boolean;
  acknowledgedAt?: number;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  busId?: string;
  createdAt: number;
  createdBy: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  actorRole?: string;
  detail?: string;
  createdAtMs?: number;
}
