import 'dart:io';
import 'api_client.dart';
import '../models/user_model.dart';
import '../models/report_model.dart';

class ApiServices {
  static final _api = ApiClient.instance;

  // --- Notifications ---
  static Future<List<NotificationItem>> getNotifications() async {
    final res = await _api.get('/api/notifications');
    if (res is List) {
      return res.map((e) => NotificationItem.fromJson(e)).toList();
    }
    return [];
  }

  static Future<void> markNotificationRead(String id) async {
    await _api.post('/api/notifications/$id/read');
  }

  static Future<void> sendNotification({
    String? recipientId,
    String? targetGroup,
    required String title,
    required String message,
  }) async {
    await _api.post('/api/notifications', data: {
      if (recipientId != null && recipientId.isNotEmpty)
        'recipientId': recipientId,
      if (targetGroup != null && targetGroup.isNotEmpty)
        'targetGroup': targetGroup,
      'title': title,
      'message': message,
    });
  }

  // --- Reports ---
  static Future<List<ReportSummary>> getReports({
    String? state,
    String? zone,
    String? district,
    String? part,
  }) async {
    final params = <String, dynamic>{};
    if (state != null && state.isNotEmpty && state != 'ALL') {
      params['state'] = state;
    }
    if (zone != null && zone.isNotEmpty && zone != 'ALL') params['zone'] = zone;
    if (district != null && district.isNotEmpty && district != 'ALL') {
      params['district'] = district;
    }
    if (part != null && part.isNotEmpty && part != 'ALL') params['part'] = part;

    final res = await _api.get('/api/reports', queryParameters: params);
    if (res is List) {
      return res.map((e) => ReportSummary.fromJson(e)).toList();
    }
    return [];
  }

  static Future<Map<String, dynamic>> createReport({
    String? title,
    String? meetingId,
  }) async {
    final res = await _api.post('/api/reports/create', data: {
      'title': ?title,
      'meetingId': ?meetingId,
    });
    return Map<String, dynamic>.from(res as Map);
  }

  static Future<ReportSummary> getReportDetail(String id) async {
    final res = await _api.get('/api/reports/$id');
    return ReportSummary.fromJson(Map<String, dynamic>.from(res as Map));
  }

  static Future<void> updateReport(String id, Map<String, dynamic> body) async {
    await _api.put('/api/reports/$id', data: body);
  }

  static Future<void> submitReport(String id, {String formType = 'ALL'}) async {
    await _api.post('/api/reports/$id/submit', data: {'formType': formType});
  }

  static Future<void> deleteReport(String id) async {
    await _api.delete('/api/reports/$id');
  }

  static Future<void> reviewReport(
    String id, {
    required String formType,
    required String action,
    String? comment,
  }) async {
    await _api.post('/api/reports/$id/review', data: {
      'formType': formType,
      'action': action,
      if (comment != null && comment.isNotEmpty) 'comment': comment,
    });
  }

  static Future<Map<String, dynamic>> saveVerification(
    Map<String, dynamic> body,
  ) async {
    final res = await _api.post('/api/reports/verification', data: body);
    return Map<String, dynamic>.from(res as Map);
  }

  static Future<Map<String, dynamic>> saveAttendance(
    Map<String, dynamic> body,
  ) async {
    final res = await _api.post('/api/reports/attendance', data: body);
    return Map<String, dynamic>.from(res as Map);
  }

  static Future<Map<String, dynamic>> saveAfterMeeting(
    Map<String, dynamic> body,
  ) async {
    final res = await _api.post('/api/reports/after-meeting', data: body);
    return Map<String, dynamic>.from(res as Map);
  }

  // --- Media Upload ---
  static Future<MediaItem> uploadMedia({
    required File file,
    required String category,
    String recordId = 'draft',
  }) async {
    final name = file.path.split('/').last;
    final res = await _api.uploadFile(
      '/api/media/upload',
      filePath: file.path,
      fileName: name,
      fields: {
        'category': category,
        'recordId': recordId,
      },
    );
    final mediaJson = (res as Map<String, dynamic>)['media'];
    return MediaItem.fromJson(Map<String, dynamic>.from(mediaJson));
  }

  static Future<void> deleteMedia(String storagePath) async {
    await _api.delete('/api/media/upload', data: {'storagePath': storagePath});
  }

