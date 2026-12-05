export type BookingStatus =
  | "WORK_IN_PROGRESS"
  | "CONFIRMED"
  | "COMPLETED"
  | "ON_HOLD"
  | "CANCELLED";

export type CalendarViewMode = "month" | "week" | "agenda";

export interface CalendarBooking {
  id: string;
  clientName: string;
  phoneNumber: string;
  meetingDateStr: string;
  meetingDate?: string | Date;
  meetingCity?: string | null;
  village?: string | null;
  city?: string | null;
  town?: string | null;
  district?: string | null;
  state?: string | null;
  part?: string | null;
  meetingSession?: string | null;
  travelMode?: string | null;
  travelOtherDetails?: string | null;
  stayLocation?: string | null;
  additionalNotes?: string | null;
  status: BookingStatus | string;
  holdPriority?: number | null;
  verificationSheetId?: string | null;
  verificationSheet?: any;
  confirmedAt?: string | Date | null;
  cancelledReason?: string | null;
  cancellationReason?: string | null;
  meetingReportId?: string | null;
}

export interface CalendarDay {
  date: Date;
  dayNum: number;
  isCurrentMonth: boolean;
  key: string;
}

export interface DateBookingsBucket {
  active: CalendarBooking[];
  hold: CalendarBooking[];
  cancelled: CalendarBooking[];
}

export interface NextTravelStop {
  villageTown: string;
  dateStr: string;
}

export interface CalendarMonthlyStats {
  totalScheduled: number;
  workInProgress: number;
  confirmed: number;
  completed: number;
  onHold: number;
  cancelled: number;
  totalTravelDays: number;
  flights: number;
  cars: number;
  trains: number;
  buses: number;
  others: number;
  trainBus: number;
  stayCount: number;
  citiesCount: number;
  citiesList: string[];
}

export interface CompletedVerificationsCalendarProps {
  verifications: any[];
  loading?: boolean;
  canEdit?: boolean;
  onRefreshVerifications?: () => Promise<void> | void;
}
