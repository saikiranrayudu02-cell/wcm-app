import 'package:flutter/material.dart';
import '../../models/report_model.dart';
import '../../services/api_services.dart';
import '../../widgets/meeting_history_modal.dart';
import '../../widgets/status_badges.dart';
import '../coordinator/report_editor_screen.dart';

class LeaderAssignedMeetingsScreen extends StatefulWidget {
  const LeaderAssignedMeetingsScreen({super.key});

  @override
  State<LeaderAssignedMeetingsScreen> createState() =>
      _LeaderAssignedMeetingsScreenState();
}

class _LeaderAssignedMeetingsScreenState
    extends State<LeaderAssignedMeetingsScreen> {
  bool _loading = true;
  List<MeetingItem> _meetings = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final res = await ApiServices.getMeetings(tab: 'assigned');
      if (mounted) {
        setState(() => _meetings = res['meetings'] as List<MeetingItem>);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to load assigned meetings: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _takeAction(MeetingItem m) async {
    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => _LeaderActionSheet(
        meeting: m,
        onDone: _load,
      ),
    );
  }

  Future<void> _openForm(MeetingItem m) async {
    try {
      String? reportId = m.meetingReportId;
      if (reportId == null || reportId.isEmpty) {
        final res = await ApiServices.startMeetingWorkflow(m.id);
        reportId = res['meetingReportId']?.toString();
      }
      if (reportId != null && mounted) {
        await Navigator.push(
          context,
          MaterialPageRoute(
            builder: (_) => ReportEditorScreen(reportId: reportId!),
          ),
        );
        _load();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error: $e')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: _load,
      child: _loading
          ? const Center(child: CircularProgressIndicator())
          : _meetings.isEmpty
              ? ListView(
                  children: const [
                    Padding(
                      padding: EdgeInsets.all(32),
                      child: Center(child: Text('No assigned meetings yet.')),
                    ),
                  ],
                )
              : ListView.separated(
                  padding: const EdgeInsets.all(14),
                  itemCount: _meetings.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (ctx, i) {
                    final m = _meetings[i];
                    return Card(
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
                                    fontSize: 12,
                                    color: Colors.grey.shade600)),
                            Text('Date: ${m.meetingDate}'),
                            Text('Location: ${m.state} • ${m.district}'),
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
                                if (m.status == 'ASSIGNED_TO_LEADER' ||
                                    m.status == 'ACCEPTED_BY_LEADER')
                                  ElevatedButton(
                                    onPressed: () => _takeAction(m),
                                    child: const Text('Take Action'),
                                  )
                                else if (m.status == 'SELF_HANDLED_BY_LEADER')
                                  ElevatedButton(
                                    onPressed: () => _openForm(m),
                                    child: const Text('Open Form'),
                                  ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
    );
  }
}

class _LeaderActionSheet extends StatefulWidget {
  final MeetingItem meeting;
  final VoidCallback onDone;

  const _LeaderActionSheet({required this.meeting, required this.onDone});

  @override
  State<_LeaderActionSheet> createState() => _LeaderActionSheetState();
}

class _LeaderActionSheetState extends State<_LeaderActionSheet> {
  bool _loadingCoords = true;
  bool _submitting = false;
  List<Map<String, dynamic>> _coordinators = [];
  String? _selectedCoordId;
  final _remarksCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _loadCoordinators();
  }

  @override
  void dispose() {
    _remarksCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadCoordinators() async {
    try {
      final list = await ApiServices.getEligibleCoordinators(widget.meeting.id);
      if (mounted) setState(() => _coordinators = list);
    } catch (_) {}
    if (mounted) setState(() => _loadingCoords = false);
  }

  Future<void> _selfHandle() async {
    setState(() => _submitting = true);
    try {
      await ApiServices.selfHandleMeeting(widget.meeting.id);
      if (mounted) Navigator.pop(context);
      widget.onDone();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _forward() async {
    if (_selectedCoordId == null) return;
    setState(() => _submitting = true);
    try {
      await ApiServices.forwardMeeting(
        widget.meeting.id,
        coordinatorId: _selectedCoordId!,
        remarks: _remarksCtrl.text.trim(),
      );
      if (mounted) Navigator.pop(context);
      widget.onDone();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.72,
      maxChildSize: 0.92,
      builder: (_, scrollCtrl) => ListView(
        controller: scrollCtrl,
        padding: const EdgeInsets.all(18),
        children: [
          const Text(
            'Choose Action',
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 10),
          OutlinedButton.icon(
            onPressed: _submitting ? null : _selfHandle,
            icon: const Icon(Icons.person),
            label: const Text('Option A: Handle Myself'),
          ),
          const SizedBox(height: 14),
          const Text(
            'Option B: Forward to Coordinator',
            style: TextStyle(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 8),
          if (_loadingCoords)
            const Center(child: CircularProgressIndicator())
          else if (_coordinators.isEmpty)
            const Text('No eligible coordinators found.')
          else
            RadioGroup<String>(
              groupValue: _selectedCoordId,
              onChanged: (v) => setState(() => _selectedCoordId = v),
              child: Column(
                children: _coordinators.map((c) {
                  final id = c['id'].toString();
                  return RadioListTile<String>(
                    value: id,
                    title: Text(c['name']?.toString() ?? ''),
                    subtitle: Text(
                      '${c['district'] ?? c['part'] ?? ''} • Active: ${c['activeMeetingsCount'] ?? 0}',
                    ),
                  );
                }).toList(),
              ),
            ),
          const SizedBox(height: 8),
          TextField(
            controller: _remarksCtrl,
            decoration: const InputDecoration(labelText: 'Remarks (optional)'),
          ),
          const SizedBox(height: 12),
          ElevatedButton(
            onPressed:
                (_submitting || _selectedCoordId == null) ? null : _forward,
            child: const Text('Forward to Selected Coordinator'),
          ),
        ],
      ),
    );
  }
}

