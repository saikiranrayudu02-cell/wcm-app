import 'package:flutter/material.dart';
import '../../models/report_model.dart';
import '../../services/api_services.dart';
import '../../widgets/status_badges.dart';
import 'report_editor_screen.dart';

class CoordinatorAttendanceScreen extends StatefulWidget {
  const CoordinatorAttendanceScreen({super.key});

  @override
  State<CoordinatorAttendanceScreen> createState() =>
      _CoordinatorAttendanceScreenState();
}

class _CoordinatorAttendanceScreenState
    extends State<CoordinatorAttendanceScreen> {
  bool _loading = true;
  bool _saving = false;
  List<ReportSummary> _reports = [];
  ReportSummary? _selected;

  final _dateCtrl = TextEditingController();
  final _locCtrl = TextEditingController();
  final _execCtrl = TextEditingController();
  final _coordCtrl = TextEditingController();
  final _membersCtrl = TextEditingController();
  final _pastorsCtrl = TextEditingController();
  final _remarksCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _dateCtrl.dispose();
    _locCtrl.dispose();
    _execCtrl.dispose();
    _coordCtrl.dispose();
    _membersCtrl.dispose();
    _pastorsCtrl.dispose();
    _remarksCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final list = await ApiServices.getReports();
      if (mounted) {
        setState(() {
          _reports = list;
          if (list.isNotEmpty) {
            _selectReport(list.first);
          }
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

  void _selectReport(ReportSummary r) {
    _selected = r;
    final a = r.attendance ?? {};
    _dateCtrl.text = a['date']?.toString() ?? r.meetingDates ?? '';
    _locCtrl.text = a['location']?.toString() ?? r.location ?? '';
    _execCtrl.text = a['fieldExecuter']?.toString() ?? '';
    _coordCtrl.text = a['coordinator']?.toString() ?? r.coordinatorName;
    _membersCtrl.text = (a['membersAttended'] ?? '').toString();
    _pastorsCtrl.text = (a['pastorsAttended'] ?? '').toString();
    _remarksCtrl.text = a['remarks']?.toString() ?? '';
  }

  Future<void> _save({required bool submit}) async {
    if (_selected == null) return;
    if (submit &&
        (_dateCtrl.text.trim().isEmpty ||
            _locCtrl.text.trim().isEmpty ||
            _execCtrl.text.trim().isEmpty ||
            _coordCtrl.text.trim().isEmpty ||
            _remarksCtrl.text.trim().isEmpty)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please fill all required fields (*).')),
      );
      return;
    }

    setState(() => _saving = true);
    try {
      await ApiServices.saveAttendance({
        'meetingId': _selected!.id,
        'submit': submit,
        'date': _dateCtrl.text.trim(),
        'location': _locCtrl.text.trim(),
        'fieldExecuter': _execCtrl.text.trim(),
        'coordinator': _coordCtrl.text.trim(),
        'membersAttended': int.tryParse(_membersCtrl.text.trim()) ?? 0,
        'pastorsAttended': int.tryParse(_pastorsCtrl.text.trim()) ?? 0,
        'remarks': _remarksCtrl.text.trim(),
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              submit ? 'Attendance submitted!' : 'Attendance draft saved.',
            ),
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
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_reports.isEmpty) {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(24),
          child: Text('No meetings found. Submit a Verification Sheet first.'),
        ),
      );
    }

    final isLocked = _selected?.isAttendanceLocked ?? true;

    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        DropdownButtonFormField<String>(
          initialValue: _selected?.id,
          decoration: const InputDecoration(labelText: 'Select Meeting'),
          items: _reports
              .map((r) => DropdownMenuItem(
                    value: r.id,
                    child: Text('${r.reportId} • ${r.title}',
                        overflow: TextOverflow.ellipsis),
                  ))
              .toList(),
          onChanged: (id) {
            final found = _reports.firstWhere((r) => r.id == id);
            setState(() => _selectReport(found));
          },
        ),
        const SizedBox(height: 10),
        if (_selected != null)
          Row(
            children: [
              FormStatusBadge(
                status: _selected!.verificationStatus,
                prefix: 'Verification',
              ),
              const SizedBox(width: 8),
              FormStatusBadge(
                status: _selected!.attendanceStatus,
                prefix: 'Attendance',
              ),
              const Spacer(),
              TextButton(
                onPressed: () => Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (_) =>
                        ReportEditorScreen(reportId: _selected!.id),
                  ),
                ),
                child: const Text('All 3 Forms'),
              ),
            ],
          ),
        const SizedBox(height: 12),
        if (isLocked)
          Card(
            color: const Color(0xFFFEF3C7),
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Row(
                children: [
                  const Icon(Icons.lock, color: Color(0xFF92400E)),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      'Attendance Form is locked until the Verification Sheet is approved (COMPLETED).',
                      style: TextStyle(color: Colors.amber.shade900),
                    ),
                  ),
                ],
              ),
            ),
          )
        else
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  TextField(
                    controller: _dateCtrl,
                    decoration: const InputDecoration(labelText: 'Date *'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _locCtrl,
                    decoration: const InputDecoration(labelText: 'Location *'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _execCtrl,
                    decoration:
                        const InputDecoration(labelText: 'Field Executer *'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _coordCtrl,
                    decoration:
                        const InputDecoration(labelText: 'Coordinator Name *'),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _membersCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(
                              labelText: 'Members Attended'),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: _pastorsCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(
                              labelText: 'Pastors Attended'),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _remarksCtrl,
                    maxLines: 3,
                    decoration: const InputDecoration(labelText: 'Remarks *'),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton(
                          onPressed:
                              _saving ? null : () => _save(submit: false),
                          child: const Text('Save Draft'),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: ElevatedButton(
                          onPressed:
                              _saving ? null : () => _save(submit: true),
                          child: const Text('Submit Attendance'),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

