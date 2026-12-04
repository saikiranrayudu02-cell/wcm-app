class MediaItem {
  final String? id;
  final String fileName;
  final String storagePath;
  final String fileUrl;
  final int? fileSize;
  final String? mimeType;
  final String mediaType;

  MediaItem({
    this.id,
    required this.fileName,
    required this.storagePath,
    required this.fileUrl,
    this.fileSize,
    this.mimeType,
    this.mediaType = 'IMAGE',
  });

  factory MediaItem.fromJson(Map<String, dynamic> json) {
    return MediaItem(
      id: json['id']?.toString(),
      fileName: json['fileName']?.toString() ?? 'file',
      storagePath: json['storagePath']?.toString() ?? '',
      fileUrl: json['fileUrl']?.toString() ?? '',
      fileSize: (json['fileSize'] as num?)?.toInt(),
      mimeType: json['mimeType']?.toString(),
      mediaType: json['mediaType']?.toString() ?? 'IMAGE',
    );
  }

  Map<String, dynamic> toJson() => {
        if (id != null) 'id': id,
        'fileName': fileName,
        'storagePath': storagePath,
        'fileUrl': fileUrl,
        if (fileSize != null) 'fileSize': fileSize,
        if (mimeType != null) 'mimeType': mimeType,
        'mediaType': mediaType,
      };
}

class ReportSummary {
  final String id;
  final String reportId;
  final String title;
  final String submissionDate;
  final String coordinatorName;
  final String status;
  final String rawStatus;
  final String verificationStatus;
  final String attendanceStatus;
  final String evaluationStatus;
  final bool isAttendanceLocked;
  final bool isEvaluationLocked;
  final String? meetingDates;
  final String? location;
  final String? state;
  final String? zone;
  final String? district;
  final String? part;
  final bool isCallLocked;
  final String? callLockedReason;
  final String? verificationSheetId;
  final Map<String, dynamic>? verification;
  final Map<String, dynamic>? attendance;
  final Map<String, dynamic>? report;
  final Map<String, dynamic>? leader;
  final List<dynamic> auditLogs;
  final List<dynamic> reviewerComments;

  ReportSummary({
    required this.id,
    required this.reportId,
    required this.title,
    required this.submissionDate,
    required this.coordinatorName,
    required this.status,
    required this.rawStatus,
    required this.verificationStatus,
    required this.attendanceStatus,
    required this.evaluationStatus,
    required this.isAttendanceLocked,
    required this.isEvaluationLocked,
    this.meetingDates,
    this.location,
    this.state,
    this.zone,
    this.district,
    this.part,
    this.isCallLocked = false,
    this.callLockedReason,
    this.verificationSheetId,
    this.verification,
    this.attendance,
    this.report,
    this.leader,
    this.auditLogs = const [],
    this.reviewerComments = const [],
  });

  factory ReportSummary.fromJson(Map<String, dynamic> json) {
    final vSheet = json['verificationSheet'] as Map<String, dynamic>? ??
        json['verification'] as Map<String, dynamic>?;
    final aRec = json['attendanceRecord'] as Map<String, dynamic>? ??
        json['attendance'] as Map<String, dynamic>?;
    final afterRep = json['afterMeetingReport'] as Map<String, dynamic>? ??
        json['report'] as Map<String, dynamic>?;
    final vStatus = json['verificationStatus']?.toString() ??
        vSheet?['status']?.toString() ??
        'PENDING';

    return ReportSummary(
      id: json['id']?.toString() ?? '',
      reportId: json['reportId']?.toString() ?? '',
      title: json['title']?.toString() ?? 'Outreach Meeting',
      submissionDate: json['submissionDate']?.toString() ??
          json['submittedAt']?.toString() ??
          '',
      coordinatorName: json['coordinatorName']?.toString() ??
          (json['leader']?['name']?.toString()) ??
          'Coordinator',
      status: json['status']?.toString() ?? 'PENDING',
      rawStatus: json['rawStatus']?.toString() ??
          json['status']?.toString() ??
          'PENDING',
      verificationStatus: vStatus,
      attendanceStatus: json['attendanceStatus']?.toString() ??
          aRec?['status']?.toString() ??
          'PENDING',
      evaluationStatus: json['evaluationStatus']?.toString() ??
          afterRep?['status']?.toString() ??
          'PENDING',
      isAttendanceLocked:
          json['isAttendanceLocked'] ?? (vStatus != 'COMPLETED'),
      isEvaluationLocked:
          json['isEvaluationLocked'] ?? (vStatus != 'COMPLETED'),
      meetingDates: json['meetingDates']?.toString() ??
          vSheet?['meetingDates']?.toString(),
      location: json['location']?.toString() ??
          vSheet?['stateDistrictCity']?.toString(),
      state: json['state']?.toString() ?? json['leader']?['state']?.toString(),
      zone: json['zone']?.toString() ?? json['leader']?['zone']?.toString(),
      district: json['district']?.toString() ??
          json['leader']?['district']?.toString(),
      part: json['part']?.toString() ?? json['leader']?['part']?.toString(),
      isCallLocked: json['isCallLocked'] ?? false,
      callLockedReason: json['callLockedReason']?.toString(),
      verificationSheetId: json['verificationSheetId']?.toString() ??
          vSheet?['id']?.toString(),
      verification: vSheet,
      attendance: aRec,
      report: afterRep,
      leader: json['leader'] as Map<String, dynamic>?,
      auditLogs: json['auditLogs'] as List<dynamic>? ?? [],
      reviewerComments: json['reviewerComments'] as List<dynamic>? ?? [],
    );
  }
}

