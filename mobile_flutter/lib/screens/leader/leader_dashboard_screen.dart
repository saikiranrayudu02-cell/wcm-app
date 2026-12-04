import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../models/report_model.dart';
import '../../models/user_model.dart';
import '../../providers/auth_provider.dart';
import '../../services/api_services.dart';
import '../../widgets/form_tracking_modal.dart';
import '../../widgets/monthly_summary_widget.dart';
import '../../widgets/status_badges.dart';

class LeaderDashboardScreen extends StatefulWidget {
  final bool isStateLeader;
  const LeaderDashboardScreen({super.key, required this.isStateLeader});

  @override
  State<LeaderDashboardScreen> createState() => _LeaderDashboardScreenState();
}

class _LeaderDashboardScreenState extends State<LeaderDashboardScreen> {
  int _tab = 0; // 0: Users, 1: Reports, 2: Messages, 3: Confirmations, 4: Summary
  bool _loading = true;
  List<AppUser> _users = [];
  List<ReportSummary> _reports = [];
  List<ConfirmationItem> _confirmations = [];
  List<NotificationItem> _messages = [];

  final _msgTitleCtrl = TextEditingController();
  final _msgBodyCtrl = TextEditingController();
  String _msgTarget = 'COORDINATOR';

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  @override
  void dispose() {
    _msgTitleCtrl.dispose();
    _msgBodyCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadAll() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        ApiServices.getUsers(),
        ApiServices.getReports(),
        ApiServices.getConfirmations(),
        ApiServices.getNotifications(),
      ]);
      if (mounted) {
        setState(() {
          _users = results[0] as List<AppUser>;
          _reports = results[1] as List<ReportSummary>;
          _confirmations = results[2] as List<ConfirmationItem>;
          _messages = results[3] as List<NotificationItem>;
        });
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Load failed: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _showCreateUserDialog() async {
    final user = context.read<AuthProvider>().user;
    final usernameCtrl = TextEditingController();
    final nameCtrl = TextEditingController();
    final passCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final stateCtrl = TextEditingController(text: user?.state ?? '');
    final partCtrl = TextEditingController(text: user?.part ?? '');

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Create Coordinator'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: nameCtrl,
                decoration: const InputDecoration(labelText: 'Full Name'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: usernameCtrl,
                decoration: const InputDecoration(labelText: 'Username *'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: passCtrl,
                obscureText: true,
                decoration: const InputDecoration(labelText: 'Password *'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: phoneCtrl,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(labelText: 'Phone'),
              ),
              if (!widget.isStateLeader) ...[
                const SizedBox(height: 8),
                TextField(
                  controller: stateCtrl,
                  decoration: const InputDecoration(labelText: 'State'),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: partCtrl,
                  decoration: const InputDecoration(labelText: 'Part / District'),
                ),
              ],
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
              if (usernameCtrl.text.trim().isEmpty || passCtrl.text.isEmpty) {
                return;
              }
              try {
                await ApiServices.createLeaderUser({
                  'username': usernameCtrl.text.trim(),
                  'name': nameCtrl.text.trim().isNotEmpty
                      ? nameCtrl.text.trim()
                      : usernameCtrl.text.trim(),
                  'password': passCtrl.text,
                  'phoneNumber': phoneCtrl.text.trim(),
                  'role': 'COORDINATOR',
                  'state': stateCtrl.text.trim(),
                  'part': partCtrl.text.trim(),
                  'zone': user?.zone ?? '',
                });
                if (ctx.mounted) Navigator.pop(ctx, true);
              } catch (e) {
                if (ctx.mounted) {
                  ScaffoldMessenger.of(ctx).showSnackBar(
                    SnackBar(content: Text('$e')),
                  );
                }
              }
            },
            child: const Text('Create'),
          ),
        ],
      ),
    );
    if (ok == true) _loadAll();
  }

  Future<void> _showEditUserDialog(AppUser u) async {
    final nameCtrl = TextEditingController(text: u.name);
    final phoneCtrl = TextEditingController(text: u.phoneNumber ?? '');
    final passCtrl = TextEditingController();
    final stateCtrl = TextEditingController(text: u.state ?? '');
    final partCtrl = TextEditingController(text: u.part ?? '');
    var role = u.role.value == 'COORDINATOR' ? 'COORDINATOR' : u.role.value;

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setS) => AlertDialog(
          title: Text('Edit User (@${u.username})'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: nameCtrl,
                  decoration: const InputDecoration(labelText: 'Full Name'),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: 'Phone Number'),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: passCtrl,
                  obscureText: true,
                  decoration: const InputDecoration(
                      labelText: 'New Password (optional)'),
                ),
                if (!widget.isStateLeader) ...[
                  const SizedBox(height: 8),
                  TextField(
                    controller: stateCtrl,
                    decoration: const InputDecoration(labelText: 'State'),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: partCtrl,
                    decoration:
                        const InputDecoration(labelText: 'Part / District'),
                  ),
                ],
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
                try {
                  await ApiServices.updateLeaderUser(u.id, {
                    'name': nameCtrl.text.trim(),
                    'phoneNumber': phoneCtrl.text.trim(),
                    'role': role,
                    if (!widget.isStateLeader) 'state': stateCtrl.text.trim(),
                    if (!widget.isStateLeader) 'part': partCtrl.text.trim(),
                    if (passCtrl.text.isNotEmpty) 'password': passCtrl.text,
                  });
                  if (ctx.mounted) Navigator.pop(ctx, true);
                } catch (e) {
                  if (ctx.mounted) {
                    ScaffoldMessenger.of(ctx).showSnackBar(
                      SnackBar(content: Text('$e')),
                    );
                  }
                }
              },
              child: const Text('Save'),
            ),
          ],
        ),
      ),
    );
    if (ok == true) _loadAll();
  }

  Future<void> _deleteUser(AppUser u) async {
    final yes = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete User'),
        content: Text('Delete @${u.username}?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (yes != true) return;
    try {
      await ApiServices.deleteUser(u.id);
      _loadAll();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Delete failed: $e')),
        );
      }
    }
  }

  Future<void> _sendMessage() async {
    if (_msgTitleCtrl.text.trim().isEmpty ||
        _msgBodyCtrl.text.trim().isEmpty) {
      return;
    }
    try {
      await ApiServices.sendNotification(
        targetGroup: _msgTarget,
        title: _msgTitleCtrl.text.trim(),
        message: _msgBodyCtrl.text.trim(),
      );
      _msgTitleCtrl.clear();
      _msgBodyCtrl.clear();
      _loadAll();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Message sent!')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed: $e')),
        );
      }
    }
  }

  Future<void> _reviewConfirmation(ConfirmationItem c) async {
    final fbCtrl = TextEditingController();
    await showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Review Proposal'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('${c.location} • ${c.meetingDates}'),
            const SizedBox(height: 6),
            Text(c.message),
            const SizedBox(height: 10),
            TextField(
              controller: fbCtrl,
              decoration:
                  const InputDecoration(labelText: 'Feedback / Remarks'),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          OutlinedButton(
            onPressed: () async {
              await ApiServices.reviewConfirmation(c.id,
                  status: 'REJECTED', adminFeedback: fbCtrl.text.trim());
              if (ctx.mounted) Navigator.pop(ctx);
              _loadAll();
            },
            style: OutlinedButton.styleFrom(foregroundColor: Colors.red),
            child: const Text('Reject'),
          ),
          ElevatedButton(
            onPressed: () async {
              await ApiServices.reviewConfirmation(c.id,
                  status: 'APPROVED', adminFeedback: fbCtrl.text.trim());
              if (ctx.mounted) Navigator.pop(ctx);
              _loadAll();
            },
            style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF059669)),
            child: const Text('Approve'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final roleStr = widget.isStateLeader ? 'STATE_LEADER' : 'ZONE_LEADER';
    return Column(
      children: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.fromLTRB(14, 10, 14, 6),
          child: SegmentedButton<int>(
            segments: const [
              ButtonSegment(value: 0, label: Text('Users')),
              ButtonSegment(value: 1, label: Text('Reports')),
              ButtonSegment(value: 2, label: Text('Messages')),
              ButtonSegment(value: 3, label: Text('Confirmations')),
              ButtonSegment(value: 4, label: Text('Summary')),
            ],
            selected: {_tab},
            onSelectionChanged: (s) => setState(() => _tab = s.first),
          ),
        ),
        Expanded(
          child: _tab == 4
              ? MonthlySummaryWidget(role: roleStr)
              : RefreshIndicator(
                  onRefresh: _loadAll,
                  child: _loading
                      ? const Center(child: CircularProgressIndicator())
                      : _buildActiveTab(roleStr),
                ),
        ),
      ],
    );
  }

  Widget _buildActiveTab(String roleStr) {
    switch (_tab) {
      case 0:
        return ListView(
          padding: const EdgeInsets.all(14),
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('Team Users (${_users.length})',
                    style: const TextStyle(
                        fontSize: 16, fontWeight: FontWeight.w700)),
                ElevatedButton.icon(
                  onPressed: _showCreateUserDialog,
                  icon: const Icon(Icons.person_add, size: 16),
                  label: const Text('Create Coordinator'),
                ),
              ],
            ),
            const SizedBox(height: 10),
            ..._users.map((u) => Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    title: Text('${u.name} (@${u.username})',
                        style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: Text(
                      '${u.displayState ?? u.state ?? ''} • ${u.displayZone ?? u.zone ?? ''}',
                    ),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        RoleBadge(role: u.role.value),
                        IconButton(
                          icon: const Icon(Icons.edit_outlined, size: 20),
                          onPressed: () => _showEditUserDialog(u),
                        ),
                        IconButton(
                          icon: const Icon(Icons.delete_outline,
                              color: Colors.red, size: 20),
                          onPressed: () => _deleteUser(u),
                        ),
                      ],
                    ),
                  ),
                )),
          ],
        );
      case 1:
        return ListView(
          padding: const EdgeInsets.all(14),
          children: _reports
              .map((r) => Card(
                    margin: const EdgeInsets.only(bottom: 8),
                    child: ListTile(
                      title: Text('${r.reportId} • ${r.title}',
                          style: const TextStyle(fontWeight: FontWeight.w700)),
                      subtitle: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('${r.coordinatorName} • ${r.location ?? ''}'),
                          const SizedBox(height: 6),
                          Wrap(
                            spacing: 6,
                            children: [
                              FormStatusBadge(
                                  status: r.verificationStatus, prefix: 'V'),
                              FormStatusBadge(
                                  status: r.attendanceStatus, prefix: 'A'),
                              FormStatusBadge(
                                  status: r.evaluationStatus, prefix: 'E'),
                            ],
                          ),
                        ],
                      ),
                      trailing: ElevatedButton(
                        onPressed: () => showFormTrackingModal(
                          context,
                          reportId: r.id,
                          reviewerRole: roleStr,
                          onReviewed: _loadAll,
                        ),
                        child: const Text('Review'),
                      ),
                    ),
                  ))
              .toList(),
        );
      case 2:
        return ListView(
          padding: const EdgeInsets.all(14),
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Text('Send Message',
                        style: TextStyle(
                            fontSize: 15, fontWeight: FontWeight.w700)),
                    const SizedBox(height: 10),
                    DropdownButtonFormField<String>(
                      initialValue: _msgTarget,
                      decoration:
                          const InputDecoration(labelText: 'Recipient Group'),
                      items: [
                        const DropdownMenuItem(
                            value: 'COORDINATOR',
                            child: Text('My Coordinators')),
                        if (!widget.isStateLeader)
                          const DropdownMenuItem(
                              value: 'STATE_LEADER',
                              child: Text('State Leader Only')),
                        const DropdownMenuItem(
                            value: 'ADMIN', child: Text('Admin Only')),
                        if (!widget.isStateLeader)
                          const DropdownMenuItem(
                              value: 'BOTH',
                              child: Text('Both (State Leader & Admin)')),
                      ],
                      onChanged: (v) =>
                          setState(() => _msgTarget = v ?? 'COORDINATOR'),
                    ),
                    const SizedBox(height: 10),
                    TextField(
                      controller: _msgTitleCtrl,
                      decoration: const InputDecoration(labelText: 'Title *'),
                    ),
                    const SizedBox(height: 10),
                    TextField(
                      controller: _msgBodyCtrl,
                      maxLines: 3,
                      decoration: const InputDecoration(labelText: 'Message *'),
                    ),
                    const SizedBox(height: 12),
                    ElevatedButton(
                      onPressed: _sendMessage,
                      child: const Text('Send Message'),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 14),
            const Text('Messages History',
                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            ..._messages.map((m) => Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    title: Text(m.title,
                        style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: Text(m.message),
                    trailing: Text(m.isRead ? 'Read' : 'Unread',
                        style: TextStyle(
                            fontSize: 11,
                            color: m.isRead ? Colors.grey : Colors.blue)),
                  ),
                )),
          ],
        );
      case 3:
      default:
        return ListView(
          padding: const EdgeInsets.all(14),
          children: _confirmations
              .map((c) => Card(
                    margin: const EdgeInsets.only(bottom: 8),
                    child: ListTile(
                      title: Text('${c.location} • ${c.meetingDates}',
                          style: const TextStyle(fontWeight: FontWeight.w700)),
                      subtitle: Text(
                          '${c.leader?['name'] ?? ''} • Exp: ${c.expectedAttendance}\n${c.message}'),
                      trailing: c.status == 'PENDING'
                          ? ElevatedButton(
                              onPressed: () => _reviewConfirmation(c),
                              child: const Text('Review'),
                            )
                          : FormStatusBadge(status: c.status),
                    ),
                  ))
              .toList(),
        );
    }
  }
}

