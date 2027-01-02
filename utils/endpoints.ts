// import { apiBaseUrl } from "./tempEnv";

import Constants from "expo-constants";

const extra = Constants.expoConfig?.extra;

export const ENV = extra?.ENV;
export const apiBaseUrl = extra?.API_URL;

console.log("ENV:", ENV);
console.log("API:", apiBaseUrl);

function _endpoint(name: string) {
	return `${apiBaseUrl}/${name}`;
}

export const apiEndpoints = {
	announcements: {
		getAll: _endpoint("announcements"),
	},
	people: {
		getAll: _endpoint("people"),
		getScoped: _endpoint("people/scoped"),
		getScopedMasked: _endpoint("people/scoped-masked"),
		getPaginated: _endpoint("people/paginated"),
		getById: (id: number | string) => _endpoint(`people/${id}`),
		suggestUnclaimed: _endpoint("people/suggest-unclaimed"),
		update: (id: number | string) => _endpoint(`people/update/${id}`),
	},
	peopleFlows: {
		getAll: _endpoint("peopleFlows"),
		add: _endpoint("peopleFlows/add"),
		complete: _endpoint("peopleFlows/complete"),
		updateCustomAttr: _endpoint("peopleFlows/updateCustomAttr"),
		updateLastContacted: _endpoint("peopleFlows/updateLastContacted"),
		updateStatus: _endpoint("peopleFlows/updateStatus"),
		updateStep: _endpoint("peopleFlows/updateStep"),
	},
	assign: {
		person: _endpoint("assign/person"),
		district: _endpoint("assign/district"),
		cell: _endpoint("assign/cell"),
	},
	districts: {
		getAll: _endpoint("districts"),
		getCellsByDistrictId: (id: number | string) =>
			_endpoint(`districts/cells/${id}`),
		getPeopleByDistrictId: (id: number | string) =>
			_endpoint(`districts/people/${id}`),
	},
	flows: {
		create: _endpoint("flows/create"),
		getAll: _endpoint("flows"),
		getById: (id: number | string) => _endpoint(`flows/${id}`),
		update: (id: number | string) => _endpoint(`flows/update/${id}`),
	},
	notes: {
		create: _endpoint("notes/create"),
		createBulk: _endpoint("notes/createBulk"),
		getByPeopleId: (peopleId: number | string) =>
			_endpoint(`notes/${peopleId}`),
		update: (id: number | string) => _endpoint(`notes/update/${id}`),
		delete: (id: number | string) => _endpoint(`notes/delete/${id}`),
	},
	cells: {
		getAll: _endpoint("cells"),
		getCellsPublic: _endpoint("cells/public"),
		joinCell: (cellId: number | string) =>
			_endpoint(`cells/${cellId}/join`),
		getById: (id: number | string) => _endpoint(`cells/${id}`),
		getSessions: (cellId: number | string) =>
			_endpoint(`cells/${cellId}/sessions`),
		getSessionById: (cellId: number | string, sessionId: number | string) =>
			_endpoint(`cells/${cellId}/sessions/${sessionId}`),
		getServiceSession: (sessionId: number | string) =>
			_endpoint(`cells/service-sessions/${sessionId}`),
		signInToServiceSession: (sessionId: number | string) =>
			_endpoint(`cells/service-sessions/${sessionId}/checkin`),
		getCellServiceSessions: (cellId: number | string) =>
			_endpoint(`cells/${cellId}/service-sessions`),
		getCellServiceSessionById: (
			cellId: number | string,
			sessionId: number | string,
		) => _endpoint(`cells/${cellId}/service-sessions/${sessionId}`),
		checkInCellServiceSession: (
			cellId: number | string,
			sessionId: number | string,
		) =>
			_endpoint(
				`cells/${cellId}/service-sessions/${sessionId}/checkin`,
			),
		removeCellServiceAttendee: (
			cellId: number | string,
			sessionId: number | string,
		) =>
			_endpoint(
				`cells/${cellId}/service-sessions/${sessionId}/remove-attendee`,
			),
		closeSession: (cellId: number | string, sessionId: number | string) =>
			_endpoint(`cells/${cellId}/sessions/${sessionId}/close`),
		getAttendanceStats: (cellId: number | string) =>
			_endpoint(`cells/${cellId}/attendance/stats`),
		getAttendanceStatsByPerson: (
			cellId: number | string,
			peopleId: number | string,
		) => _endpoint(`cells/${cellId}/attendance/stats/${peopleId}`),
		createSession: (cellId: number | string) =>
			_endpoint(`cells/${cellId}/create-cell-session`),
		signInToSession: (cellId: number | string) =>
			_endpoint(`cells/${cellId}/sign-in-to-session`),
		manualSignIn: (cellId: number | string) =>
			_endpoint(`cells/${cellId}/manual-sign-in`),
		removeAttendee: (cellId: number | string) =>
			_endpoint(`cells/${cellId}/remove-attendee`),
		updateMemberStatus: (cellId: number | string) =>
			_endpoint(`cells/${cellId}/member-status`),
		removeCellMembers: (cellId: number | string) =>
			_endpoint(`cells/${cellId}/remove-members`),
		addMembers: (cellId: number | string) =>
			_endpoint(`cells/${cellId}/add-members`),
		toggleCore: (cellId: number | string) =>
			_endpoint(`cells/${cellId}/toggle-core`),
	},
	resources: {
		getAll: _endpoint("resources"),
	},
	otp: {
		create: _endpoint("otp/create"),
		verify: _endpoint("otp/verify"),
		sendSms: _endpoint("otp/send-sms"),
		verifySms: _endpoint("otp/verify-sms"),
	},
	users: {
		createAccount: _endpoint("users/create-account"),
		createUserWithExistingPerson: _endpoint(
			"users/create-user-with-existing-person",
		),
		getPersonOfUid: _endpoint("users/get-person-of-uid"),
		updateDeviceToken: _endpoint("users/update-device-token"),
		deleteAccount: _endpoint("users/delete-account"),
		privacyConsent: _endpoint("users/privacy-consent"),
		privacyConsentWithdraw: _endpoint("users/privacy-consent/withdraw"),
	},
	templates: {
		create: _endpoint("templates/create"),
		getAll: _endpoint("templates"),
		getById: (id: number | string) => _endpoint(`templates/${id}`),
		update: (id: number | string) =>
			_endpoint(`announcements/update/${id}`),
	},
	notifications: {
		getAll: _endpoint("notifications"),
		updateAsRead: _endpoint("notifications/mark-read"),
		updateAsUnread: _endpoint("notifications/mark-unread"),
		updateAsClosed: _endpoint("notifications/mark-closed"),
		updateAsReopen: _endpoint("notifications/mark-reopen"),
	},
	// Public function only. Staff routes (groups, imports, email) are `eventsAdmin` on the CMS.
	events: {
		getAll: _endpoint("events"),
		getById: (id: number | string) => _endpoint(`events/${id}`),
		getMyEvents: _endpoint("events/myEvents"),
		claimMyEvents: _endpoint("events/claimMyEvents"),
		registerParticipant: (id: number | string) =>
			_endpoint(`events/${id}/participants`),
		checkInParticipant: (
			eventId: number | string,
			participantId: number | string,
		) =>
			_endpoint(
				`events/${eventId}/participants/${participantId}/checkin`,
			),
	},
	system: {
		getConfig: _endpoint("system/config"),
	},
};
