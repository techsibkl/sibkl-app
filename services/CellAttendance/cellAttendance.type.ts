export type CellSessionStatus = "open" | "closed";

export type CellSession = {
  id: number;
  cell_id: number;
  meeting_date: string;
  created_by: number;
  created_at: string;
  updated_at: string;
  attendee_count: number;
  member_count?: number;
  guest_count?: number;
  total_members: number;
  status?: CellSessionStatus;
};

export type CellSessionAttendee = {
  id: number;
  people_id: number | null;
  guest_name: string | null;
  guest_phone: string | null;
  is_present: number;
  checked_in_at: string;
  invited_by_id: number | null;
};

/** Active roster while open; frozen roster after the session is closed. */
export type CellSessionMember = {
  id: number;
  full_legal_name?: string;
  email?: string;
  phone?: string;
};

export type CellSessionDetail = CellSession & {
  attendees: CellSessionAttendee[];
  members: CellSessionMember[];
};

export type CellAttendanceStat = {
  cell_id: number;
  people_id: number;
  full_legal_name: string;
  sessions_attended: number;
  total_sessions: number;
  attendance_rate: number;
};

/** One check-in row from GET /cells/attendance/person/:people_id. */
export type PersonAttendanceRecord = {
  id: number;
  attendance_id: number;
  checked_in_at: string;
  is_present: number;
  meeting_date: string;
  cell_id: number;
  session_status?: CellSessionStatus;
  cell_name?: string;
  total_members: number;
  total_attended: number;
};