  // --- Confirmations ---
  static Future<List<ConfirmationItem>> getConfirmations() async {
    final res = await _api.get('/api/confirmations');
    if (res is List) {
      return res.map((e) => ConfirmationItem.fromJson(e)).toList();
    }
    return [];
  }

  static Future<void> createConfirmation({
    required String meetingDates,
    required String location,
    required int expectedAttendance,
    required String message,
  }) async {
    await _api.post('/api/confirmations', data: {
      'meetingDates': meetingDates,
      'location': location,
      'expectedAttendance': expectedAttendance,
      'message': message,
    });
  }

  static Future<void> reviewConfirmation(
    String id, {
    required String status,
    String? adminFeedback,
  }) async {
    await _api.put('/api/confirmations/$id', data: {
      'status': status,
      'adminFeedback': ?adminFeedback,
    });
  }

  // --- Meetings ---
  static Future<Map<String, dynamic>> getMeetings({
    String? tab,
    String? state,
    String? district,
    String? status,
    String? search,
  }) async {
    final params = <String, dynamic>{};
    if (tab != null && tab.isNotEmpty) params['tab'] = tab;
    if (state != null && state.isNotEmpty && state != 'ALL') {
      params['state'] = state;
    }
    if (district != null && district.isNotEmpty && district != 'ALL') {
      params['district'] = district;
    }
    if (status != null && status.isNotEmpty && status != 'ALL') {
      params['status'] = status;
    }
    if (search != null && search.isNotEmpty) params['search'] = search;

    final res = await _api.get('/api/meetings', queryParameters: params);
    final map = Map<String, dynamic>.from(res as Map);
    final rawMeetings = map['meetings'] as List<dynamic>? ?? [];
    return {
      'meetings': rawMeetings.map((e) => MeetingItem.fromJson(e)).toList(),
      'stats': map['stats'],
      'scopedRole': map['scopedRole'],
    };
  }

  static Future<void> createMeeting({
    required String meetingDate,
    required String organizerName,
    required String state,
    required String district,
    required String leaderId,
    String? remarks,
  }) async {
    await _api.post('/api/meetings', data: {
      'meetingDate': meetingDate,
      'organizerName': organizerName,
      'state': state,
      'district': district,
      'leaderId': leaderId,
      if (remarks != null && remarks.isNotEmpty) 'remarks': remarks,
    });
  }

  static Future<List<Map<String, dynamic>>> getEligibleLeaders({
    required String state,
    required String district,
  }) async {
    final res = await _api.get(
      '/api/meetings/eligible-leaders',
      queryParameters: {'state': state, 'district': district},
    );
    final list = (res as Map)['leaders'] as List<dynamic>? ?? [];
    return list.map((e) => Map<String, dynamic>.from(e)).toList();
  }

  static Future<List<Map<String, dynamic>>> getEligibleCoordinators(
    String meetingId,
  ) async {
    final res = await _api.get('/api/meetings/$meetingId/eligible-coordinators');
    final list = (res as Map)['coordinators'] as List<dynamic>? ?? [];
    return list.map((e) => Map<String, dynamic>.from(e)).toList();
  }

  static Future<void> forwardMeeting(
    String meetingId, {
    required String coordinatorId,
    String? remarks,
  }) async {
    await _api.post('/api/meetings/$meetingId/forward', data: {
      'coordinatorId': coordinatorId,
      if (remarks != null && remarks.isNotEmpty) 'remarks': remarks,
    });
  }

  static Future<void> selfHandleMeeting(String meetingId) async {
    await _api.post('/api/meetings/$meetingId/self-handle', data: {});
  }

  static Future<Map<String, dynamic>> startMeetingWorkflow(
    String meetingId,
  ) async {
    final res =
        await _api.post('/api/meetings/$meetingId/start-workflow', data: {});
    return Map<String, dynamic>.from(res as Map);
  }

  // --- Users & Find People ---
  static Future<List<AppUser>> getUsers({
    String? search,
    String? role,
  }) async {
    final params = <String, dynamic>{};
    if (search != null && search.isNotEmpty) params['search'] = search;
    if (role != null && role.isNotEmpty && role != 'ALL') params['role'] = role;
    final res = await _api.get('/api/users', queryParameters: params);
    if (res is List) {
      return res.map((e) => AppUser.fromJson(e)).toList();
    }
    return [];
  }

