import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../models/report_model.dart';
import '../../services/api_services.dart';
import '../../widgets/meeting_history_modal.dart';
import '../../widgets/status_badges.dart';

class AdminMeetingsScreen extends StatefulWidget {
  const AdminMeetingsScreen({super.key});

  @override
  State<AdminMeetingsScreen> createState() => _AdminMeetingsScreenState();
}

class _AdminMeetingsScreenState extends State<AdminMeetingsScreen> {
  int _tab = 0; // 0: Assignments, 1: Create Meeting
  bool _loading = true;
  List<MeetingItem> _meetings = [];
  Map<String, dynamic> _stats = {};
  String _search = '';
  String _statusFilter = 'ALL';

  // Create form
  DateTime _meetingDate = DateTime.now();
  final _organizerCtrl = TextEditingController();
  final _remarksCtrl = TextEditingController();
  List<dynamic> _tree = [];
  String? _selectedState;
  String? _selectedDistrict;
  List<Map<String, dynamic>> _eligibleLeaders = [];
  String? _selectedLeaderId;
  bool _creating = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _organizerCtrl.dispose();
    _remarksCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        ApiServices.getMeetings(search: _search, status: _statusFilter),
        ApiServices.getHierarchyTree(),
      ]);
      final mRes = results[0];
      final hRes = results[1];
      if (mounted) {
        setState(() {
          _meetings = mRes['meetings'] as List<MeetingItem>;
          _stats = (mRes['stats'] as Map<String, dynamic>?) ?? {};
          _tree = (hRes['tree'] as List<dynamic>?) ?? [];
        });
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to load meetings: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _discoverLeaders() async {
    if (_selectedState == null || _selectedDistrict == null) return;
    try {
      final list = await ApiServices.getEligibleLeaders(
        state: _selectedState!,
        district: _selectedDistrict!,
      );
      if (mounted) {
        setState(() {
          _eligibleLeaders = list;
          _selectedLeaderId =
              list.isNotEmpty ? list.first['id'].toString() : null;
        });
      }
    } catch (_) {}
  }

  Future<void> _createMeeting() async {
    if (_organizerCtrl.text.trim().isEmpty ||
        _selectedState == null ||
        _selectedDistrict == null ||
        _selectedLeaderId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please fill all required fields and pick a leader.')),
      );
      return;
    }
    setState(() => _creating = true);
    try {
      await ApiServices.createMeeting(
        meetingDate: DateFormat('yyyy-MM-dd').format(_meetingDate),
        organizerName: _organizerCtrl.text.trim(),
        state: _selectedState!,
        district: _selectedDistrict!,
        leaderId: _selectedLeaderId!,
        remarks: _remarksCtrl.text.trim(),
      );
      _organizerCtrl.clear();
      _remarksCtrl.clear();
      setState(() => _tab = 0);
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Meeting assigned successfully!')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Create failed: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _creating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(14, 10, 14, 6),
          child: SegmentedButton<int>(
            segments: const [
              ButtonSegment(value: 0, label: Text('Assignments')),
              ButtonSegment(value: 1, label: Text('Create Meeting')),
            ],
            selected: {_tab},
            onSelectionChanged: (s) => setState(() => _tab = s.first),
          ),
        ),
        Expanded(
          child: _tab == 1 ? _buildCreateTab() : _buildAssignmentsTab(),
        ),
      ],
    );
  }

  Widget _buildAssignmentsTab() {
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              Chip(label: Text('Total: ${_stats['total'] ?? 0}')),
              Chip(
                  label: Text(
                      'Assigned: ${_stats['assignedToLeaders'] ?? 0}')),
              Chip(
                  label: Text(
                      'Forwarded: ${_stats['forwardedToCoordinators'] ?? 0}')),
              Chip(label: Text('Completed: ${_stats['completed'] ?? 0}')),
            ],
          ),
          const SizedBox(height: 10),
          TextField(
            decoration: const InputDecoration(
              hintText: 'Search organizer, ID, district...',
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
            decoration: const InputDecoration(labelText: 'Status'),
            items: const [
              DropdownMenuItem(value: 'ALL', child: Text('All')),
              DropdownMenuItem(
                  value: 'ASSIGNED_TO_LEADER', child: Text('Assigned')),
              DropdownMenuItem(
                  value: 'SELF_HANDLED_BY_LEADER', child: Text('Self-Handled')),
              DropdownMenuItem(
                  value: 'FORWARDED_TO_COORDINATOR', child: Text('Forwarded')),
              DropdownMenuItem(
                  value: 'IN_PROGRESS', child: Text('In Progress')),
              DropdownMenuItem(value: 'COMPLETED', child: Text('Completed')),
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
            ..._meetings.map((m) => Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    title: Text(m.organizerName,
                        style: const TextStyle(fontWeight: FontWeight.w700)),
                    subtitle: Text(
                      '${m.meetingDate} • ${m.state} / ${m.district}\nAssignee: ${m.currentAssignee?['name'] ?? '—'}',
                    ),
                    trailing: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        MeetingStatusBadge(status: m.status),
                        const SizedBox(height: 4),
                        InkWell(
                          onTap: () => showMeetingHistorySheet(context, m),
                          child: const Text('History',
                              style: TextStyle(
                                  fontSize: 11,
                                  color: Color(0xFF2563EB),
                                  fontWeight: FontWeight.w600)),
                        ),
                      ],
                    ),
                  ),
                )),
        ],
      ),
    );
  }

  Widget _buildCreateTab() {
    final stateNames = _tree.map((s) => s['name'].toString()).toList();
    final stateObj = _selectedState != null
        ? _tree.firstWhere(
            (s) => s['name'].toString() == _selectedState,
            orElse: () => null,
          )
        : null;
    final districts = <String>[];
    if (stateObj != null) {
      for (final z in (stateObj['zones'] as List<dynamic>? ?? [])) {
        for (final d in (z['districts'] as List<dynamic>? ?? [])) {
          districts.add(d['name'].toString());
        }
      }
    }

    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text('Step 1: Meeting Details',
                    style:
                        TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                const SizedBox(height: 10),
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Meeting Date *'),
                  subtitle: Text(DateFormat('yyyy-MM-dd').format(_meetingDate)),
                  trailing: const Icon(Icons.calendar_today),
                  onTap: () async {
                    final d = await showDatePicker(
                      context: context,
                      initialDate: _meetingDate,
                      firstDate: DateTime.now(),
                      lastDate: DateTime(2030),
                    );
                    if (d != null) setState(() => _meetingDate = d);
                  },
                ),
                TextField(
                  controller: _organizerCtrl,
                  decoration:
                      const InputDecoration(labelText: 'Organizer Name *'),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: _selectedState,
                  decoration: const InputDecoration(labelText: 'State *'),
                  items: stateNames
                      .map((s) => DropdownMenuItem(value: s, child: Text(s)))
                      .toList(),
                  onChanged: (v) {
                    setState(() {
                      _selectedState = v;
                      _selectedDistrict = null;
                      _eligibleLeaders = [];
                      _selectedLeaderId = null;
                    });
                  },
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: _selectedDistrict,
                  decoration: const InputDecoration(labelText: 'District *'),
                  items: districts
                      .map((d) => DropdownMenuItem(value: d, child: Text(d)))
                      .toList(),
                  onChanged: (v) {
                    setState(() => _selectedDistrict = v);
                    _discoverLeaders();
                  },
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _remarksCtrl,
                  decoration:
                      const InputDecoration(labelText: 'Remarks (optional)'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text('Step 2: Select Eligible Leader',
                    style:
                        TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                const SizedBox(height: 8),
                if (_eligibleLeaders.isEmpty)
                  const Text(
                      'Select State and District to discover eligible leaders.')
                else
                  RadioGroup<String>(
                    groupValue: _selectedLeaderId,
                    onChanged: (v) => setState(() => _selectedLeaderId = v),
                    child: Column(
                      children: _eligibleLeaders.map((l) {
                        final id = l['id'].toString();
                        return RadioListTile<String>(
                          value: id,
                          title: Text('${l['name']} (${l['role']})'),
                          subtitle: Text(
                            'Active: ${l['activeMeetingsCount'] ?? 0} • ${l['phoneNumber'] ?? ''}',
                          ),
                        );
                      }).toList(),
                    ),
                  ),
                const SizedBox(height: 12),
                ElevatedButton(
                  onPressed: _creating ? null : _createMeeting,
                  child: Text(_creating ? 'Assigning...' : 'Assign Meeting'),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

