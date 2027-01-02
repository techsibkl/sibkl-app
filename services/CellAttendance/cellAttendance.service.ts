import { isSamePeopleId, toPeopleId } from "@/utils/cellMembership";
import { apiEndpoints } from "@/utils/endpoints";
import { secureFetch } from "@/utils/secureFetch";
import { ReturnVal } from "@/utils/types/returnVal.types";
import {
  CellAttendanceStat,
  CellSession,
  CellSessionDetail,
  CellSessionMember,
  ServiceSessionDetail,
  ServiceSessionHeader,
} from "./cellAttendance.type";

export const signInToCellSession = async (
	cellId: number,
	attendanceId: string,
	peopleId: number,
): Promise<void> => {
	const response = await secureFetch(
		apiEndpoints.cells.signInToSession(cellId),
		{
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				attendance_id: attendanceId,
				people_id: peopleId,
			}),
		},
	);
	const json: ReturnVal = await response.json();
	if (!json.success) throw json;
};

// Manual check-in
export const manualSignInToCellSession = async (
	cellId: number,
	attendanceId: string,
	peopleId: number,
): Promise<void> => {
	const response = await secureFetch(
		apiEndpoints.cells.manualSignIn(cellId),
		{
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				attendance_id: attendanceId,
				people_id: peopleId,
			}),
		},
	);
	const json: ReturnVal = await response.json();
	if (!json.success) throw json;
};

// Remove attendee from session
export const removeAttendeeFromSession = async (
	cellId: number,
	attendanceId: string,
	peopleId: number,
): Promise<void> => {
	const response = await secureFetch(
		apiEndpoints.cells.removeAttendee(cellId),
		{
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				attendance_id: attendanceId,
				people_id: peopleId,
			}),
		},
	);
	const json: ReturnVal = await response.json();
	if (!json.success) throw json;
};

export const createCellSession = async (
	cellId: number,
	meetingDate: string,
): Promise<{ insertedId: number }> => {
	const response = await secureFetch(
		apiEndpoints.cells.createSession(cellId),
		{
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				cell_id: cellId,
				meeting_date: meetingDate,
			}),
		},
	);
	const json: ReturnVal = await response.json();
	if (!json.success) throw json;
	return json.data as { insertedId: number };
};

export const fetchCellSessions = async (
	cellId: number,
): Promise<CellSession[]> => {
	const response = await secureFetch(apiEndpoints.cells.getSessions(cellId));
	const json: ReturnVal = await response.json();
	if (!json.success) throw json;
	const rows = Array.isArray(json.data) ? json.data : [];
	return rows.map((item: CellSession) => ({
		...item,
		session_type: item.session_type ?? "cell",
		attendee_count: Number(item.attendee_count ?? 0),
		member_count: Number(item.member_count ?? 0),
		guest_count: Number(item.guest_count ?? 0),
		total_members: Number(item.total_members ?? 0),
		status: item.status ?? "open",
	}));
};

const isNotFoundError = (json: ReturnVal, status: number) =>
	status === 404 ||
	json.status_code === 404 ||
	json.err_code === "SESSION_NOT_FOUND";

export const fetchServiceSessionHeader = async (
	sessionId: string | number,
): Promise<ServiceSessionHeader | null> => {
	const response = await secureFetch(
		apiEndpoints.cells.getServiceSession(sessionId),
	);
	const json: ReturnVal = await response.json();
	if (
		isNotFoundError(json, response.status) ||
		response.status === 400 ||
		json.status_code === 400
	) {
		return null;
	}
	if (!json.success) throw json;
	const data = (json.data ?? {}) as ServiceSessionHeader;
	return {
		id: Number(data.id),
		session_type: "service",
		district_id: Number(data.district_id),
		status: data.status ?? "active",
		meeting_date: data.meeting_date,
		title: data.title ?? "Service",
	};
};

export const signInToServiceSession = async (
	sessionId: string | number,
	peopleId: number,
	cellId?: number,
): Promise<void> => {
	const response = await secureFetch(
		apiEndpoints.cells.signInToServiceSession(sessionId),
		{
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				people_id: peopleId,
				...(cellId ? { cell_id: cellId } : {}),
			}),
		},
	);
	const json: ReturnVal = await response.json();
	if (!json.success) throw json;
};

export const checkInCellServiceSession = async (
	cellId: number,
	sessionId: number,
	peopleId: number,
): Promise<void> => {
	const response = await secureFetch(
		apiEndpoints.cells.checkInCellServiceSession(cellId, sessionId),
		{
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ people_id: peopleId }),
		},
	);
	const json: ReturnVal = await response.json();
	if (!json.success) throw json;
};

export const removeCellServiceAttendee = async (
	cellId: number,
	sessionId: number,
	peopleId: number,
): Promise<void> => {
	const response = await secureFetch(
		apiEndpoints.cells.removeCellServiceAttendee(cellId, sessionId),
		{
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ people_id: peopleId }),
		},
	);
	const json: ReturnVal = await response.json();
	if (!json.success) throw json;
};

export const fetchCellServiceSessions = async (
	cellId: number,
): Promise<CellSession[]> => {
	const response = await secureFetch(
		apiEndpoints.cells.getCellServiceSessions(cellId),
	);
	const json: ReturnVal = await response.json();
	if (!json.success) throw json;
	const rows = Array.isArray(json.data) ? json.data : [];
	return rows.map((item: CellSession) => ({
		...item,
		session_type: "service" as const,
		cell_id: null,
		title: item.title ?? "Service",
		attendee_count: Number(item.attendee_count ?? 0),
		member_count: 0,
		guest_count: 0,
		total_members: 0,
		status: item.status ?? "active",
		created_by: Number(item.created_by ?? 0),
	}));
};

