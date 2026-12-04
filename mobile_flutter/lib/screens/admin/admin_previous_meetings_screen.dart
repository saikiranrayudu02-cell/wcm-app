import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../models/report_model.dart';
import '../../services/api_services.dart';
import '../../widgets/media_widgets.dart';
import '../../widgets/status_badges.dart';
import '../coordinator/report_editor_screen.dart';

class AdminPreviousMeetingsScreen extends StatefulWidget {
  const AdminPreviousMeetingsScreen({super.key});

  @override
  State<AdminPreviousMeetingsScreen> createState() =>
      _AdminPreviousMeetingsScreenState();
}

class _AdminPreviousMeetingsScreenState
    extends State<AdminPreviousMeetingsScreen> {
  final _searchCtrl = TextEditingController();
  bool _loading = true;
  List<Map<String, dynamic>> _persons = [];
  Map<String, dynamic>? _selectedDetail;
  bool _loadingDetail = false;

  @override
  void initState() {
    super.initState();
    _loadPersons();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadPersons() async {
    setState(() => _loading = true);
    try {
      final list = await ApiServices.searchPersons(
        search: _searchCtrl.text.trim(),
        limit: 30,
      );
      if (mounted) {
        setState(() => _persons = list);
        if (list.isNotEmpty && _selectedDetail == null) {
          _selectPerson(list.first['id'].toString());
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to load persons: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _selectPerson(String id) async {
    setState(() => _loadingDetail = true);
    try {
      final detail = await ApiServices.getPersonDetail(id);
      if (mounted) setState(() => _selectedDetail = detail);
    } catch (_) {}
    if (mounted) setState(() => _loadingDetail = false);
  }

  Future<void> _editPerson(Map<String, dynamic> p) async {
    final nameCtrl = TextEditingController(text: p['name']?.toString() ?? '');
    final phoneCtrl =
        TextEditingController(text: p['phoneNumber']?.toString() ?? '');
    final notesCtrl = TextEditingController(text: p['notes']?.toString() ?? '');

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Edit Person Details'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: nameCtrl,
              decoration: const InputDecoration(labelText: 'Person Name *'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: phoneCtrl,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(labelText: 'Phone Number'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: notesCtrl,
              maxLines: 3,
              decoration: const InputDecoration(labelText: 'Notes'),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () async {
              if (nameCtrl.text.trim().isEmpty) return;
              await ApiServices.updatePerson(p['id'].toString(), {
                'name': nameCtrl.text.trim(),
                'phoneNumber': phoneCtrl.text.trim(),
                'notes': notesCtrl.text.trim(),
              });
              if (ctx.mounted) Navigator.pop(ctx, true);
            },
            child: const Text('Save Changes'),
          ),
        ],
      ),
    );
    if (ok == true) _selectPerson(p['id'].toString());
  }

  Future<void> _openFullMeetingHistory(String meetingIdOrReportId) async {
    try {
      final m = await ApiServices.getFullMeetingHistory(meetingIdOrReportId);
      if (!mounted) return;
      await showModalBottomSheet(
        context: context,
        isScrollControlled: true,
        useSafeArea: true,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
        ),
        builder: (ctx) => _FullMeetingHistorySheet(meeting: m),
      );
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not load full history: $e')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final person = _selectedDetail?['person'] as Map<String, dynamic>?;
    final stats = _selectedDetail?['stats'] as Map<String, dynamic>? ?? {};
    final meetings = _selectedDetail?['meetings'] as List<dynamic>? ?? [];

    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        TextField(
          controller: _searchCtrl,
          decoration: InputDecoration(
            hintText: 'Search person by name, phone, or ID...',
            prefixIcon: const Icon(Icons.search),
            suffixIcon: IconButton(
              icon: const Icon(Icons.arrow_forward),
              onPressed: _loadPersons,
            ),
          ),
          onSubmitted: (_) => _loadPersons(),
        ),
        const SizedBox(height: 10),
        if (_loading)
          const Center(child: CircularProgressIndicator())
        else if (_persons.isNotEmpty)
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: _persons.map((p) {
                final selected = person?['id'] == p['id'];
                return Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(
                        '${p['name']} (${p['totalMeetings'] ?? 0})'),
                    selected: selected,
                    onSelected: (_) => _selectPerson(p['id'].toString()),
                  ),
                );
              }).toList(),
            ),
          ),
        const SizedBox(height: 14),
        if (_loadingDetail)
          const Center(child: CircularProgressIndicator())
        else if (person != null) ...[
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      CircleAvatar(
                        child: Text(
                          (person['name']?.toString() ?? 'P')[0].toUpperCase(),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              person['name']?.toString() ?? '',
                              style: const TextStyle(
                                fontSize: 17,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            if (person['phoneNumber'] != null)
                              InkWell(
                                onTap: () => launchUrl(
                                  Uri.parse('tel:${person['phoneNumber']}'),
                                ),
                                child: Text(
                                  person['phoneNumber'].toString(),
                                  style: const TextStyle(
                                      color: Color(0xFF2563EB)),
                                ),
                              ),
                          ],
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.edit),
                        onPressed: () => _editPerson(person),
                      ),
                    ],
                  ),
                  if (person['notes'] != null &&
                      person['notes'].toString().isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: Text('Notes: ${person['notes']}'),
                    ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    children: [
                      Chip(
                          label: Text(
                              'Arranged: ${stats['totalMeetings'] ?? 0}')),
                      Chip(
                          label: Text(
                              'Completed: ${stats['completedMeetings'] ?? 0}')),
                      Chip(
                          label: Text(
                              'Upcoming: ${stats['upcomingMeetings'] ?? 0}')),
                      Chip(
                          label: Text(
                              'On Hold: ${stats['onHoldMeetings'] ?? 0}')),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          Text('All Meetings (${meetings.length})',
              style:
                  const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          ...meetings.map((raw) {
            final m = Map<String, dynamic>.from(raw as Map);
            final id = m['id']?.toString() ?? m['reportId']?.toString() ?? '';
            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ListTile(
                onTap: () => _openFullMeetingHistory(id),
                title: Text(
                  '${m['reportId'] ?? ''} • ${m['churchMinistryName'] ?? m['convenerName'] ?? ''}',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                subtitle: Text(
                  '${m['meetingDates'] ?? ''} • ${m['meetingCity'] ?? ''}\nSession: ${m['meetingSession'] ?? ''}',
                ),
                trailing: FormStatusBadge(
                  status: m['bookingStatus']?.toString() ??
                      m['verificationStatus']?.toString() ??
                      'PENDING',
                ),
              ),
            );
          }),
        ],
      ],
    );
  }
}

