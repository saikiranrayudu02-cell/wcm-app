import 'package:flutter/material.dart';
import '../../models/report_model.dart';
import '../../services/api_services.dart';
import '../../widgets/status_badges.dart';

class CoordinatorConfirmationsScreen extends StatefulWidget {
  const CoordinatorConfirmationsScreen({super.key});

  @override
  State<CoordinatorConfirmationsScreen> createState() =>
      _CoordinatorConfirmationsScreenState();
}

class _CoordinatorConfirmationsScreenState
    extends State<CoordinatorConfirmationsScreen> {
  bool _loading = true;
  List<ConfirmationItem> _items = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final list = await ApiServices.getConfirmations();
      if (mounted) setState(() => _items = list);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to load confirmations: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _showRequestDialog() async {
    final locCtrl = TextEditingController();
    final datesCtrl = TextEditingController();
    final attCtrl = TextEditingController();
    final msgCtrl = TextEditingController();

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Upcoming Meeting Proposal'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: locCtrl,
                decoration: const InputDecoration(labelText: 'Location *'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: datesCtrl,
                decoration: const InputDecoration(labelText: 'Meeting Dates *'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: attCtrl,
                keyboardType: TextInputType.number,
                decoration:
                    const InputDecoration(labelText: 'Expected Attendance *'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: msgCtrl,
                maxLines: 3,
                decoration:
                    const InputDecoration(labelText: 'Proposal Description *'),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () async {
              final att = int.tryParse(attCtrl.text.trim()) ?? 0;
              if (locCtrl.text.trim().isEmpty ||
                  datesCtrl.text.trim().isEmpty ||
                  att < 1 ||
                  msgCtrl.text.trim().isEmpty) {
                return;
              }
              try {
                await ApiServices.createConfirmation(
                  meetingDates: datesCtrl.text.trim(),
                  location: locCtrl.text.trim(),
                  expectedAttendance: att,
                  message: msgCtrl.text.trim(),
                );
                if (ctx.mounted) Navigator.pop(ctx, true);
              } catch (e) {
                if (ctx.mounted) {
                  ScaffoldMessenger.of(ctx).showSnackBar(
                    SnackBar(content: Text('$e')),
                  );
                }
              }
            },
            child: const Text('Submit Proposal'),
          ),
        ],
      ),
    );
    if (ok == true) _load();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _showRequestDialog,
        icon: const Icon(Icons.add),
        label: const Text('Request Confirmation'),
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _loading
            ? const Center(child: CircularProgressIndicator())
            : _items.isEmpty
                ? ListView(
                    children: const [
                      Padding(
                        padding: EdgeInsets.all(32),
                        child: Center(
                          child: Text('No confirmation proposals yet.'),
                        ),
                      ),
                    ],
                  )
                : ListView.separated(
                    padding: const EdgeInsets.fromLTRB(14, 14, 14, 80),
                    itemCount: _items.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 8),
                    itemBuilder: (ctx, i) {
                      final c = _items[i];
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
                                      c.location,
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w700,
                                        fontSize: 15,
                                      ),
                                    ),
                                  ),
                                  FormStatusBadge(status: c.status),
                                ],
                              ),
                              const SizedBox(height: 4),
                              Text(
                                'Dates: ${c.meetingDates} • Expected: ${c.expectedAttendance}',
                                style: const TextStyle(fontSize: 13),
                              ),
                              const SizedBox(height: 6),
                              Text(c.message, style: const TextStyle(fontSize: 13)),
                              if (c.adminFeedback != null &&
                                  c.adminFeedback!.isNotEmpty) ...[
                                const SizedBox(height: 8),
                                Container(
                                  width: double.infinity,
                                  padding: const EdgeInsets.all(8),
                                  decoration: BoxDecoration(
                                    color: Colors.grey.shade100,
                                    borderRadius: BorderRadius.circular(8),
                                  ),
                                  child: Text(
                                    'Admin Remarks: ${c.adminFeedback}',
                                    style: const TextStyle(fontSize: 12),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      );
                    },
                  ),
      ),
    );
  }
}