export const fetchCellServiceSessionById = async (
	cellId: number,
	sessionId: number,
): Promise<ServiceSessionDetail> => {
	const response = await secureFetch(
		apiEndpoints.cells.getCellServiceSessionById(cellId, sessionId),
	);
	const json: ReturnVal = await response.json();
	if (!json.success) throw json;
	const data = (json.data ?? {}) as ServiceSessionDetail;
	const attendees = Array.isArray(data.attendees)
		? data.attendees.map((attendee) => ({
				...attendee,
				id: Number(attendee.id),
				people_id: toPeopleId(attendee.people_id),
				full_legal_name: attendee.full_legal_name ?? null,
				guest_name: attendee.guest_name ?? null,
				guest_phone: attendee.guest_phone ?? null,
				cell_ids: Array.isArray(attendee.cell_ids)
					? attendee.cell_ids.map(Number)
					: [],
				checked_in_at: attendee.checked_in_at ?? null,
			}))
		: [];
	const members = Array.isArray(data.members)
		? data.members.map((member) => ({
				id: Number(member.id),
				full_legal_name: member.full_legal_name ?? "",
				email: member.email ?? "",
				phone: member.phone ?? "",
			}))
		: [];
	return {
		id: Number(data.id),
		session_type: "service",
		district_id: Number(data.district_id),
		cell_id: null,
		title: data.title ?? "Service",
		meeting_date: data.meeting_date,
		status: data.status ?? "active",
		attendee_count: Number(data.attendee_count ?? attendees.length),
		created_by: data.created_by == null ? null : Number(data.created_by),
		attendees,
		members,
	};
};

const normalizeSessionMember = (member: CellSessionMember): CellSessionMember => ({
	id: Number(member.id),
	full_legal_name: member.full_legal_name ?? "",
	email: member.email ?? "",
	phone: member.phone ?? "",
});

export const fetchCellSessionById = async (
	cellId: number,
	sessionId: number,
): Promise<CellSessionDetail> => {
	const response = await secureFetch(
		apiEndpoints.cells.getSessionById(cellId, sessionId),
	);
	const json: ReturnVal = await response.json();
	if (!json.success) throw json;
	const data = (json.data ?? {}) as CellSessionDetail;
	const members = Array.isArray(data.members)
		? data.members.map(normalizeSessionMember)
		: [];
	const attendees = Array.isArray(data.attendees)
		? data.attendees.map((attendee) => ({
				...attendee,
				people_id: toPeopleId(attendee.people_id),
			}))
		: [];
	return {
		...data,
		attendee_count: Number(data.attendee_count ?? 0),
		member_count: Number(data.member_count ?? 0),
		guest_count: Number(data.guest_count ?? 0),
		total_members: Number(data.total_members ?? members.length),
		status: data.status ?? "open",
		attendees,
		members,
	};
};

export const closeCellSession = async (
	cellId: number,
	sessionId: number,
): Promise<void> => {
	const response = await secureFetch(
		apiEndpoints.cells.closeSession(cellId, sessionId),
		{ method: "PATCH" },
	);
	const json: ReturnVal = await response.json();
	if (!json.success) throw json;
};

export const fetchCellAttendanceStats = async (
	cellId: number,
): Promise<CellAttendanceStat[]> => {
	const response = await secureFetch(
		apiEndpoints.cells.getAttendanceStats(cellId),
	);
	const json: ReturnVal = await response.json();
	if (!json.success) throw json;
	const rows = Array.isArray(json.data) ? json.data : [];
	return rows.map((item: CellAttendanceStat) => ({
		cell_id: Number(item.cell_id),
		people_id: Number(item.people_id),
		full_legal_name: item.full_legal_name ?? "",
		sessions_attended: Number(item.sessions_attended ?? 0),
		total_sessions: Number(item.total_sessions ?? 0),
		attendance_rate: Number(item.attendance_rate ?? 0),
	}));
};

export const fetchPersonCellAttendanceStats = async (
	cellId: number,
	peopleId: number,
): Promise<CellAttendanceStat> => {
	const response = await secureFetch(
		apiEndpoints.cells.getAttendanceStatsByPerson(cellId, peopleId),
	);
	const json: ReturnVal = await response.json();
	if (!json.success) throw json;
	const item = json.data as CellAttendanceStat;
	return {
		cell_id: Number(item.cell_id),
		people_id: Number(item.people_id),
		full_legal_name: item.full_legal_name ?? "",
		sessions_attended: Number(item.sessions_attended ?? 0),
		total_sessions: Number(item.total_sessions ?? 0),
		attendance_rate: Number(item.attendance_rate ?? 0),
	};
};

export const fetchPersonSessionAttendance = async (
	cellId: number,
	sessions: CellSession[],
	peopleId: number,
): Promise<Record<number, boolean>> => {
	const attendanceMap: Record<number, boolean> = {};

	for (const session of sessions) {
		const detail = await fetchCellSessionById(cellId, session.id);
		const isAttended =
			detail.attendees?.some((attendee) =>
				isSamePeopleId(attendee.people_id, peopleId),
			) ?? false;
		attendanceMap[session.id] = isAttended;
	}

	return attendanceMap;
};
