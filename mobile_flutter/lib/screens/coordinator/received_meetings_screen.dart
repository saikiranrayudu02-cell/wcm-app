import 'package:flutter/material.dart';
import '../../models/report_model.dart';
import '../../services/api_services.dart';
import '../../widgets/meeting_history_modal.dart';
import '../../widgets/status_badges.dart';
import 'report_editor_screen.dart';

class ReceivedMeetingsScreen extends StatefulWidget {
  const ReceivedMeetingsScreen({super.key});

  @override
  State<ReceivedMeetingsScreen> createState() => _ReceivedMeetingsScreenState();
}

class _ReceivedMeetingsScreenState extends State<ReceivedMeetingsScreen> {
  bool _loading = true;
  List<MeetingItem> _meetings = [];
  String? _startingId;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final res = await ApiServices.getMeetings(tab: 'received');
      if (mounted) {
        setState(() => _meetings = res['meetings'] as List<MeetingItem>);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to load received meetings: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _startOrOpen(MeetingItem m) async {
    if (m.meetingReportId != null && m.meetingReportId!.isNotEmpty) {
      await Navigator.push(
        context,
        MaterialPageRoute(
          builder: (_) => ReportEditorScreen(reportId: m.meetingReportId!),
        ),
      );
      _load();
      return;
    }

    setState(() => _startingId = m.id);
    try {
      final res = await ApiServices.startMeetingWorkflow(m.id);
      final reportId = res['meetingReportId']?.toString();
      if (reportId != null && mounted) {
        await Navigator.push(
          context,
          MaterialPageRoute(
            builder: (_) => ReportEditorScreen(reportId: reportId),
          ),
        );
        _load();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not start workflow: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _startingId = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          Card(
            color: const Color(0xFFEFF6FF),
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Row(
                children: [
                  const Icon(Icons.info_outline, color: Color(0xFF2563EB)),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      'Meetings forwarded to you by Leaders appear here. Tap "Start Meeting" to open the Verification Form.',
                      style: TextStyle(
                        fontSize: 12,
                        color: Colors.blue.shade900,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          if (_loading)
            const Center(
              child: Padding(
                padding: EdgeInsets.all(32),
                child: CircularProgressIndicator(),
              ),
            )
          else if (_meetings.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(32),
                child: Center(child: Text('No received meetings yet.')),
              ),
            )
          else
            ..._meetings.map((m) => Card(
                  margin: const EdgeInsets.only(bottom: 10),
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                m.organizerName,
                                style: const TextStyle(
                                  fontWeight: FontWeight.w700,
                                  fontSize: 16,
                                ),
                              ),
                            ),
                            MeetingStatusBadge(status: m.status),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text('Ref: ${m.referenceCode ?? m.id}',
                            style: TextStyle(
                                fontSize: 12, color: Colors.grey.shade600)),
                        Text('Date: ${m.meetingDate}'),
                        Text('Territory: ${m.state} • ${m.district}'),
                        if (m.originalLeader != null)
                          Text(
                            'Forwarded By: ${m.originalLeader!['name'] ?? ''}',
                            style: const TextStyle(fontSize: 12),
                          ),
                        const SizedBox(height: 10),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.end,
                          children: [
                            OutlinedButton.icon(
                              onPressed: () =>
                                  showMeetingHistorySheet(context, m),
                              icon: const Icon(Icons.history, size: 16),
                              label: const Text('History'),
                            ),
                            const SizedBox(width: 8),
                            ElevatedButton(
                              onPressed: _startingId == m.id
                                  ? null
                                  : () => _startOrOpen(m),
                              child: Text(
                                m.meetingReportId != null
                                    ? 'Open Verification'
                                    : 'Start Meeting',
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                )),
        ],
      ),
    );
  }
}

