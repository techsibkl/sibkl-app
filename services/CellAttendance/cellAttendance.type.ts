export type SessionType = "cell" | "service";

export type CellSessionStatus = "open" | "closed" | "active";

export type CellSession = {
  id: number;
  cell_id: number | null;
  meeting_date: string;
  created_by: number;
  created_at?: string;
  updated_at?: string;
  attendee_count: number;
  member_count?: number;
  guest_count?: number;
  total_members: number;
  status?: CellSessionStatus | string;
  session_type?: SessionType;
  district_id?: number | null;
  title?: string | null;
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

export type ServiceSessionHeader = {
  id: number;
  session_type: "service";
  district_id: number;
  status: string;
  meeting_date: string;
  title: string;
};

export type ServiceSessionAttendee = {
  id: number;
  people_id: number | null;
  full_legal_name: string | null;
  guest_name: string | null;
  guest_phone: string | null;
  cell_ids: number[];
  checked_in_at: string | null;
};

export type ServiceSessionMember = {
  id: number;
  full_legal_name?: string | null;
  email?: string | null;
  phone?: string | null;
};

export type ServiceSessionDetail = {
  id: number;
  session_type: "service";
  district_id: number;
  cell_id: null;
  title: string;
  meeting_date: string;
  status: string;
  attendee_count: number;
  created_by: number | null;
  attendees: ServiceSessionAttendee[];
  members: ServiceSessionMember[];
};

export type CellAttendanceStat = {
  cell_id: number;
  people_id: number;
  full_legal_name: string;
  sessions_attended: number;
  total_sessions: number;
  attendance_rate: number;
};

export const isServiceSession = (
  session: { session_type?: SessionType | string | null } | null | undefined,
) => session?.session_type === "service";