class _FullMeetingHistorySheet extends StatelessWidget {
  final Map<String, dynamic> meeting;
  const _FullMeetingHistorySheet({required this.meeting});

  @override
  Widget build(BuildContext context) {
    final v = meeting['verificationSheet'] as Map<String, dynamic>? ?? {};
    final a = meeting['attendanceRecord'] as Map<String, dynamic>? ?? {};
    final r = meeting['afterMeetingReport'] as Map<String, dynamic>? ?? {};

    final vMedia = ((v['media'] as List<dynamic>?) ?? [])
        .map((e) => MediaItem.fromJson(Map<String, dynamic>.from(e)))
        .toList();
    final rMedia = ((r['media'] as List<dynamic>?) ?? [])
        .map((e) => MediaItem.fromJson(Map<String, dynamic>.from(e)))
        .toList();

    return DefaultTabController(
      length: 3,
      child: DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.85,
        maxChildSize: 0.95,
        builder: (_, ctrl) => Column(
          children: [
            const SizedBox(height: 8),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      '${meeting['reportId'] ?? ''} Full History',
                      style: const TextStyle(
                          fontSize: 16, fontWeight: FontWeight.w700),
                    ),
                  ),
                  TextButton(
                    onPressed: () {
                      Navigator.pop(context);
                      Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => ReportEditorScreen(
                            reportId: meeting['id'].toString(),
                          ),
                        ),
                      );
                    },
                    child: const Text('Open Editor'),
                  ),
                ],
              ),
            ),
            const TabBar(
              tabs: [
                Tab(text: 'A. Verification'),
                Tab(text: 'B. Attendance'),
                Tab(text: 'C. Evaluation'),
              ],
            ),
            Expanded(
              child: TabBarView(
                children: [
                  ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      Text('Convener: ${v['convenerName'] ?? '—'}'),
                      Text('Church: ${v['churchMinistryName'] ?? '—'}'),
                      Text('Location: ${v['stateDistrictCity'] ?? '—'}'),
                      Text('Dates: ${v['meetingDates'] ?? '—'}'),
                      Text('Travel: ${v['travelMode'] ?? '—'}'),
                      Text('Stay: ${v['stayLocation'] ?? '—'}'),
                      const SizedBox(height: 12),
                      MediaViewerWidget(items: vMedia),
                    ],
                  ),
                  ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      Text('Date: ${a['date'] ?? '—'}'),
                      Text('Location: ${a['location'] ?? '—'}'),
                      Text('Members Attended: ${a['membersAttended'] ?? 0}'),
                      Text('Pastors Attended: ${a['pastorsAttended'] ?? 0}'),
                      Text('Remarks: ${a['remarks'] ?? '—'}'),
                    ],
                  ),
                  ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      Text('Outcome: ${r['overallMeetingOutcome'] ?? '—'}'),
                      Text('Response: ${r['congregationResponse'] ?? '—'}'),
                      Text('Strengths: ${r['strengthsObserved'] ?? '—'}'),
                      Text('Challenges: ${r['challengesObserved'] ?? '—'}'),
                      const SizedBox(height: 12),
                      MediaViewerWidget(items: rMedia),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