  static Future<Map<String, dynamic>> getUserDetail(String id) async {
    final res = await _api.get('/api/users/$id');
    return Map<String, dynamic>.from(res as Map);
  }

  static Future<void> createLeaderUser(Map<String, dynamic> body) async {
    await _api.post('/api/users', data: body);
  }

  static Future<void> updateLeaderUser(
    String id,
    Map<String, dynamic> body,
  ) async {
    await _api.put('/api/users/$id', data: body);
  }

  static Future<void> deleteUser(String id) async {
    await _api.delete('/api/users/$id');
  }

  // --- Admin Users & Hierarchy ---
  static Future<List<AppUser>> getAdminUsers({
    String? search,
    String? role,
    String? stateId,
    String? zoneId,
    String? status,
  }) async {
    final params = <String, dynamic>{};
    if (search != null && search.isNotEmpty) params['search'] = search;
    if (role != null && role.isNotEmpty && role != 'ALL') params['role'] = role;
    if (stateId != null && stateId.isNotEmpty && stateId != 'ALL') {
      params['stateId'] = stateId;
    }
    if (zoneId != null && zoneId.isNotEmpty && zoneId != 'ALL') {
      params['zoneId'] = zoneId;
    }
    if (status != null && status.isNotEmpty && status != 'ALL') {
      params['status'] = status;
    }
    final res = await _api.get('/api/admin/users', queryParameters: params);
    if (res is List) {
      return res.map((e) => AppUser.fromJson(e)).toList();
    }
    return [];
  }

  static Future<void> createAdminUser(Map<String, dynamic> body) async {
    await _api.post('/api/admin/users', data: body);
  }

  static Future<void> updateAdminUser(
    String id,
    Map<String, dynamic> body,
  ) async {
    await _api.put('/api/admin/users/$id', data: body);
  }

  static Future<void> resetAdminUserPassword(
    String id, {
    required String newPassword,
    required String confirmPassword,
  }) async {
    await _api.post('/api/admin/users/$id/reset-password', data: {
      'newPassword': newPassword,
      'confirmPassword': confirmPassword,
    });
  }

  static Future<void> toggleAdminUserStatus(
    String id, {
    required bool isActive,
  }) async {
    await _api.post('/api/admin/users/$id/status', data: {
      'isActive': isActive,
    });
  }

  static Future<Map<String, dynamic>> getHierarchyTree() async {
    final res = await _api.get('/api/admin/hierarchy/tree');
    return Map<String, dynamic>.from(res as Map);
  }

  static Future<Map<String, dynamic>> getGeographicOptions({
    String? state,
    String? zone,
    String? district,
  }) async {
    final params = <String, dynamic>{};
    if (state != null && state.isNotEmpty && state != 'ALL') {
      params['state'] = state;
    }
    if (zone != null && zone.isNotEmpty && zone != 'ALL') params['zone'] = zone;
    if (district != null && district.isNotEmpty && district != 'ALL') {
      params['district'] = district;
    }
    final res = await _api.get(
      '/api/admin/geographic-options',
      queryParameters: params,
    );
    return Map<String, dynamic>.from(res as Map);
  }

  // --- Analytics ---
  static Future<Map<String, dynamic>> getMonthlySummary({
    int? month,
    int? year,
  }) async {
    final params = <String, dynamic>{};
    if (month != null) params['month'] = month;
    if (year != null) params['year'] = year;
    final res = await _api.get(
      '/api/analytics/monthly-summary',
      queryParameters: params,
    );
    return Map<String, dynamic>.from(res as Map);
  }

  static Future<Map<String, dynamic>> getWorkloadAnalytics({
    String? state,
    String? zone,
    String? district,
    String? part,
  }) async {
    final params = <String, dynamic>{};
    if (state != null && state.isNotEmpty && state != 'ALL') {
      params['state'] = state;
    }
    if (zone != null && zone.isNotEmpty && zone != 'ALL') params['zone'] = zone;
    if (district != null && district.isNotEmpty && district != 'ALL') {
      params['district'] = district;
    }
    if (part != null && part.isNotEmpty && part != 'ALL') params['part'] = part;
    final res =
        await _api.get('/api/analytics/workload', queryParameters: params);
    return Map<String, dynamic>.from(res as Map);
  }