class MeetingItem {
  final String id;
  final String? referenceCode;
  final String organizerName;
  final String meetingDate;
  final String state;
  final String district;
  final String? zone;
  final String status;
  final String? remarks;
  final String? meetingReportId;
  final String? reportId;
  final Map<String, dynamic>? createdBy;
  final Map<String, dynamic>? currentAssignee;
  final Map<String, dynamic>? originalLeader;
  final Map<String, dynamic>? meetingReport;
  final List<dynamic> assignmentHistory;
  final DateTime? createdAt;

  MeetingItem({
    required this.id,
    this.referenceCode,
    required this.organizerName,
    required this.meetingDate,
    required this.state,
    required this.district,
    this.zone,
    required this.status,
    this.remarks,
    this.meetingReportId,
    this.reportId,
    this.createdBy,
    this.currentAssignee,
    this.originalLeader,
    this.meetingReport,
    this.assignmentHistory = const [],
    this.createdAt,
  });

  factory MeetingItem.fromJson(Map<String, dynamic> json) {
    final mr = json['meetingReport'] as Map<String, dynamic>?;
    return MeetingItem(
      id: json['id']?.toString() ?? '',
      referenceCode: json['referenceCode']?.toString() ??
          mr?['reportId']?.toString() ??
          json['id']?.toString().substring(0, 8).toUpperCase(),
      organizerName: json['organizerName']?.toString() ?? 'Unknown',
      meetingDate: json['meetingDate']?.toString() ?? '',
      state: json['state']?.toString() ?? '',
      district: json['district']?.toString() ?? '',
      zone: json['zone']?.toString(),
      status: json['status']?.toString() ?? 'ASSIGNED_TO_LEADER',
      remarks: json['remarks']?.toString(),
      meetingReportId:
          json['meetingReportId']?.toString() ?? mr?['id']?.toString(),
      reportId: mr?['reportId']?.toString(),
      createdBy: json['createdBy'] as Map<String, dynamic>?,
      currentAssignee: json['currentAssignee'] as Map<String, dynamic>?,
      originalLeader: json['originalLeader'] as Map<String, dynamic>?,
      meetingReport: mr,
      assignmentHistory: json['assignmentHistory'] as List<dynamic>? ?? [],
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString())
          : null,
    );
  }
}

class ConfirmationItem {
  final String id;
  final String meetingDates;
  final String location;
  final int expectedAttendance;
  final String message;
  final String status;
  final String? adminFeedback;
  final Map<String, dynamic>? leader;
  final DateTime? createdAt;

  ConfirmationItem({
    required this.id,
    required this.meetingDates,
    required this.location,
    required this.expectedAttendance,
    required this.message,
    required this.status,
    this.adminFeedback,
    this.leader,
    this.createdAt,
  });

  factory ConfirmationItem.fromJson(Map<String, dynamic> json) {
    return ConfirmationItem(
      id: json['id']?.toString() ?? '',
      meetingDates: json['meetingDates']?.toString() ?? '',
      location: json['location']?.toString() ?? '',
      expectedAttendance: (json['expectedAttendance'] as num?)?.toInt() ?? 0,
      message: json['message']?.toString() ?? '',
      status: json['status']?.toString() ?? 'PENDING',
      adminFeedback: json['adminFeedback']?.toString(),
      leader: json['leader'] as Map<String, dynamic>?,
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString())
          : null,
    );
  }
}

class NotificationItem {
  final String id;
  final String title;
  final String message;
  final bool isRead;
  final Map<String, dynamic>? sender;
  final Map<String, dynamic>? recipient;
  final DateTime? createdAt;

  NotificationItem({
    required this.id,
    required this.title,
    required this.message,
    required this.isRead,
    this.sender,
    this.recipient,
    this.createdAt,
  });

  factory NotificationItem.fromJson(Map<String, dynamic> json) {
    return NotificationItem(
      id: json['id']?.toString() ?? '',
      title: json['title']?.toString() ?? 'Notification',
      message: json['message']?.toString() ?? '',
      isRead: json['isRead'] ?? false,
      sender: json['sender'] as Map<String, dynamic>?,
      recipient: json['recipient'] as Map<String, dynamic>?,
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString())
          : null,
    );
  }
}

