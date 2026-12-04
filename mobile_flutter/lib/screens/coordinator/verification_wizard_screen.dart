import 'package:flutter/material.dart';
import '../../models/report_model.dart';
import '../../services/api_services.dart';
import '../../widgets/media_widgets.dart';

class VerificationWizardScreen extends StatefulWidget {
  const VerificationWizardScreen({super.key});

  @override
  State<VerificationWizardScreen> createState() =>
      _VerificationWizardScreenState();
}

class _VerificationWizardScreenState extends State<VerificationWizardScreen> {
  int _step = 0; // 0..3
  bool _saving = false;

  // Step 1
  final _convenerCtrl = TextEditingController();
  final _churchCtrl = TextEditingController();
  final _locationCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _datesCtrl = TextEditingController();
  final _daysCtrl = TextEditingController(text: '1');
  final _expectedCtrl = TextEditingController(text: '100');
  String _session = 'Morning';
  String _travelMode = 'Car';
  final _travelOtherCtrl = TextEditingController();
  final _stayCtrl = TextEditingController();
  String? _arrangedPersonId;
  final _arrangedNameCtrl = TextEditingController();
  final _arrangedPhoneCtrl = TextEditingController();
  final _arrangedNotesCtrl = TextEditingController();

  // Step 2
  final _yearsCtrl = TextEditingController();
  final _membersCtrl = TextEditingController();
  final _workersCtrl = TextEditingController();

  // Step 3
  String _knowWcm = 'YouTube Messages';
  String _readBooks = 'No';
  String _attendedProphet = 'No';

  // Step 4
  String _hallStage = 'Good';
  String _sound = 'Good';
  String _accommodation = 'Arranged';
  String _volunteer = 'Strong';
  List<MediaItem> _images = [];