  // --- Persons & Previous Meetings ---
  static Future<List<Map<String, dynamic>>> searchPersons({
    String? search,
    int limit = 25,
  }) async {
    final params = <String, dynamic>{'limit': limit};
    if (search != null && search.isNotEmpty) params['search'] = search;
    final res = await _api.get('/api/admin/persons', queryParameters: params);
    final list = (res as Map)['persons'] as List<dynamic>? ?? [];
    return list.map((e) => Map<String, dynamic>.from(e)).toList();
  }

  static Future<Map<String, dynamic>> getPersonDetail(String id) async {
    final res = await _api.get('/api/admin/persons/$id');
    return Map<String, dynamic>.from(res as Map);
  }

  static Future<void> updatePerson(
    String id,
    Map<String, dynamic> body,
  ) async {
    await _api.patch('/api/admin/persons/$id', data: body);
  }

  static Future<Map<String, dynamic>> getFullMeetingHistory(String id) async {
    final res = await _api.get('/api/admin/meetings/$id/full-history');
    return Map<String, dynamic>.from((res as Map)['meeting']);
  }

  // --- Calendar & Bookings ---
  static Future<List<Map<String, dynamic>>> getBookings({
    String? month,
    String? status,
    String? session,
    String? search,
  }) async {
    final params = <String, dynamic>{};
    if (month != null && month.isNotEmpty) params['month'] = month;
    if (status != null && status.isNotEmpty && status != 'ALL') {
      params['status'] = status;
    }
    if (session != null && session.isNotEmpty && session != 'ALL') {
      params['session'] = session;
    }
    if (search != null && search.isNotEmpty) params['search'] = search;
    final res = await _api.get('/api/admin/bookings', queryParameters: params);
    final list = (res as Map)['bookings'] as List<dynamic>? ?? [];
    return list.map((e) => Map<String, dynamic>.from(e)).toList();
  }

  static Future<void> createBooking(Map<String, dynamic> body) async {
    await _api.post('/api/admin/bookings', data: body);
  }

  static Future<void> updateBooking(
    String id,
    Map<String, dynamic> body,
  ) async {
    await _api.patch('/api/admin/bookings/$id', data: body);
  }

  // --- Completed Verifications & AI Calling ---
  static Future<List<Map<String, dynamic>>> getCompletedVerifications({
    String? search,
    String? callStatus,
    String? state,
    String? zone,
    String? district,
  }) async {
    final params = <String, dynamic>{};
    if (search != null && search.isNotEmpty) params['search'] = search;
    if (callStatus != null && callStatus.isNotEmpty && callStatus != 'ALL') {
      params['callStatus'] = callStatus;
    }
    if (state != null && state.isNotEmpty && state != 'ALL') {
      params['state'] = state;
    }
    if (zone != null && zone.isNotEmpty && zone != 'ALL') params['zone'] = zone;
    if (district != null && district.isNotEmpty && district != 'ALL') {
      params['district'] = district;
    }
    final res = await _api.get(
      '/api/admin/verifications/completed',
      queryParameters: params,
    );
    final list = (res as Map)['verifications'] as List<dynamic>? ?? [];
    return list.map((e) => Map<String, dynamic>.from(e)).toList();
  }

  static Future<Map<String, dynamic>> dispatchCall(
    String verificationSheetId,
  ) async {
    final res = await _api.post('/api/calls/dispatch', data: {
      'verificationSheetId': verificationSheetId,
    });
    return Map<String, dynamic>.from(res as Map);
  }

  static Future<Map<String, dynamic>> retryCall(
    String previousAttemptId,
  ) async {
    final res = await _api.post('/api/calls/retry', data: {
      'previousAttemptId': previousAttemptId,
    });
    return Map<String, dynamic>.from(res as Map);
  }

  static Future<Map<String, dynamic>> syncCalls({String? callAttemptId}) async {
    final res = await _api.post('/api/calls/sync', data: {
      'callAttemptId': ?callAttemptId,
    });
    return Map<String, dynamic>.from(res as Map);
  }

  static Future<List<Map<String, dynamic>>> getCallHistory({
    String? verificationSheetId,
    int limit = 50,
  }) async {
    final params = <String, dynamic>{'limit': limit};
    if (verificationSheetId != null) {
      params['verificationSheetId'] = verificationSheetId;
    }
    final res = await _api.get('/api/calls/history', queryParameters: params);
    final list = (res as Map)['attempts'] as List<dynamic>? ?? [];
    return list.map((e) => Map<String, dynamic>.from(e)).toList();
  }
}

