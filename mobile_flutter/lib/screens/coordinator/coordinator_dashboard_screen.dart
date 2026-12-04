import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../l10n/translations.dart';
import '../../models/report_model.dart';
import '../../providers/app_settings_provider.dart';
import '../../providers/auth_provider.dart';
import '../../services/api_services.dart';
import '../../widgets/calendar_bookings_widget.dart';
import '../../widgets/form_tracking_modal.dart';
import '../../widgets/monthly_summary_widget.dart';
import '../../widgets/status_badges.dart';
import 'report_editor_screen.dart';

class CoordinatorDashboardScreen extends StatefulWidget {
  final VoidCallback? onOpenReceivedMeetings;
  final VoidCallback? onOpenConfirmations;

  const CoordinatorDashboardScreen({
    super.key,
    this.onOpenReceivedMeetings,
    this.onOpenConfirmations,
  });

  @override
  State<CoordinatorDashboardScreen> createState() =>
      _CoordinatorDashboardScreenState();
}

class _CoordinatorDashboardScreenState
    extends State<CoordinatorDashboardScreen> {
  int _tab = 0; // 0: Reports, 1: Calendar, 2: Monthly Summary
  bool _loading = true;
  List<ReportSummary> _reports = [];
  List<NotificationItem> _announcements = [];
  String _search = '';
  String _stageFilter = 'ALL';

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        ApiServices.getReports(),
        ApiServices.getNotifications(),
      ]);
      if (mounted) {
        setState(() {
          _reports = results[0] as List<ReportSummary>;
          _announcements = (results[1] as List<NotificationItem>)
              .take(3)
              .toList();
        });
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to load dashboard: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _createNewReport() async {
    final titleCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('New Outreach Report'),
        content: TextField(
          controller: titleCtrl,
          decoration: const InputDecoration(
            labelText: 'Meeting / Outreach Title (optional)',
            hintText: 'e.g. Vijayawada Revival Meeting',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Create'),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    try {
      final res = await ApiServices.createReport(
        title: titleCtrl.text.trim().isNotEmpty ? titleCtrl.text.trim() : null,
      );
      final id = res['id']?.toString();
      if (id != null && mounted) {
        await Navigator.push(
          context,
          MaterialPageRoute(
            builder: (_) => ReportEditorScreen(reportId: id),
          ),
        );
        _loadData();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error creating report: $e')),
        );
      }
    }
  }

  Future<void> _deleteDraft(ReportSummary r) async {
    final yes = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete Draft'),
        content: Text('Delete report ${r.reportId}? This cannot be undone.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (yes != true) return;
    try {
      await ApiServices.deleteReport(r.id);
      _loadData();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Delete failed: $e')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;
    final lang = context.watch<AppSettingsProvider>().lang;

    final filtered = _reports.where((r) {
      if (_stageFilter != 'ALL' &&
          r.verificationStatus != _stageFilter &&
          r.status != _stageFilter) {
        return false;
      }
      if (_search.isNotEmpty) {
        final q = _search.toLowerCase();
        return r.reportId.toLowerCase().contains(q) ||
            r.title.toLowerCase().contains(q) ||
            (r.location ?? '').toLowerCase().contains(q);
      }
      return true;
    }).toList();

    final approvedCount =
        _reports.where((r) => r.status == 'APPROVED' || r.verificationStatus == 'COMPLETED').length;
    final inReviewCount = _reports.length - approvedCount;

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(14, 10, 14, 6),
          child: SegmentedButton<int>(
            segments: const [
              ButtonSegment(value: 0, label: Text('Reports')),
              ButtonSegment(value: 1, label: Text('Calendar')),
              ButtonSegment(value: 2, label: Text('Summary')),
            ],
            selected: {_tab},
            onSelectionChanged: (s) => setState(() => _tab = s.first),
          ),
        ),
        Expanded(
          child: _tab == 1
              ? const CalendarBookingsWidget(canEdit: true)
              : _tab == 2
                  ? const MonthlySummaryWidget(role: 'COORDINATOR')
                  : RefreshIndicator(
                      onRefresh: _loadData,
                      child: ListView(
                        padding: const EdgeInsets.all(14),
                        children: [
                          Card(
                            child: Padding(
                              padding: const EdgeInsets.all(14),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    '${AppTranslations.t('Welcome', lang)}, ${user?.name ?? 'Coordinator'}',
                                    style: const TextStyle(
                                      fontSize: 18,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  Wrap(
                                    spacing: 8,
                                    runSpacing: 8,
                                    children: [
                                      ElevatedButton.icon(
                                        onPressed: _createNewReport,
                                        icon: const Icon(Icons.add, size: 16),
                                        label: const Text('New Report'),
                                      ),
                                      if (widget.onOpenReceivedMeetings != null)
                                        OutlinedButton.icon(
                                          onPressed:
                                              widget.onOpenReceivedMeetings,
                                          icon: const Icon(Icons.inbox, size: 16),
                                          label: const Text('Received'),
                                        ),
                                      if (widget.onOpenConfirmations != null)
                                        OutlinedButton.icon(
                                          onPressed: widget.onOpenConfirmations,
                                          icon: const Icon(Icons.fact_check,
                                              size: 16),
                                          label: const Text('Confirmations'),
                                        ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          ),
                          const SizedBox(height: 12),
                          Row(
                            children: [
                              Expanded(
                                child: _kpi('Total', '${_reports.length}',
                                    const Color(0xFF2563EB)),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: _kpi('In Review / Draft',
                                    '$inReviewCount', const Color(0xFFD97706)),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: _kpi('Approved', '$approvedCount',
                                    const Color(0xFF059669)),
                              ),
                            ],
                          ),
                          if (_announcements.isNotEmpty) ...[
                            const SizedBox(height: 14),
                            const Text(
                              'Admin Announcements',
                              style: TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 6),
                            ..._announcements.map((a) => Card(
                                  margin: const EdgeInsets.only(bottom: 6),
                                  child: ListTile(
                                    dense: true,
                                    leading: Icon(
                                      a.isRead
                                          ? Icons.campaign_outlined
                                          : Icons.campaign,
                                      color: const Color(0xFF2563EB),
                                    ),
                                    title: Text(a.title,
                                        style: const TextStyle(
                                            fontWeight: FontWeight.w600)),
                                    subtitle: Text(a.message, maxLines: 2),
                                    trailing: !a.isRead
                                        ? TextButton(
                                            onPressed: () async {
                                              await ApiServices
                                                  .markNotificationRead(a.id);
                                              _loadData();
                                            },
                                            child: const Text('Mark read'),
                                          )
                                        : null,
                                  ),
                                )),
                          ],
                          const SizedBox(height: 14),
                          Text(
                            AppTranslations.t(
                                'My Submitted Outreach Reports', lang),
                            style: const TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 8),
                          TextField(
                            decoration: const InputDecoration(
                              hintText: 'Search report ID, title, location...',
                              prefixIcon: Icon(Icons.search, size: 18),
                              isDense: true,
                            ),
                            onChanged: (v) => setState(() => _search = v),
                          ),
                          const SizedBox(height: 8),
                          DropdownButtonFormField<String>(
                            initialValue: _stageFilter,
                            isDense: true,
                            decoration:
                                const InputDecoration(labelText: 'Stage Filter'),
                            items: const [
                              DropdownMenuItem(value: 'ALL', child: Text('All')),
                              DropdownMenuItem(
                                  value: 'PENDING', child: Text('Pending / Draft')),
                              DropdownMenuItem(
                                  value: 'SUBMITTED', child: Text('Submitted')),
                              DropdownMenuItem(
                                  value: 'FORWARDED_TO_STATE',
                                  child: Text('Forwarded to State')),
                              DropdownMenuItem(
                                  value: 'FORWARDED_TO_ADMIN',
                                  child: Text('Forwarded to Admin')),
                              DropdownMenuItem(
                                  value: 'COMPLETED', child: Text('Completed')),
                              DropdownMenuItem(
                                  value: 'REJECTED', child: Text('Rejected')),
                            ],
                            onChanged: (v) =>
                                setState(() => _stageFilter = v ?? 'ALL'),
                          ),
                          const SizedBox(height: 10),
                          if (_loading)
                            const Center(
                              child: Padding(
                                padding: EdgeInsets.all(24),
                                child: CircularProgressIndicator(),
                              ),
                            )
                          else if (filtered.isEmpty)
                            const Card(
                              child: Padding(
                                padding: EdgeInsets.all(24),
                                child: Center(child: Text('No reports found.')),
                              ),
                            )
                          else
                            ...filtered.map((r) => Card(
                                  margin: const EdgeInsets.only(bottom: 10),
                                  child: Padding(
                                    padding: const EdgeInsets.all(12),
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Row(
                                          children: [
                                            Expanded(
                                              child: Text(
                                                '${r.reportId} • ${r.title}',
                                                style: const TextStyle(
                                                    fontWeight: FontWeight.w700),
                                              ),
                                            ),
                                            if (r.rawStatus == 'DRAFT' ||
                                                r.verificationStatus == 'PENDING')
                                              IconButton(
                                                icon: const Icon(
                                                    Icons.delete_outline,
                                                    size: 18,
                                                    color: Colors.red),
                                                onPressed: () => _deleteDraft(r),
                                              ),
                                          ],
                                        ),
                                        if (r.location != null &&
                                            r.location!.isNotEmpty)
                                          Text(
                                            '${r.location} • ${r.meetingDates ?? ''}',
                                            style: TextStyle(
                                              fontSize: 12,
                                              color: Colors.grey.shade600,
                                            ),
                                          ),
                                        const SizedBox(height: 8),
                                        Wrap(
                                          spacing: 6,
                                          runSpacing: 6,
                                          children: [
                                            FormStatusBadge(
                                              status: r.verificationStatus,
                                              prefix: 'Verify',
                                            ),
                                            FormStatusBadge(
                                              status: r.attendanceStatus,
                                              prefix: 'Attend',
                                            ),
                                            FormStatusBadge(
                                              status: r.evaluationStatus,
                                              prefix: 'Eval',
                                            ),
                                          ],
                                        ),
                                        const SizedBox(height: 10),
                                        Row(
                                          mainAxisAlignment:
                                              MainAxisAlignment.end,
                                          children: [
                                            OutlinedButton(
                                              onPressed: () =>
                                                  showFormTrackingModal(
                                                context,
                                                reportId: r.id,
                                                reviewerRole: 'COORDINATOR',
                                                onEditReport: () async {
                                                  await Navigator.push(
                                                    context,
                                                    MaterialPageRoute(
                                                      builder: (_) =>
                                                          ReportEditorScreen(
                                                        reportId: r.id,
                                                      ),
                                                    ),
                                                  );
                                                  _loadData();
                                                },
                                              ),
                                              child: const Text('Track'),
                                            ),
                                            const SizedBox(width: 8),
                                            ElevatedButton(
                                              onPressed: () async {
                                                await Navigator.push(
                                                  context,
                                                  MaterialPageRoute(
                                                    builder: (_) =>
                                                        ReportEditorScreen(
                                                      reportId: r.id,
                                                    ),
                                                  ),
                                                );
                                                _loadData();
                                              },
                                              child: const Text('Edit Forms'),
                                            ),
                                          ],
                                        ),
                                      ],
                                    ),
                                  ),
                                )),
                        ],
                      ),
                    ),
        ),
      ],
    );
  }

  Widget _kpi(String label, String val, Color color) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 10),
        child: Column(
          children: [
            Text(
              val,
              style: TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.w800,
                color: color,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              label,
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 11, color: Colors.grey.shade600),
            ),
          ],
        ),
      ),
    );
  }
}

