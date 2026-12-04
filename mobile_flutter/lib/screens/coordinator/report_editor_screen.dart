import 'package:flutter/material.dart';
import '../../models/report_model.dart';
import '../../services/api_services.dart';
import '../../widgets/media_widgets.dart';
import '../../widgets/status_badges.dart';

class ReportEditorScreen extends StatefulWidget {
  final String reportId;
  const ReportEditorScreen({super.key, required this.reportId});

  @override
  State<ReportEditorScreen> createState() => _ReportEditorScreenState();
}

class _ReportEditorScreenState extends State<ReportEditorScreen>
    with SingleTickerProviderStateMixin {
  late TabController _tabCtrl;
  bool _loading = true;
  bool _saving = false;
  ReportSummary? _report;

  // Verification controllers
  final _convenerCtrl = TextEditingController();
  final _churchCtrl = TextEditingController();
  final _locCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _datesCtrl = TextEditingController();
  final _daysCtrl = TextEditingController();
  final _expectedCtrl = TextEditingController();
  String _session = 'Morning';
  String _travelMode = 'Car';
  final _stayCtrl = TextEditingController();
  final _arrangedByCtrl = TextEditingController();
  List<MediaItem> _vImages = [];

  // Attendance controllers
  final _attDateCtrl = TextEditingController();
  final _attLocCtrl = TextEditingController();
  final _attExecCtrl = TextEditingController();
  final _attCoordCtrl = TextEditingController();
  final _attMembersCtrl = TextEditingController();
  final _attPastorsCtrl = TextEditingController();
  final _attRemarksCtrl = TextEditingController();

  // Evaluation controllers
  String _outcome = 'Very Good';
  String _response = 'Positive & Engaged';
  String _continueFellowship = 'Yes, Highly Interested';
  final _wcmFollowersCtrl = TextEditingController();
  String _influence = 'Medium';
  String _network = 'Moderate';
  List<String> _opportunities = [];
  final _strengthsCtrl = TextEditingController();
  final _challengesCtrl = TextEditingController();
  final _opportunityCtrl = TextEditingController();
  final _evalCoordCtrl = TextEditingController();
  final _evalDesigCtrl = TextEditingController();
  final _evalSigCtrl = TextEditingController();
  List<MediaItem> _eImages = [];
  List<MediaItem> _eVideos = [];

  static const _opportunityOptions = [
    'Monthly Meeting',
    'Youth Meeting',
    'Women Meeting',
    'Pastor Meeting',
    'Couple Meeting',
    'Kids Meeting',
    'Fasting Prayer',
    'Vigil Prayer',
    'Special Event',
  ];

  @override
  void initState() {
    super.initState();
    _tabCtrl = TabController(length: 3, vsync: this);
    _load();
  }

  @override
  void dispose() {
    _tabCtrl.dispose();
    _convenerCtrl.dispose();
    _churchCtrl.dispose();
    _locCtrl.dispose();
    _phoneCtrl.dispose();
    _datesCtrl.dispose();
    _daysCtrl.dispose();
    _expectedCtrl.dispose();
    _stayCtrl.dispose();
    _arrangedByCtrl.dispose();
    _attDateCtrl.dispose();
    _attLocCtrl.dispose();
    _attExecCtrl.dispose();
    _attCoordCtrl.dispose();
    _attMembersCtrl.dispose();
    _attPastorsCtrl.dispose();
    _attRemarksCtrl.dispose();
    _wcmFollowersCtrl.dispose();
    _strengthsCtrl.dispose();
    _challengesCtrl.dispose();
    _opportunityCtrl.dispose();
    _evalCoordCtrl.dispose();
    _evalDesigCtrl.dispose();
    _evalSigCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final r = await ApiServices.getReportDetail(widget.reportId);
      _report = r;
      final v = r.verification ?? {};
      _convenerCtrl.text = v['convenerName']?.toString() ?? '';
      _churchCtrl.text = v['churchMinistryName']?.toString() ?? '';
      _locCtrl.text = v['stateDistrictCity']?.toString() ?? '';
      _phoneCtrl.text = v['contactNumber']?.toString() ?? '';
      _datesCtrl.text = v['meetingDates']?.toString() ?? '';
      _daysCtrl.text = (v['numberOfDays'] ?? 1).toString();
      _expectedCtrl.text = (v['expectedAttendance'] ?? 100).toString();
      _session = v['meetingSession']?.toString().isNotEmpty == true
          ? v['meetingSession'].toString()
          : 'Morning';
      _travelMode = v['travelMode']?.toString().isNotEmpty == true
          ? v['travelMode'].toString()
          : 'Car';
      _stayCtrl.text = v['stayLocation']?.toString() ?? '';
      _arrangedByCtrl.text = v['arrangedByName']?.toString() ?? '';
      _vImages = ((v['media'] as List<dynamic>?) ?? [])
          .map((e) => MediaItem.fromJson(Map<String, dynamic>.from(e)))
          .toList();

      final a = r.attendance ?? {};
      _attDateCtrl.text = a['date']?.toString() ?? '';
      _attLocCtrl.text = a['location']?.toString() ?? '';
      _attExecCtrl.text = a['fieldExecuter']?.toString() ?? '';
      _attCoordCtrl.text = a['coordinator']?.toString() ?? r.coordinatorName;
      _attMembersCtrl.text = (a['membersAttended'] ?? '').toString();
      _attPastorsCtrl.text = (a['pastorsAttended'] ?? '').toString();
      _attRemarksCtrl.text = a['remarks']?.toString() ?? '';

      final rep = r.report ?? {};
      _outcome = rep['overallMeetingOutcome']?.toString().isNotEmpty == true
          ? rep['overallMeetingOutcome'].toString()
          : 'Very Good';
      _response = rep['congregationResponse']?.toString().isNotEmpty == true
          ? rep['congregationResponse'].toString()
          : 'Positive & Engaged';
      _continueFellowship =
          rep['continueFellowship']?.toString().isNotEmpty == true
              ? rep['continueFellowship'].toString()
              : 'Yes, Highly Interested';
      _wcmFollowersCtrl.text =
          (rep['followingWcmMembersCount'] ?? '').toString();
      _influence = rep['localChurchInfluence']?.toString().isNotEmpty == true
          ? rep['localChurchInfluence'].toString()
          : 'Medium';
      _network = rep['networkOfPastors']?.toString().isNotEmpty == true
          ? rep['networkOfPastors'].toString()
          : 'Moderate';
      _opportunities = ((rep['futureOpportunities'] as List<dynamic>?) ?? [])
          .map((e) => e.toString())
          .toList();
      _strengthsCtrl.text = rep['strengthsObserved']?.toString() ?? '';
      _challengesCtrl.text = rep['challengesObserved']?.toString() ?? '';
      _opportunityCtrl.text = rep['opportunityForWcm']?.toString() ?? '';
      _evalCoordCtrl.text =
          rep['coordinatorName']?.toString() ?? r.coordinatorName;
      _evalDesigCtrl.text = rep['designation']?.toString() ?? 'Coordinator';
      _evalSigCtrl.text = rep['signature']?.toString() ?? '';
      final eAll = ((rep['media'] as List<dynamic>?) ?? [])
          .map((e) => MediaItem.fromJson(Map<String, dynamic>.from(e)))
          .toList();
      _eImages =
          eAll.where((m) => m.mediaType.toUpperCase() != 'VIDEO').toList();
      _eVideos =
          eAll.where((m) => m.mediaType.toUpperCase() == 'VIDEO').toList();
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

  Map<String, dynamic> _buildPutPayload() {
    return {
      'verification': {
        'convenerName': _convenerCtrl.text.trim(),
        'churchMinistryName': _churchCtrl.text.trim(),
        'stateDistrictCity': _locCtrl.text.trim(),
        'contactNumber': _phoneCtrl.text.trim(),
        'meetingDates': _datesCtrl.text.trim(),
        'numberOfDays': int.tryParse(_daysCtrl.text.trim()) ?? 1,
        'expectedAttendance': int.tryParse(_expectedCtrl.text.trim()) ?? 1,
        'meetingSession': _session,
        'travelMode': _travelMode,
        'stayLocation': _stayCtrl.text.trim(),
        'arrangedByName': _arrangedByCtrl.text.trim(),
        'images': _vImages.map((e) => e.toJson()).toList(),
        'media': _vImages.map((e) => e.toJson()).toList(),
      },
      if (!(_report?.isAttendanceLocked ?? true))
        'attendance': {
          'date': _attDateCtrl.text.trim(),
          'location': _attLocCtrl.text.trim(),
          'fieldExecuter': _attExecCtrl.text.trim(),
          'coordinator': _attCoordCtrl.text.trim(),
          'membersAttended': int.tryParse(_attMembersCtrl.text.trim()) ?? 0,
          'pastorsAttended': int.tryParse(_attPastorsCtrl.text.trim()) ?? 0,
          'remarks': _attRemarksCtrl.text.trim(),
        },
      if (!(_report?.isEvaluationLocked ?? true))
        'report': {
          'overallMeetingOutcome': _outcome,
          'congregationResponse': _response,
          'continueFellowship': _continueFellowship,
          'followingWcmMembersCount':
              int.tryParse(_wcmFollowersCtrl.text.trim()) ?? 0,
          'localChurchInfluence': _influence,
          'networkOfPastors': _network,
          'futureOpportunities': _opportunities,
          'strengthsObserved': _strengthsCtrl.text.trim(),
          'challengesObserved': _challengesCtrl.text.trim(),
          'opportunityForWcm': _opportunityCtrl.text.trim(),
          'coordinatorName': _evalCoordCtrl.text.trim(),
          'designation': _evalDesigCtrl.text.trim(),
          'signature': _evalSigCtrl.text.trim(),
          'images': _eImages.map((e) => e.toJson()).toList(),
          'videos': _eVideos.map((e) => e.toJson()).toList(),
          'media': [..._eImages, ..._eVideos].map((e) => e.toJson()).toList(),
        },
    };
  }

  Future<void> _saveDraft() async {
    setState(() => _saving = true);
    try {
      await ApiServices.updateReport(widget.reportId, _buildPutPayload());
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Draft saved successfully.')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Save failed: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _submitForm(String formType) async {
    setState(() => _saving = true);
    try {
      await ApiServices.updateReport(widget.reportId, _buildPutPayload());
      await ApiServices.submitReport(widget.reportId, formType: formType);
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('$formType submitted successfully!')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Submit failed: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _submitBothFormsTogether() async {
    setState(() => _saving = true);
    try {
      await ApiServices.updateReport(widget.reportId, _buildPutPayload());
      await ApiServices.submitReport(widget.reportId, formType: 'ATTENDANCE');
      await ApiServices.submitReport(widget.reportId, formType: 'EVALUATION');
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Both Attendance & Evaluation submitted together!'),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Combined submit failed: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(_report?.reportId ?? 'Edit Report'),
        bottom: TabBar(
          controller: _tabCtrl,
          tabs: const [
            Tab(text: '1. Verification'),
            Tab(text: '2. Attendance'),
            Tab(text: '3. Evaluation'),
          ],
        ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : TabBarView(
              controller: _tabCtrl,
              children: [
                _buildVerification(),
                _buildAttendance(),
                _buildEvaluation(),
              ],
            ),
    );
  }

  Widget _buildVerification() {
    final status = _report?.verificationStatus ?? 'PENDING';
    final readOnly =
        status != 'PENDING' && status != 'REJECTED' && status != 'REQUEST_CHANGES';

    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        Row(
          children: [
            const Text('Status: ', style: TextStyle(fontWeight: FontWeight.w600)),
            FormStatusBadge(status: status),
          ],
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _convenerCtrl,
          enabled: !readOnly,
          decoration: const InputDecoration(labelText: 'Convener Name *'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _churchCtrl,
          enabled: !readOnly,
          decoration:
              const InputDecoration(labelText: 'Church / Ministry Name *'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _locCtrl,
          enabled: !readOnly,
          decoration:
              const InputDecoration(labelText: 'State / District / City *'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _phoneCtrl,
          enabled: !readOnly,
          decoration: const InputDecoration(labelText: 'Contact Number *'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _datesCtrl,
          enabled: !readOnly,
          decoration: const InputDecoration(labelText: 'Meeting Dates *'),
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _daysCtrl,
                enabled: !readOnly,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Days *'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: TextField(
                controller: _expectedCtrl,
                enabled: !readOnly,
                keyboardType: TextInputType.number,
                decoration:
                    const InputDecoration(labelText: 'Expected Attendance *'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _stayCtrl,
          enabled: !readOnly,
          decoration: const InputDecoration(labelText: 'Stay Location'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _arrangedByCtrl,
          enabled: !readOnly,
          decoration: const InputDecoration(labelText: 'Arranged By'),
        ),
        const SizedBox(height: 14),
        MediaUploaderWidget(
          label: 'Verification Photos (1–5)',
          category: 'VERIFICATION_IMAGE',
          recordId: widget.reportId,
          maxFiles: 5,
          readOnly: readOnly,
          items: _vImages,
          onChanged: (l) => setState(() => _vImages = l),
        ),
        if (!readOnly) ...[
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: _saving ? null : _saveDraft,
                  child: const Text('Save Draft'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: ElevatedButton(
                  onPressed:
                      _saving ? null : () => _submitForm('VERIFICATION'),
                  child: const Text('Submit Verification'),
                ),
              ),
            ],
          ),
        ],
      ],
    );
  }

  Widget _buildAttendance() {
    if (_report?.isAttendanceLocked ?? true) {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(24),
          child: Text('Locked until Verification Form is approved (COMPLETED).'),
        ),
      );
    }
    final status = _report?.attendanceStatus ?? 'PENDING';
    final readOnly =
        status != 'PENDING' && status != 'REJECTED' && status != 'REQUEST_CHANGES';

    final totalHeadcount = (int.tryParse(_attMembersCtrl.text) ?? 0) +
        (int.tryParse(_attPastorsCtrl.text) ?? 0);

    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        Row(
          children: [
            const Text('Status: ', style: TextStyle(fontWeight: FontWeight.w600)),
            FormStatusBadge(status: status),
            const Spacer(),
            Text('Total Headcount: $totalHeadcount',
                style: const TextStyle(fontWeight: FontWeight.w700)),
          ],
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _attDateCtrl,
          enabled: !readOnly,
          decoration: const InputDecoration(labelText: 'Date *'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _attLocCtrl,
          enabled: !readOnly,
          decoration: const InputDecoration(labelText: 'Location *'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _attExecCtrl,
          enabled: !readOnly,
          decoration: const InputDecoration(labelText: 'Field Executer *'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _attCoordCtrl,
          enabled: !readOnly,
          decoration: const InputDecoration(labelText: 'Coordinator *'),
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _attMembersCtrl,
                enabled: !readOnly,
                keyboardType: TextInputType.number,
                onChanged: (_) => setState(() {}),
                decoration:
                    const InputDecoration(labelText: 'Members Attended'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: TextField(
                controller: _attPastorsCtrl,
                enabled: !readOnly,
                keyboardType: TextInputType.number,
                onChanged: (_) => setState(() {}),
                decoration:
                    const InputDecoration(labelText: 'Pastors Attended'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _attRemarksCtrl,
          enabled: !readOnly,
          maxLines: 3,
          decoration: const InputDecoration(labelText: 'Remarks *'),
        ),
        if (!readOnly) ...[
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: _saving ? null : _saveDraft,
                  child: const Text('Save Draft'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: ElevatedButton(
                  onPressed: _saving ? null : () => _submitForm('ATTENDANCE'),
                  child: const Text('Submit Attendance'),
                ),
              ),
            ],
          ),
        ],
      ],
    );
  }

  Widget _buildEvaluation() {
    if (_report?.isEvaluationLocked ?? true) {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(24),
          child: Text('Locked until Verification Form is approved (COMPLETED).'),
        ),
      );
    }
    final status = _report?.evaluationStatus ?? 'PENDING';
    final readOnly =
        status != 'PENDING' && status != 'REJECTED' && status != 'REQUEST_CHANGES';

    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        Row(
          children: [
            const Text('Status: ', style: TextStyle(fontWeight: FontWeight.w600)),
            FormStatusBadge(status: status),
          ],
        ),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          initialValue: _outcome,
          decoration: const InputDecoration(labelText: 'Overall Outcome *'),
          items: const [
            'Exceptional',
            'Very Good',
            'Good',
            'Satisfactory',
            'Challenging'
          ]
              .map((e) => DropdownMenuItem(value: e, child: Text(e)))
              .toList(),
          onChanged: readOnly
              ? null
              : (v) => setState(() => _outcome = v ?? 'Very Good'),
        ),
        const SizedBox(height: 10),
        DropdownButtonFormField<String>(
          initialValue: _response,
          decoration:
              const InputDecoration(labelText: 'Congregation Response *'),
          items: const [
            'Highly Receptive',
            'Positive & Engaged',
            'Moderate',
            'Reserved'
          ]
              .map((e) => DropdownMenuItem(value: e, child: Text(e)))
              .toList(),
          onChanged: readOnly
              ? null
              : (v) => setState(() => _response = v ?? 'Positive & Engaged'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _wcmFollowersCtrl,
          enabled: !readOnly,
          keyboardType: TextInputType.number,
          decoration: const InputDecoration(
              labelText: 'Members Following WCM Ministry'),
        ),
        const SizedBox(height: 10),
        const Text('Future Opportunities',
            style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
        const SizedBox(height: 6),
        Wrap(
          spacing: 6,
          runSpacing: 6,
          children: _opportunityOptions.map((opt) {
            final selected = _opportunities.contains(opt);
            return FilterChip(
              label: Text(opt, style: const TextStyle(fontSize: 12)),
              selected: selected,
              onSelected: readOnly
                  ? null
                  : (val) {
                      setState(() {
                        if (val) {
                          _opportunities.add(opt);
                        } else {
                          _opportunities.remove(opt);
                        }
                      });
                    },
            );
          }).toList(),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _strengthsCtrl,
          enabled: !readOnly,
          maxLines: 3,
          decoration: const InputDecoration(labelText: 'Strengths Observed *'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _challengesCtrl,
          enabled: !readOnly,
          maxLines: 3,
          decoration: const InputDecoration(labelText: 'Challenges Observed *'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _opportunityCtrl,
          enabled: !readOnly,
          maxLines: 3,
          decoration: const InputDecoration(labelText: 'Opportunity for WCM *'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _evalCoordCtrl,
          enabled: !readOnly,
          decoration: const InputDecoration(labelText: 'Coordinator Name *'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _evalDesigCtrl,
          enabled: !readOnly,
          decoration: const InputDecoration(labelText: 'Designation *'),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _evalSigCtrl,
          enabled: !readOnly,
          decoration: const InputDecoration(labelText: 'Digital Signature *'),
        ),
        const SizedBox(height: 14),
        MediaUploaderWidget(
          label: 'Evaluation Photos (1–5)',
          category: 'EVALUATION_IMAGE',
          recordId: widget.reportId,
          maxFiles: 5,
          readOnly: readOnly,
          items: _eImages,
          onChanged: (l) => setState(() => _eImages = l),
        ),
        const SizedBox(height: 14),
        MediaUploaderWidget(
          label: 'Evaluation Video (1)',
          category: 'EVALUATION_VIDEO',
          recordId: widget.reportId,
          maxFiles: 1,
          isVideo: true,
          readOnly: readOnly,
          items: _eVideos,
          onChanged: (l) => setState(() => _eVideos = l),
        ),
        if (!readOnly) ...[
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: _saving ? null : _saveDraft,
                  child: const Text('Save Draft'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: ElevatedButton(
                  onPressed: _saving ? null : () => _submitForm('EVALUATION'),
                  child: const Text('Submit Evaluation'),
                ),
              ),
            ],
          ),
          if (!(_report?.isAttendanceLocked ?? true) &&
              (_report?.attendanceStatus == 'PENDING' ||
                  _report?.attendanceStatus == 'REJECTED' ||
                  _report?.attendanceStatus == 'REQUEST_CHANGES')) ...[
            const SizedBox(height: 10),
            ElevatedButton.icon(
              onPressed: _saving ? null : _submitBothFormsTogether,
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF059669),
              ),
              icon: const Icon(Icons.done_all, size: 18),
              label: const Text('Submit Both Forms Together'),
            ),
          ],
        ],
        const SizedBox(height: 24),
      ],
    );
  }
}

