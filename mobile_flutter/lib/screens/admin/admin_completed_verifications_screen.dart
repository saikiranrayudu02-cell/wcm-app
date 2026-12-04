import 'package:flutter/material.dart';
import '../../services/api_services.dart';
import '../../widgets/call_audio_player.dart';
import '../../widgets/status_badges.dart';

class AdminCompletedVerificationsScreen extends StatefulWidget {
  const AdminCompletedVerificationsScreen({super.key});

  @override
  State<AdminCompletedVerificationsScreen> createState() =>
      _AdminCompletedVerificationsScreenState();
}

class _AdminCompletedVerificationsScreenState
    extends State<AdminCompletedVerificationsScreen> {
  final _searchCtrl = TextEditingController();
  String _callStatus = 'ALL';
  bool _loading = true;
  List<Map<String, dynamic>> _items = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final list = await ApiServices.getCompletedVerifications(
        search: _searchCtrl.text.trim(),
        callStatus: _callStatus,
      );
      if (mounted) setState(() => _items = list);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to load verifications: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _dispatchCall(Map<String, dynamic> item) async {
    final yes = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Confirm AI Voice Call'),
        content: Text(
          'Dispatch OmniDimension AI Confirmation Call to ${item['convenerName']} (${item['contactNumber']})?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Start Call Now'),
          ),
        ],
      ),
    );
    if (yes != true) return;
    try {
      await ApiServices.dispatchCall(item['id'].toString());
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('AI Voice Call dispatched!')),
        );
        _load();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Dispatch failed: $e')),
        );
      }
    }
  }

  void _showDetails(Map<String, dynamic> item) {
    final latest = item['latestCallAttempt'] as Map<String, dynamic>?;
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.all(18),
        child: ListView(
          shrinkWrap: true,
          children: [
            Text(
              item['convenerName']?.toString() ?? 'Verification',
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 8),
            Text('Church: ${item['churchMinistryName'] ?? '—'}'),
            Text('Phone: ${item['contactNumber'] ?? '—'}'),
            Text('Location: ${item['stateDistrictCity'] ?? '—'}'),
            Text('Dates: ${item['meetingDates'] ?? '—'}'),
            Text('Expected Attendance: ${item['expectedAttendance'] ?? 0}'),
            Text('Session: ${item['meetingSession'] ?? '—'}'),
            Text('Travel: ${item['travelMode'] ?? '—'}'),
            Text('Stay: ${item['stayLocation'] ?? '—'}'),
            if (latest != null) ...[
              const SizedBox(height: 12),
              Text('Latest Call Status: ${latest['status'] ?? ''}'),
              if (latest['id'] != null)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: CallAudioPlayerWidget(
                    attemptIdOrRecordingUrl: latest['id'].toString(),
                  ),
                ),
            ],
            const SizedBox(height: 14),
            if (item['isCallLocked'] != true)
              ElevatedButton.icon(
                onPressed: () {
                  Navigator.pop(ctx);
                  _dispatchCall(item);
                },
                icon: const Icon(Icons.call),
                label: const Text('Dispatch AI Call'),
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final completedCalls =
        _items.where((e) => e['isCallCompleted'] == true).length;
    final inProgress =
        _items.where((e) => e['isCurrentlyCalling'] == true).length;
    final needsCalling =
        _items.where((e) => e['isEligibleForCall'] == true).length;

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              Chip(label: Text('Approved: ${_items.length}')),
              Chip(label: Text('Calls Done: $completedCalls')),
              Chip(label: Text('In Progress: $inProgress')),
              Chip(label: Text('Needs Call: $needsCalling')),
            ],
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _searchCtrl,
            decoration: InputDecoration(
              hintText: 'Search convener, church, phone, report ID...',
              prefixIcon: const Icon(Icons.search),
              suffixIcon: IconButton(
                icon: const Icon(Icons.arrow_forward),
                onPressed: _load,
              ),
            ),
            onSubmitted: (_) => _load(),
          ),
          const SizedBox(height: 8),
          DropdownButtonFormField<String>(
            initialValue: _callStatus,
            isDense: true,
            decoration: const InputDecoration(labelText: 'Call Status'),
            items: const [
              DropdownMenuItem(value: 'ALL', child: Text('All')),
              DropdownMenuItem(value: 'NOT_CALLED', child: Text('Not Called')),
              DropdownMenuItem(value: 'COMPLETED', child: Text('Completed')),
              DropdownMenuItem(value: 'DISPATCHED', child: Text('Dispatched')),
              DropdownMenuItem(
                  value: 'FAILED_OR_BUSY', child: Text('Failed / Busy')),
            ],
            onChanged: (v) {
              _callStatus = v ?? 'ALL';
              _load();
            },
          ),
          const SizedBox(height: 12),
          if (_loading)
            const Center(child: CircularProgressIndicator())
          else
            ..._items.map((item) {
              final latest = item['latestCallAttempt'] as Map<String, dynamic>?;
              final locked = item['isCallLocked'] == true;
              return Card(
                margin: const EdgeInsets.only(bottom: 10),
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              '${item['convenerName']} • ${item['churchMinistryName']}',
                              style:
                                  const TextStyle(fontWeight: FontWeight.w700),
                            ),
                          ),
                          FormStatusBadge(
                            status: latest?['status']?.toString() ??
                                (locked ? 'LOCKED' : 'NOT_CALLED'),
                          ),
                        ],
                      ),
                      Text(
                        '${item['contactNumber'] ?? ''} • ${item['stateDistrictCity'] ?? ''}',
                        style: TextStyle(
                            fontSize: 12, color: Colors.grey.shade600),
                      ),
                      if (latest?['recordingUrl'] != null &&
                          latest?['id'] != null)
                        Padding(
                          padding: const EdgeInsets.only(top: 8),
                          child: CallAudioPlayerWidget(
                            attemptIdOrRecordingUrl: latest!['id'].toString(),
                          ),
                        ),
                      const SizedBox(height: 8),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.end,
                        children: [
                          OutlinedButton(
                            onPressed: () => _showDetails(item),
                            child: const Text('Details'),
                          ),
                          const SizedBox(width: 8),
                          ElevatedButton(
                            onPressed: locked
                                ? null
                                : () => _dispatchCall(item),
                            child: Text(locked ? 'Locked' : 'AI Call'),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              );
            }),
        ],
      ),
    );
  }
}

