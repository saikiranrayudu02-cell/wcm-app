import 'dart:async';
import 'package:flutter/material.dart';
import '../../services/api_services.dart';
import '../../widgets/call_audio_player.dart';
import '../../widgets/status_badges.dart';

class AdminCallingCenterScreen extends StatefulWidget {
  const AdminCallingCenterScreen({super.key});

  @override
  State<AdminCallingCenterScreen> createState() =>
      _AdminCallingCenterScreenState();
}

class _AdminCallingCenterScreenState extends State<AdminCallingCenterScreen> {
  bool _loading = true;
  bool _syncing = false;
  bool _dispatchingCampaign = false;
  List<Map<String, dynamic>> _contacts = [];
  String _search = '';
  String _statusFilter = 'ALL';
  Timer? _pollTimer;

  @override
  void initState() {
    super.initState();
    _load();
    _pollTimer = Timer.periodic(const Duration(seconds: 20), (_) {
      if (mounted) _load(silent: true);
    });
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    super.dispose();
  }

  Future<void> _load({bool silent = false}) async {
    if (!silent) setState(() => _loading = true);
    try {
      final list = await ApiServices.getCompletedVerifications(
        search: _search,
        callStatus: _statusFilter,
      );
      if (mounted) setState(() => _contacts = list);
    } catch (_) {}
    if (mounted && !silent) setState(() => _loading = false);
  }

  Future<void> _syncLogs() async {
    setState(() => _syncing = true);
    try {
      final res = await ApiServices.syncCalls();
      await _load(silent: true);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(res['message']?.toString() ?? 'Synced!')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Sync failed: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _syncing = false);
    }
  }

  Future<void> _dispatchCampaign() async {
    final eligible = _contacts
        .where((c) =>
            c['isCallLocked'] != true && c['isCurrentlyCalling'] != true)
        .toList();
    if (eligible.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No eligible unlocked contacts to call.')),
      );
      return;
    }

    final yes = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Dispatch Bulk Campaign'),
        content: Text(
          'Start AI confirmation calls for ${eligible.length} eligible contacts?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Dispatch All'),
          ),
        ],
      ),
    );
    if (yes != true) return;

    setState(() => _dispatchingCampaign = true);
    int sent = 0;
    for (final c in eligible) {
      try {
        await ApiServices.dispatchCall(c['id'].toString());
        sent++;
      } catch (_) {}
    }
    if (mounted) {
      setState(() => _dispatchingCampaign = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
            content:
                Text('Dispatched $sent of ${eligible.length} campaign calls.')),
      );
      _load(silent: true);
    }
  }

  Future<void> _dispatchOne(Map<String, dynamic> c) async {
    try {
      await ApiServices.dispatchCall(c['id'].toString());
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Call dispatched to ${c['convenerName']}')),
        );
      }
      _load(silent: true);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Dispatch failed: $e')),
        );
      }
    }
  }

  Future<void> _showAttemptDetails(Map<String, dynamic> c) async {
    final latest = c['latestCallAttempt'] as Map<String, dynamic>?;
    if (latest == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No call attempts recorded yet.')),
      );
      return;
    }

    await showModalBottomSheet(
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
            Row(
              children: [
                Expanded(
                  child: Text(
                    c['convenerName']?.toString() ?? 'Call Details',
                    style: const TextStyle(
                        fontSize: 18, fontWeight: FontWeight.w700),
                  ),
                ),
                FormStatusBadge(status: latest['status']?.toString() ?? ''),
              ],
            ),
            const SizedBox(height: 8),
            Text('Destination: ${c['contactNumber'] ?? ''}'),
            Text('Duration: ${latest['durationSeconds'] ?? 0}s'),
            if (latest['id'] != null)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 10),
                child: CallAudioPlayerWidget(
                  attemptIdOrRecordingUrl: latest['id'].toString(),
                ),
              ),
            if (latest['summary'] != null) ...[
              const Text('AI Summary',
                  style: TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 4),
              Text(latest['summary'].toString()),
              const SizedBox(height: 10),
            ],
            if (latest['transcript'] != null) ...[
              const Text('Transcript',
                  style: TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 4),
              Text(latest['transcript'].toString()),
              const SizedBox(height: 12),
            ],
            if (c['isCallLocked'] != true)
              ElevatedButton.icon(
                onPressed: () async {
                  Navigator.pop(ctx);
                  await ApiServices.retryCall(latest['id'].toString());
                  _load(silent: true);
                },
                icon: const Icon(Icons.replay),
                label: const Text('Retry This Call'),
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final lockedCount = _contacts.where((c) => c['isCallLocked'] == true).length;
    final answeredCount =
        _contacts.where((c) => c['isCallCompleted'] == true).length;
    final activeCount =
        _contacts.where((c) => c['isCurrentlyCalling'] == true).length;

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  'AI Voice Calling Center',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
                ),
              ),
              OutlinedButton.icon(
                onPressed: _syncing ? null : _syncLogs,
                icon: _syncing
                    ? const SizedBox(
                        width: 14,
                        height: 14,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.sync, size: 16),
                label: const Text('Sync'),
              ),
              const SizedBox(width: 6),
              ElevatedButton.icon(
                onPressed: _dispatchingCampaign ? null : _dispatchCampaign,
                icon: const Icon(Icons.campaign, size: 16),
                label: Text(_dispatchingCampaign ? 'Sending...' : 'Campaign'),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              Chip(label: Text('Eligible: ${_contacts.length}')),
              Chip(label: Text('Answered: $answeredCount')),
              Chip(label: Text('Active: $activeCount')),
              Chip(label: Text('Locked: $lockedCount')),
            ],
          ),
          const SizedBox(height: 10),
          TextField(
            decoration: const InputDecoration(
              hintText: 'Search contacts...',
              prefixIcon: Icon(Icons.search, size: 18),
              isDense: true,
            ),
            onChanged: (v) {
              _search = v;
              _load();
            },
          ),
          const SizedBox(height: 8),
          DropdownButtonFormField<String>(
            initialValue: _statusFilter,
            isDense: true,
            decoration: const InputDecoration(labelText: 'Call Status'),
            items: const [
              DropdownMenuItem(value: 'ALL', child: Text('All')),
              DropdownMenuItem(value: 'NOT_CALLED', child: Text('Not Called')),
              DropdownMenuItem(value: 'COMPLETED', child: Text('Completed')),
              DropdownMenuItem(
                  value: 'FAILED_OR_BUSY', child: Text('Failed / Busy')),
            ],
            onChanged: (v) {
              _statusFilter = v ?? 'ALL';
              _load();
            },
          ),
          const SizedBox(height: 12),
          if (_loading)
            const Center(child: CircularProgressIndicator())
          else
            ..._contacts.map((c) {
              final latest = c['latestCallAttempt'] as Map<String, dynamic>?;
              final locked = c['isCallLocked'] == true;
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
                              '${c['convenerName']} • ${c['churchMinistryName']}',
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
                        '${c['contactNumber'] ?? ''} • ${c['stateDistrictCity'] ?? ''}',
                        style: TextStyle(
                            fontSize: 12, color: Colors.grey.shade600),
                      ),
                      const SizedBox(height: 8),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.end,
                        children: [
                          if (latest != null)
                            OutlinedButton(
                              onPressed: () => _showAttemptDetails(c),
                              child: const Text('Call Log'),
                            ),
                          const SizedBox(width: 8),
                          ElevatedButton(
                            onPressed: locked ? null : () => _dispatchOne(c),
                            child: Text(locked ? 'Locked' : 'Call'),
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

