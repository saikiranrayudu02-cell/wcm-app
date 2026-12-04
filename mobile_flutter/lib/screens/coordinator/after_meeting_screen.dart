import 'package:flutter/material.dart';
import '../../models/report_model.dart';
import '../../services/api_services.dart';
import '../../widgets/media_widgets.dart';
import '../../widgets/status_badges.dart';
import 'report_editor_screen.dart';

class CoordinatorAfterMeetingScreen extends StatefulWidget {
  const CoordinatorAfterMeetingScreen({super.key});

  @override
  State<CoordinatorAfterMeetingScreen> createState() =>
      _CoordinatorAfterMeetingScreenState();
}

class _CoordinatorAfterMeetingScreenState
    extends State<CoordinatorAfterMeetingScreen> {
  bool _loading = true;
  bool _saving = false;
  List<ReportSummary> _reports = [];
  ReportSummary? _selected;

  String _outcome = 'Very Good';
  String _response = 'Positive & Engaged';
  final _strengthsCtrl = TextEditingController();
  final _challengesCtrl = TextEditingController();
  final _opportunityCtrl = TextEditingController();
  final _coordNameCtrl = TextEditingController();
  final _designationCtrl = TextEditingController();
  final _signatureCtrl = TextEditingController();
  final _subDateCtrl = TextEditingController();
  List<MediaItem> _images = [];
  List<MediaItem> _videos = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _strengthsCtrl.dispose();
    _challengesCtrl.dispose();
    _opportunityCtrl.dispose();
    _coordNameCtrl.dispose();
    _designationCtrl.dispose();
    _signatureCtrl.dispose();
    _subDateCtrl.dispose();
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
    final rep = r.report ?? {};
    _outcome = rep['overallMeetingOutcome']?.toString().isNotEmpty == true
        ? rep['overallMeetingOutcome'].toString()
        : 'Very Good';
    _response = rep['congregationResponse']?.toString().isNotEmpty == true
        ? rep['congregationResponse'].toString()
        : 'Positive & Engaged';
    _strengthsCtrl.text = rep['strengthsObserved']?.toString() ?? '';
    _challengesCtrl.text = rep['challengesObserved']?.toString() ?? '';
    _opportunityCtrl.text = rep['opportunityForWcm']?.toString() ?? '';
    _coordNameCtrl.text =
        rep['coordinatorName']?.toString() ?? r.coordinatorName;
    _designationCtrl.text = rep['designation']?.toString() ?? 'Coordinator';
    _signatureCtrl.text = rep['signature']?.toString() ?? '';
    _subDateCtrl.text = rep['submissionDate']?.toString() ??
        DateTime.now().toIso8601String().split('T').first;

    final rawMedia = rep['media'] as List<dynamic>? ?? [];
    final allMedia = rawMedia
        .map((e) => MediaItem.fromJson(Map<String, dynamic>.from(e)))
        .toList();
    _images =
        allMedia.where((m) => m.mediaType.toUpperCase() != 'VIDEO').toList();
    _videos =
        allMedia.where((m) => m.mediaType.toUpperCase() == 'VIDEO').toList();
  }

  Future<void> _save({required bool submit}) async {
    if (_selected == null) return;
    if (submit) {
      if (_strengthsCtrl.text.trim().isEmpty ||
          _challengesCtrl.text.trim().isEmpty ||
          _opportunityCtrl.text.trim().isEmpty ||
          _coordNameCtrl.text.trim().isEmpty ||
          _designationCtrl.text.trim().isEmpty ||
          _signatureCtrl.text.trim().isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Please fill all required fields (*).')),
        );
        return;
      }
      if (_images.isEmpty || _videos.isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
              content:
                  Text('Please upload at least 1 photo and 1 video before submitting.')),
        );
        return;
      }
    }

    setState(() => _saving = true);
    try {
      await ApiServices.saveAfterMeeting({
        'meetingId': _selected!.id,
        'submit': submit,
        'overallMeetingOutcome': _outcome,
        'congregationResponse': _response,
        'strengthsObserved': _strengthsCtrl.text.trim(),
        'challengesObserved': _challengesCtrl.text.trim(),
        'opportunityForWcm': _opportunityCtrl.text.trim(),
        'coordinatorName': _coordNameCtrl.text.trim(),
        'designation': _designationCtrl.text.trim(),
        'signature': _signatureCtrl.text.trim(),
        'submissionDate': _subDateCtrl.text.trim(),
        'images': _images.map((e) => e.toJson()).toList(),
        'videos': _videos.map((e) => e.toJson()).toList(),
        'media': [..._images, ..._videos].map((e) => e.toJson()).toList(),
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(submit
                ? 'Evaluation submitted!'
                : 'Evaluation draft saved.'),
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

    final isLocked = _selected?.isEvaluationLocked ?? true;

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
                  status: _selected!.verificationStatus, prefix: 'Verify'),
              const SizedBox(width: 8),
              FormStatusBadge(
                  status: _selected!.evaluationStatus, prefix: 'Eval'),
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
                      'After-Meeting Evaluation is locked until Verification Sheet is approved (COMPLETED).',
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
                  DropdownButtonFormField<String>(
                    initialValue: _outcome,
                    decoration:
                        const InputDecoration(labelText: 'Overall Outcome *'),
                    items: const [
                      'Exceptional',
                      'Very Good',
                      'Good',
                      'Satisfactory',
                      'Challenging'
                    ]
                        .map((e) => DropdownMenuItem(value: e, child: Text(e)))
                        .toList(),
                    onChanged: (v) =>
                        setState(() => _outcome = v ?? 'Very Good'),
                  ),
                  const SizedBox(height: 10),
                  DropdownButtonFormField<String>(
                    initialValue: _response,
                    decoration: const InputDecoration(
                        labelText: 'Congregation Response *'),
                    items: const [
                      'Highly Receptive',
                      'Positive & Engaged',
                      'Moderate',
                      'Reserved'
                    ]
                        .map((e) => DropdownMenuItem(value: e, child: Text(e)))
                        .toList(),
                    onChanged: (v) =>
                        setState(() => _response = v ?? 'Positive & Engaged'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _strengthsCtrl,
                    maxLines: 3,
                    decoration:
                        const InputDecoration(labelText: 'Strengths Observed *'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _challengesCtrl,
                    maxLines: 3,
                    decoration: const InputDecoration(
                        labelText: 'Challenges Observed *'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _opportunityCtrl,
                    maxLines: 3,
                    decoration: const InputDecoration(
                        labelText: 'Opportunity for WCM *'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _coordNameCtrl,
                    decoration:
                        const InputDecoration(labelText: 'Coordinator Name *'),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _designationCtrl,
                          decoration:
                              const InputDecoration(labelText: 'Designation *'),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: _subDateCtrl,
                          decoration: const InputDecoration(
                              labelText: 'Submission Date'),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _signatureCtrl,
                    decoration:
                        const InputDecoration(labelText: 'Digital Signature *'),
                  ),
                  const SizedBox(height: 14),
                  MediaUploaderWidget(
                    label: 'Evaluation Photos (min 1)',
                    category: 'EVALUATION_IMAGE',
                    recordId: _selected!.id,
                    maxFiles: 5,
                    items: _images,
                    onChanged: (list) => setState(() => _images = list),
                  ),
                  const SizedBox(height: 14),
                  MediaUploaderWidget(
                    label: 'Evaluation Video (1 required)',
                    category: 'EVALUATION_VIDEO',
                    recordId: _selected!.id,
                    maxFiles: 1,
                    isVideo: true,
                    items: _videos,
                    onChanged: (list) => setState(() => _videos = list),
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
                          child: const Text('Submit Evaluation'),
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