  @override
  void dispose() {
    _convenerCtrl.dispose();
    _churchCtrl.dispose();
    _locationCtrl.dispose();
    _phoneCtrl.dispose();
    _datesCtrl.dispose();
    _daysCtrl.dispose();
    _expectedCtrl.dispose();
    _travelOtherCtrl.dispose();
    _stayCtrl.dispose();
    _arrangedNameCtrl.dispose();
    _arrangedPhoneCtrl.dispose();
    _arrangedNotesCtrl.dispose();
    _yearsCtrl.dispose();
    _membersCtrl.dispose();
    _workersCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickExistingPerson() async {
    final persons = await ApiServices.searchPersons(limit: 30);
    if (!mounted) return;
    final picked = await showModalBottomSheet<Map<String, dynamic>>(
      context: context,
      builder: (ctx) => ListView(
        padding: const EdgeInsets.all(14),
        children: [
          const Text(
            'Select Referring Person',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 8),
          ...persons.map((p) => ListTile(
                title: Text(p['name']?.toString() ?? ''),
                subtitle: Text(p['phoneNumber']?.toString() ?? ''),
                trailing: Text('${p['totalMeetings'] ?? 0} mtgs'),
                onTap: () => Navigator.pop(ctx, p),
              )),
        ],
      ),
    );
    if (picked != null) {
      setState(() {
        _arrangedPersonId = picked['id']?.toString();
        _arrangedNameCtrl.text = picked['name']?.toString() ?? '';
        _arrangedPhoneCtrl.text = picked['phoneNumber']?.toString() ?? '';
        _arrangedNotesCtrl.text = picked['notes']?.toString() ?? '';
      });
    }
  }

  Future<void> _save({required bool submit}) async {
    if (submit) {
      if (_convenerCtrl.text.trim().isEmpty ||
          _churchCtrl.text.trim().isEmpty ||
          _locationCtrl.text.trim().isEmpty ||
          _phoneCtrl.text.trim().isEmpty ||
          _datesCtrl.text.trim().isEmpty ||
          _arrangedNameCtrl.text.trim().isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
              content: Text('Please fill all required fields in Step 1 (*).')),
        );
        return;
      }
      if (_images.isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
              content: Text('Please upload at least 1 verification photo.')),
        );
        return;
      }
    }

    setState(() => _saving = true);
    try {
      final res = await ApiServices.saveVerification({
        'submit': submit,
        'convenerName': _convenerCtrl.text.trim(),
        'churchMinistryName': _churchCtrl.text.trim(),
        'stateDistrictCity': _locationCtrl.text.trim(),
        'contactNumber': _phoneCtrl.text.trim(),
        'meetingDates': _datesCtrl.text.trim(),
        'numberOfDays': int.tryParse(_daysCtrl.text.trim()) ?? 1,
        'expectedAttendance': int.tryParse(_expectedCtrl.text.trim()) ?? 1,
        'meetingSession': _session,
        'travelMode': _travelMode,
        if (_travelMode == 'Other')
          'travelOtherDetails': _travelOtherCtrl.text.trim(),
        'stayLocation': _stayCtrl.text.trim(),
        if (_arrangedPersonId != null) 'arrangedByPersonId': _arrangedPersonId,
        'arrangedByName': _arrangedNameCtrl.text.trim(),
        'arrangedByPhone': _arrangedPhoneCtrl.text.trim(),
        'arrangedByNotes': _arrangedNotesCtrl.text.trim(),
        'yearsOfMinistry': int.tryParse(_yearsCtrl.text.trim()) ?? 0,
        'churchMembers': int.tryParse(_membersCtrl.text.trim()) ?? 0,
        'workersLeaders': int.tryParse(_workersCtrl.text.trim()) ?? 0,
        'knowAboutWcm': _knowWcm,
        'readWcmBooks': _readBooks,
        'attendedProphetMeeting': _attendedProphet,
        'meetingHallStage': _hallStage,
        'soundSystem': _sound,
        'accommodationTeam': _accommodation,
        'volunteerSupport': _volunteer,
        'images': _images.map((e) => e.toJson()).toList(),
        'media': _images.map((e) => e.toJson()).toList(),
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              submit
                  ? 'Verification submitted (${res['reportId']})!'
                  : 'Verification draft saved (${res['reportId']}).',
            ),
          ),
        );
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
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(14, 10, 14, 6),
          child: Row(
            children: List.generate(4, (i) {
              final active = i == _step;
              final done = i < _step;
              return Expanded(
                child: InkWell(
                  onTap: () => setState(() => _step = i),
                  child: Container(
                    margin: const EdgeInsets.symmetric(horizontal: 3),
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    decoration: BoxDecoration(
                      color: active
                          ? const Color(0xFF2563EB)
                          : done
                              ? const Color(0xFFDBEAFE)
                              : Colors.grey.shade200,
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(
                      'Step ${i + 1}',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: active ? Colors.white : Colors.black87,
                      ),
                    ),
                  ),
                ),
              );
            }),
          ),
        ),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.all(14),
            children: [
              if (_step == 0) _buildStep1(),
              if (_step == 1) _buildStep2(),
              if (_step == 2) _buildStep3(),
              if (_step == 3) _buildStep4(),
              const SizedBox(height: 16),
              Row(
                children: [
                  if (_step > 0)
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () => setState(() => _step--),
                        child: const Text('Previous Step'),
                      ),
                    ),
                  if (_step > 0) const SizedBox(width: 10),
                  if (_step < 3)
                    Expanded(
                      child: ElevatedButton(
                        onPressed: () => setState(() => _step++),
                        child: const Text('Next Step'),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: _saving ? null : () => _save(submit: false),
                      child: const Text('Save Draft'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: ElevatedButton(
                      onPressed: _saving ? null : () => _save(submit: true),
                      style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF059669)),
                      child: const Text('Submit & Forward'),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildStep1() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('1. Basic Outreach Details',
                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
            const SizedBox(height: 10),
            TextField(
              controller: _convenerCtrl,
              decoration: const InputDecoration(labelText: 'Convener Name *'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _churchCtrl,
              decoration:
                  const InputDecoration(labelText: 'Church / Ministry Name *'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _locationCtrl,
              decoration:
                  const InputDecoration(labelText: 'State / District / City *'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _phoneCtrl,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(labelText: 'Contact Number *'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _datesCtrl,
              decoration: const InputDecoration(
                  labelText: 'Meeting Dates *', hintText: 'e.g. 2026-12-20'),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _daysCtrl,
                    keyboardType: TextInputType.number,
                    decoration:
                        const InputDecoration(labelText: 'Number of Days *'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: TextField(
                    controller: _expectedCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                        labelText: 'Expected Attendance *'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              initialValue: _session,
              decoration: const InputDecoration(labelText: 'Meeting Session *'),
              items: const ['Morning', 'Afternoon', 'Evening']
                  .map((e) => DropdownMenuItem(value: e, child: Text(e)))
                  .toList(),
              onChanged: (v) => setState(() => _session = v ?? 'Morning'),
            ),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              initialValue: _travelMode,
              decoration: const InputDecoration(labelText: 'Travel Mode *'),
              items: const ['Car', 'Flight', 'Train', 'Bus', 'Other']
                  .map((e) => DropdownMenuItem(value: e, child: Text(e)))
                  .toList(),
              onChanged: (v) => setState(() => _travelMode = v ?? 'Car'),
            ),
            if (_travelMode == 'Other') ...[
              const SizedBox(height: 10),
              TextField(
                controller: _travelOtherCtrl,
                decoration:
                    const InputDecoration(labelText: 'Other Travel Details *'),
              ),
            ],
            const SizedBox(height: 10),
            TextField(
              controller: _stayCtrl,
              decoration: const InputDecoration(labelText: 'Stay Location *'),
            ),
            const SizedBox(height: 14),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Arranged By / Referred By *',
                    style: TextStyle(fontWeight: FontWeight.w600)),
                TextButton.icon(
                  onPressed: _pickExistingPerson,
                  icon: const Icon(Icons.person_search, size: 16),
                  label: const Text('Select Person'),
                ),
              ],
            ),
            TextField(
              controller: _arrangedNameCtrl,
              decoration: const InputDecoration(labelText: 'Person Name *'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: _arrangedPhoneCtrl,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(labelText: 'Person Phone'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStep2() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('2. Ministry Background',
                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
            const SizedBox(height: 10),
            TextField(
              controller: _yearsCtrl,
              keyboardType: TextInputType.number,
              decoration:
                  const InputDecoration(labelText: 'Years of Ministry *'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _membersCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(labelText: 'Church Members *'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _workersCtrl,
              keyboardType: TextInputType.number,
              decoration:
                  const InputDecoration(labelText: 'Workers / Leaders *'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStep3() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('3. Connection with WCM',
                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              initialValue: _knowWcm,
              decoration:
                  const InputDecoration(labelText: 'How do you know about WCM?'),
              items: const [
                'YouTube Messages',
                'WCM Books',
                'Friends / Relatives',
                'Church Leaders',
                'Social Media',
                'Other'
              ]
                  .map((e) => DropdownMenuItem(value: e, child: Text(e)))
                  .toList(),
              onChanged: (v) =>
                  setState(() => _knowWcm = v ?? 'YouTube Messages'),
            ),
            const SizedBox(height: 12),
            const Text('Have you read WCM Books?',
                style: TextStyle(fontWeight: FontWeight.w600)),
            RadioGroup<String>(
              groupValue: _readBooks,
              onChanged: (val) => setState(() => _readBooks = val ?? 'No'),
              child: Row(
                children: ['Yes', 'No']
                    .map((v) => Expanded(
                          child: RadioListTile<String>(
                            title: Text(v),
                            value: v,
                          ),
                        ))
                    .toList(),
              ),
            ),
            const Text("Have you attended Prophet Kiran's meeting?",
                style: TextStyle(fontWeight: FontWeight.w600)),
            RadioGroup<String>(
              groupValue: _attendedProphet,
              onChanged: (val) =>
                  setState(() => _attendedProphet = val ?? 'No'),
              child: Row(
                children: ['Yes', 'No']
                    .map((v) => Expanded(
                          child: RadioListTile<String>(
                            title: Text(v),
                            value: v,
                          ),
                        ))
                    .toList(),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStep4() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('4. Meeting Arrangements & Photos',
                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              initialValue: _hallStage,
              decoration:
                  const InputDecoration(labelText: 'Meeting Hall & Stage'),
              items: const ['Good', 'Average', 'Poor']
                  .map((e) => DropdownMenuItem(value: e, child: Text(e)))
                  .toList(),
              onChanged: (v) => setState(() => _hallStage = v ?? 'Good'),
            ),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              initialValue: _sound,
              decoration: const InputDecoration(labelText: 'Sound System'),
              items: const ['Good', 'Average', 'Poor']
                  .map((e) => DropdownMenuItem(value: e, child: Text(e)))
                  .toList(),
              onChanged: (v) => setState(() => _sound = v ?? 'Good'),
            ),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              initialValue: _accommodation,
              decoration:
                  const InputDecoration(labelText: 'Accommodation Team'),
              items: const ['Arranged', 'Not Arranged']
                  .map((e) => DropdownMenuItem(value: e, child: Text(e)))
                  .toList(),
              onChanged: (v) =>
                  setState(() => _accommodation = v ?? 'Arranged'),
            ),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              initialValue: _volunteer,
              decoration:
                  const InputDecoration(labelText: 'Volunteer Support'),
              items: const ['Strong', 'Moderate', 'Weak']
                  .map((e) => DropdownMenuItem(value: e, child: Text(e)))
                  .toList(),
              onChanged: (v) => setState(() => _volunteer = v ?? 'Strong'),
            ),
            const SizedBox(height: 14),
            MediaUploaderWidget(
              label: 'Venue & Verification Photos (1–5)',
              category: 'VERIFICATION_IMAGE',
              recordId: 'draft',
              maxFiles: 5,
              items: _images,
              onChanged: (list) => setState(() => _images = list),
            ),
          ],
        ),
      ),
    );
  }
}

