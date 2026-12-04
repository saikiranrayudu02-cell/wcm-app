import 'package:flutter/material.dart';
import '../models/report_model.dart';
import '../services/api_services.dart';
import 'media_widgets.dart';
import 'status_badges.dart';

Future<void> showFormTrackingModal(
  BuildContext context, {
  required String reportId,
  required String reviewerRole, // ADMIN, STATE_LEADER, ZONE_LEADER, COORDINATOR
  VoidCallback? onReviewed,
  VoidCallback? onEditReport,
}) async {
  await showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (ctx) => _FormTrackingSheet(
      reportId: reportId,
      reviewerRole: reviewerRole,
      onReviewed: onReviewed,
      onEditReport: onEditReport,
    ),
  );
}

class _FormTrackingSheet extends StatefulWidget {
  final String reportId;
  final String reviewerRole;
  final VoidCallback? onReviewed;
  final VoidCallback? onEditReport;

  const _FormTrackingSheet({
    required this.reportId,
    required this.reviewerRole,
    this.onReviewed,
    this.onEditReport,
  });

  @override
  State<_FormTrackingSheet> createState() => _FormTrackingSheetState();
}

class _FormTrackingSheetState extends State<_FormTrackingSheet>
    with SingleTickerProviderStateMixin {
  late TabController _tabCtrl;
  bool _loading = true;
  bool _submitting = false;
  ReportSummary? _report;
  final _commentCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _tabCtrl = TabController(length: 4, vsync: this);
    _load();
  }

  @override
  void dispose() {
    _tabCtrl.dispose();
    _commentCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final res = await ApiServices.getReportDetail(widget.reportId);
      if (mounted) setState(() => _report = res);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to load report: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _currentFormType() {
    switch (_tabCtrl.index) {
      case 0:
        return 'VERIFICATION';
      case 1:
        return 'ATTENDANCE';
      case 2:
        return 'EVALUATION';
      default:
        return 'VERIFICATION';
    }
  }

  Future<void> _handleReview(String action) async {
    final comment = _commentCtrl.text.trim();
    if ((action == 'REJECT' || action == 'REQUEST_CHANGES') &&
        comment.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please enter a comment when rejecting or requesting changes.'),
        ),
      );
      return;
    }

    setState(() => _submitting = true);
    try {
      await ApiServices.reviewReport(
        widget.reportId,
        formType: _currentFormType(),
        action: action,
        comment: comment,
      );
      _commentCtrl.clear();
      await _load();
      widget.onReviewed?.call();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Action $action completed successfully.')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Review failed: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  bool _canReviewCurrentTab() {
    if (_report == null || widget.reviewerRole == 'COORDINATOR') return false;
    final idx = _tabCtrl.index;
    if (idx > 2) return false;
    final status = idx == 0
        ? _report!.verificationStatus
        : idx == 1
            ? _report!.attendanceStatus
            : _report!.evaluationStatus;

    if (widget.reviewerRole == 'ZONE_LEADER') {
      return status == 'SUBMITTED';
    }
    if (widget.reviewerRole == 'STATE_LEADER') {
      return status == 'FORWARDED_TO_STATE';
    }
    if (widget.reviewerRole == 'ADMIN') {
      return status == 'SUBMITTED' ||
          status == 'FORWARDED_TO_STATE' ||
          status == 'FORWARDED_TO_ADMIN';
    }
    return false;
  }

  @override
  Widget build(BuildContext context) {
    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.85,
      maxChildSize: 0.95,
      builder: (_, scrollCtrl) => Column(
        children: [
          const SizedBox(height: 8),
          Container(
            width: 40,
            height: 4,
            decoration: BoxDecoration(
              color: Colors.grey.shade400,
              borderRadius: BorderRadius.circular(2),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 4),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _report?.title ?? 'Report Details',
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      if (_report != null)
                        Text(
                          'ID: ${_report!.reportId} • ${_report!.coordinatorName}',
                          style: TextStyle(
                              fontSize: 12, color: Colors.grey.shade600),
                        ),
                    ],
                  ),
                ),
                if (widget.onEditReport != null)
                  TextButton.icon(
                    onPressed: () {
                      Navigator.pop(context);
                      widget.onEditReport!();
                    },
                    icon: const Icon(Icons.edit, size: 16),
                    label: const Text('Edit'),
                  ),
              ],
            ),
          ),
          TabBar(
            controller: _tabCtrl,
            isScrollable: true,
            onTap: (_) => setState(() {}),
            tabs: const [
              Tab(text: 'Verification'),
              Tab(text: 'Attendance'),
              Tab(text: 'Evaluation'),
              Tab(text: 'Timeline'),
            ],
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _report == null
                    ? const Center(child: Text('Report not found.'))
                    : TabBarView(
                        controller: _tabCtrl,
                        children: [
                          _buildVerificationTab(),
                          _buildAttendanceTab(),
                          _buildEvaluationTab(),
                          _buildTimelineTab(),
                        ],
                      ),
          ),
          if (_canReviewCurrentTab())
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                border: Border(top: BorderSide(color: Colors.grey.shade300)),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextField(
                    controller: _commentCtrl,
                    decoration: const InputDecoration(
                      hintText: 'Reviewer remarks (required for Reject)',
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton(
                          onPressed: _submitting
                              ? null
                              : () => _handleReview('REJECT'),
                          style: OutlinedButton.styleFrom(
                              foregroundColor: Colors.red),
                          child: const Text('Reject'),
                        ),
                      ),
                      const SizedBox(width: 8),
                      if (widget.reviewerRole == 'ZONE_LEADER' ||
                          widget.reviewerRole == 'STATE_LEADER')
                        Expanded(
                          child: ElevatedButton(
                            onPressed: _submitting
                                ? null
                                : () => _handleReview('FORWARD'),
                            child: Text(
                              widget.reviewerRole == 'ZONE_LEADER'
                                  ? 'Forward to State'
                                  : 'Forward to Admin',
                            ),
                          ),
                        ),
                      if (widget.reviewerRole == 'ADMIN')
                        Expanded(
                          child: ElevatedButton(
                            onPressed: _submitting
                                ? null
                                : () => _handleReview('APPROVE'),
                            style: ElevatedButton.styleFrom(
                                backgroundColor: const Color(0xFF059669)),
                            child: const Text('Approve'),
                          ),
                        ),
                    ],
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildVerificationTab() {
    final v = _report?.verification ?? {};
    final mediaRaw = v['media'] as List<dynamic>? ?? [];
    final media =
        mediaRaw.map((e) => MediaItem.fromJson(Map<String, dynamic>.from(e))).toList();

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            const Text('Status: ', style: TextStyle(fontWeight: FontWeight.w600)),
            FormStatusBadge(status: _report!.verificationStatus),
          ],
        ),
        const SizedBox(height: 12),
        _kv('Convener Name', v['convenerName']),
        _kv('Church / Ministry', v['churchMinistryName']),
        _kv('State / District / City', v['stateDistrictCity']),
        _kv('Contact Number', v['contactNumber']),
        _kv('Meeting Dates', v['meetingDates']),
        _kv('Session', v['meetingSession']),
        _kv('Days', v['numberOfDays']),
        _kv('Expected Attendance', v['expectedAttendance']),
        _kv('Travel Mode', v['travelMode']),
        _kv('Stay Location', v['stayLocation']),
        _kv('Arranged By', v['arrangedByName']),
        _kv('Years of Ministry', v['yearsOfMinistry']),
        _kv('Church Members', v['churchMembers']),
        _kv('Workers / Leaders', v['workersLeaders']),
        _kv('Hall & Stage', v['meetingHallStage']),
        _kv('Sound System', v['soundSystem']),
        _kv('Accommodation', v['accommodationTeam']),
        _kv('Volunteer Support', v['volunteerSupport']),
        const SizedBox(height: 12),
        const Text('Verification Photos',
            style: TextStyle(fontWeight: FontWeight.w700)),
        const SizedBox(height: 8),
        MediaViewerWidget(items: media),
      ],
    );
  }

  Widget _buildAttendanceTab() {
    final a = _report?.attendance ?? {};
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            const Text('Status: ', style: TextStyle(fontWeight: FontWeight.w600)),
            FormStatusBadge(status: _report!.attendanceStatus),
          ],
        ),
        const SizedBox(height: 12),
        if (_report!.isAttendanceLocked)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(12),
              child: Text('Locked until Verification Form is approved.'),
            ),
          )
        else ...[
          _kv('Date', a['date']),
          _kv('Location', a['location']),
          _kv('Field Executer', a['fieldExecuter']),
          _kv('Coordinator', a['coordinator']),
          _kv('Members Attended', a['membersAttended']),
          _kv('Pastors Attended', a['pastorsAttended']),
          _kv('Remarks', a['remarks']),
        ],
      ],
    );
  }

  Widget _buildEvaluationTab() {
    final r = _report?.report ?? {};
    final mediaRaw = r['media'] as List<dynamic>? ?? [];
    final media =
        mediaRaw.map((e) => MediaItem.fromJson(Map<String, dynamic>.from(e))).toList();

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            const Text('Status: ', style: TextStyle(fontWeight: FontWeight.w600)),
            FormStatusBadge(status: _report!.evaluationStatus),
          ],
        ),
        const SizedBox(height: 12),
        if (_report!.isEvaluationLocked)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(12),
              child: Text('Locked until Verification Form is approved.'),
            ),
          )
        else ...[
          _kv('Overall Outcome', r['overallMeetingOutcome']),
          _kv('Congregation Response', r['congregationResponse']),
          _kv('Continue Fellowship', r['continueFellowship']),
          _kv('WCM Followers Count', r['followingWcmMembersCount']),
          _kv('Local Church Influence', r['localChurchInfluence']),
          _kv('Network of Pastors', r['networkOfPastors']),
          _kv('Strengths Observed', r['strengthsObserved']),
          _kv('Challenges Observed', r['challengesObserved']),
          _kv('Opportunity for WCM', r['opportunityForWcm']),
          _kv('Coordinator Name', r['coordinatorName']),
          _kv('Designation', r['designation']),
          _kv('Signature', r['signature']),
          const SizedBox(height: 12),
          const Text('Evaluation Media',
              style: TextStyle(fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          MediaViewerWidget(items: media),
        ],
      ],
    );
  }

  Widget _buildTimelineTab() {
    final logs = _report?.auditLogs ?? [];
    final comments = _report?.reviewerComments ?? [];
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text('Reviewer Comments',
            style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
        const SizedBox(height: 8),
        if (comments.isEmpty)
          const Text('No reviewer comments.')
        else
          ...comments.map((c) {
            final m = Map<String, dynamic>.from(c as Map);
            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ListTile(
                title: Text(m['comment']?.toString() ?? ''),
                subtitle: Text(
                  '${m['reviewer']?['name'] ?? 'Reviewer'} • ${m['formType'] ?? ''}',
                ),
              ),
            );
          }),
        const SizedBox(height: 14),
        const Text('Audit Log',
            style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
        const SizedBox(height: 8),
        if (logs.isEmpty)
          const Text('No audit entries.')
        else
          ...logs.map((l) {
            final m = Map<String, dynamic>.from(l as Map);
            return ListTile(
              dense: true,
              leading: const Icon(Icons.history, size: 18),
              title: Text(m['action']?.toString() ?? ''),
              subtitle: Text(m['details']?.toString() ?? ''),
            );
          }),
      ],
    );
  }

  Widget _kv(String label, dynamic value) {
    final text = value?.toString().trim() ?? '';
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 140,
            child: Text(
              label,
              style: TextStyle(
                fontSize: 12,
                color: Colors.grey.shade600,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          Expanded(
            child: Text(
              text.isEmpty ? '—' : text,
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
            ),
          ),
        ],
      ),
    );
  }
}

