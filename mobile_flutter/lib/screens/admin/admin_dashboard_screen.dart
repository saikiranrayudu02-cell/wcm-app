import 'package:flutter/material.dart';
import '../../models/report_model.dart';
import '../../models/user_model.dart';
import '../../services/api_services.dart';
import '../../widgets/form_tracking_modal.dart';
import '../../widgets/monthly_summary_widget.dart';
import '../../widgets/status_badges.dart';

class AdminDashboardScreen extends StatefulWidget {
  final int initialTab;
  const AdminDashboardScreen({super.key, this.initialTab = 0});

  @override
  State<AdminDashboardScreen> createState() => _AdminDashboardScreenState();
}

class _AdminDashboardScreenState extends State<AdminDashboardScreen> {
  late int _tab; // 0: Users, 1: Reports, 2: Summary, 3: Messages, 4: Confirmations
  bool _loading = true;
  bool _showTree = false;

  // Users
  List<AppUser> _users = [];
  String _userSearch = '';
  String _userRole = 'ALL';
  String _userStatus = 'ALL';
  Map<String, dynamic>? _hierarchyTree;

  // Reports & Workload
  List<ReportSummary> _reports = [];
  Map<String, dynamic>? _workload;
  String _geoState = 'ALL';
  String _geoZone = 'ALL';
  String _geoDistrict = 'ALL';
  String _geoPart = 'ALL';
  List<String> _geoZones = [];
  List<String> _geoDistricts = [];
  List<String> _geoParts = [];

  // Messages & Confirmations
  List<NotificationItem> _messages = [];
  List<ConfirmationItem> _confirmations = [];
  final _msgTitleCtrl = TextEditingController();
  final _msgBodyCtrl = TextEditingController();
  String _msgTarget = 'COORDINATOR';

  @override
  void initState() {
    super.initState();
    _tab = widget.initialTab;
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
        ApiServices.getAdminUsers(
          search: _userSearch,
          role: _userRole,
          status: _userStatus,
        ),
        ApiServices.getHierarchyTree(),
        ApiServices.getReports(
          state: _geoState,
          zone: _geoZone,
          district: _geoDistrict,
          part: _geoPart,
        ),
        ApiServices.getWorkloadAnalytics(
          state: _geoState,
          zone: _geoZone,
          district: _geoDistrict,
          part: _geoPart,
        ),
        ApiServices.getNotifications(),
        ApiServices.getConfirmations(),
        ApiServices.getGeographicOptions(
          state: _geoState,
          zone: _geoZone,
          district: _geoDistrict,
        ),
      ]);
      if (mounted) {
        final geo = results[6] as Map<String, dynamic>;
        setState(() {
          _users = results[0] as List<AppUser>;
          _hierarchyTree = results[1] as Map<String, dynamic>;
          _reports = results[2] as List<ReportSummary>;
          _workload = results[3] as Map<String, dynamic>;
          _messages = results[4] as List<NotificationItem>;
          _confirmations = results[5] as List<ConfirmationItem>;
          _geoZones = ((geo['zones'] as List<dynamic>?) ?? [])
              .map((e) => e.toString())
              .toList();
          _geoDistricts = ((geo['districts'] as List<dynamic>?) ?? [])
              .map((e) => e.toString())
              .toList();
          _geoParts = ((geo['parts'] as List<dynamic>?) ?? [])
              .map((e) => e.toString())
              .toList();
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
    final tree = _hierarchyTree?['tree'] as List<dynamic>? ?? [];
    if (tree.isEmpty) return;

    final nameCtrl = TextEditingController();
    final usernameCtrl = TextEditingController();
    final emailCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final passCtrl = TextEditingController();
    final newZoneCtrl = TextEditingController();
    final newDistCtrl = TextEditingController();

    String role = 'COORDINATOR';
    String stateId = tree.first['id'].toString();
    String? zoneId;
    String? districtId;

    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setS) {
          final stateObj = tree.firstWhere(
            (s) => s['id'].toString() == stateId,
            orElse: () => tree.first,
          );
          final zones = stateObj['zones'] as List<dynamic>? ?? [];
          if (zoneId != null && !zones.any((z) => z['id'].toString() == zoneId)) {
            zoneId = null;
          }
          final zoneObj = zoneId != null
              ? zones.firstWhere((z) => z['id'].toString() == zoneId)
              : null;
          final districts =
              (zoneObj?['districts'] as List<dynamic>?) ?? <dynamic>[];

          return AlertDialog(
            title: const Text('Create User'),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  DropdownButtonFormField<String>(
                    initialValue: role,
                    decoration: const InputDecoration(labelText: 'Role *'),
                    items: const [
                      DropdownMenuItem(
                          value: 'STATE_LEADER', child: Text('State Leader')),
                      DropdownMenuItem(
                          value: 'ZONE_LEADER', child: Text('Zonal Leader')),
                      DropdownMenuItem(
                          value: 'COORDINATOR', child: Text('Coordinator')),
                    ],
                    onChanged: (v) => setS(() => role = v ?? 'COORDINATOR'),
                  ),
                  const SizedBox(height: 8),
                  DropdownButtonFormField<String>(
                    initialValue: stateId,
                    decoration: const InputDecoration(labelText: 'State *'),
                    items: tree
                        .map((s) => DropdownMenuItem(
                              value: s['id'].toString(),
                              child: Text(s['name'].toString()),
                            ))
                        .toList(),
                    onChanged: (v) => setS(() {
                      stateId = v!;
                      zoneId = null;
                      districtId = null;
                    }),
                  ),
                  if (role != 'STATE_LEADER') ...[
                    const SizedBox(height: 8),
                    DropdownButtonFormField<String?>(
                      initialValue: zoneId,
                      decoration: const InputDecoration(labelText: 'Zone'),
                      items: [
                        const DropdownMenuItem<String?>(
                            value: null, child: Text('Create / Enter New Zone')),
                        ...zones.map((z) => DropdownMenuItem<String?>(
                              value: z['id'].toString(),
                              child: Text(z['name'].toString()),
                            )),
                      ],
                      onChanged: (v) => setS(() {
                        zoneId = v;
                        districtId = null;
                      }),
                    ),
                    if (zoneId == null) ...[
                      const SizedBox(height: 8),
                      TextField(
                        controller: newZoneCtrl,
                        decoration:
                            const InputDecoration(labelText: 'New Zone Name'),
                      ),
                    ],
                  ],
                  if (role == 'COORDINATOR' && zones.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    DropdownButtonFormField<String?>(
                      initialValue: districtId,
                      decoration: const InputDecoration(labelText: 'District'),
                      items: [
                        const DropdownMenuItem<String?>(
                            value: null,
                            child: Text('Create / Enter New District')),
                        ...districts.map((d) => DropdownMenuItem<String?>(
                              value: d['id'].toString(),
                              child: Text(d['name'].toString()),
                            )),
                      ],
                      onChanged: (v) => setS(() => districtId = v),
                    ),
                    if (districtId == null) ...[
                      const SizedBox(height: 8),
                      TextField(
                        controller: newDistCtrl,
                        decoration: const InputDecoration(
                            labelText: 'New District Name'),
                      ),
                    ],
                  ],
                  const SizedBox(height: 8),
                  TextField(
                    controller: nameCtrl,
                    decoration: const InputDecoration(labelText: 'Full Name *'),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: usernameCtrl,
                    decoration: const InputDecoration(labelText: 'Username *'),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: emailCtrl,
                    decoration: const InputDecoration(labelText: 'Email'),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: phoneCtrl,
                    keyboardType: TextInputType.phone,
                    decoration: const InputDecoration(labelText: 'Phone'),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: passCtrl,
                    obscureText: true,
                    decoration: const InputDecoration(labelText: 'Password *'),
                  ),
                ],
              ),
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(ctx),
                child: const Text('Cancel'),
              ),
              ElevatedButton(
                onPressed: () async {
                  if (nameCtrl.text.trim().isEmpty ||
                      usernameCtrl.text.trim().isEmpty ||
                      passCtrl.text.isEmpty) {
                    return;
                  }
                  try {
                    await ApiServices.createAdminUser({
                      'name': nameCtrl.text.trim(),
                      'username': usernameCtrl.text.trim(),
                      if (emailCtrl.text.trim().isNotEmpty)
                        'email': emailCtrl.text.trim(),
                      if (phoneCtrl.text.trim().isNotEmpty)
                        'phoneNumber': phoneCtrl.text.trim(),
                      'password': passCtrl.text,
                      'confirmPassword': passCtrl.text,
                      'role': role,
                      'stateId': stateId,
                      'zoneId': ?zoneId,
                      if (zoneId == null && newZoneCtrl.text.trim().isNotEmpty)
                        'newZoneName': newZoneCtrl.text.trim(),
                      'districtId': ?districtId,
                      if (districtId == null &&
                          newDistCtrl.text.trim().isNotEmpty)
                        'newDistrictName': newDistCtrl.text.trim(),
                    });
                    if (ctx.mounted) Navigator.pop(ctx);
                    _loadAll();
                  } catch (e) {
                    if (ctx.mounted) {
                      ScaffoldMessenger.of(ctx).showSnackBar(
                        SnackBar(content: Text('$e')),
                      );
                    }
                  }
                },
                child: const Text('Create User'),
              ),
            ],
          );
        },
      ),
    );
  }

  Future<void> _showEditUserDialog(AppUser u) async {
    final nameCtrl = TextEditingController(text: u.name);
    final phoneCtrl = TextEditingController(text: u.phoneNumber ?? '');
    final emailCtrl = TextEditingController(text: u.email ?? '');

    await showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Edit User (@${u.username})'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: nameCtrl,
                decoration: const InputDecoration(labelText: 'Full Name *'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: phoneCtrl,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(labelText: 'Phone Number'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: emailCtrl,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(labelText: 'Email'),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () async {
              if (nameCtrl.text.trim().isEmpty) return;
              try {
                await ApiServices.updateAdminUser(u.id, {
                  'name': nameCtrl.text.trim(),
                  'phoneNumber': phoneCtrl.text.trim(),
                  'email': emailCtrl.text.trim(),
                });
                if (ctx.mounted) Navigator.pop(ctx);
                _loadAll();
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
    );
  }

  Future<void> _showResetPasswordDialog(AppUser u) async {
    final p1 = TextEditingController();
    final p2 = TextEditingController();
    await showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Reset Password (${u.username})'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: p1,
              obscureText: true,
              decoration: const InputDecoration(labelText: 'New Password *'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: p2,
              obscureText: true,
              decoration:
                  const InputDecoration(labelText: 'Confirm Password *'),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () async {
              try {
                await ApiServices.resetAdminUserPassword(
                  u.id,
                  newPassword: p1.text,
                  confirmPassword: p2.text,
                );
                if (ctx.mounted) Navigator.pop(ctx);
                if (mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Password reset!')),
                  );
                }
              } catch (e) {
                if (ctx.mounted) {
                  ScaffoldMessenger.of(ctx).showSnackBar(
                    SnackBar(content: Text('$e')),
                  );
                }
              }
            },
            child: const Text('Reset'),
          ),
        ],
      ),
    );
  }

  Future<void> _toggleUserStatus(AppUser u) async {
    try {
      await ApiServices.toggleAdminUserStatus(u.id, isActive: !u.isActive);
      _loadAll();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('$e')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.fromLTRB(14, 10, 14, 6),
          child: SegmentedButton<int>(
            segments: const [
              ButtonSegment(value: 0, label: Text('Users')),
              ButtonSegment(value: 1, label: Text('Reports')),
              ButtonSegment(value: 2, label: Text('Summary')),
              ButtonSegment(value: 3, label: Text('Messages')),
              ButtonSegment(value: 4, label: Text('Confirmations')),
            ],
            selected: {_tab},
            onSelectionChanged: (s) => setState(() => _tab = s.first),
          ),
        ),
        Expanded(
          child: _tab == 2
              ? const MonthlySummaryWidget(role: 'ADMIN')
              : RefreshIndicator(
                  onRefresh: _loadAll,
                  child: _loading
                      ? const Center(child: CircularProgressIndicator())
                      : _buildTabContent(),
                ),
        ),
      ],
    );
  }

  Widget _buildTabContent() {
    switch (_tab) {
      case 0:
        return _buildUsersTab();
      case 1:
        return _buildReportsTab();
      case 3:
        return _buildMessagesTab();
      case 4:
      default:
        return _buildConfirmationsTab();
    }
  }

  Widget _buildUsersTab() {
    final summary =
        _hierarchyTree?['summary'] as Map<String, dynamic>? ?? {};
    final tree = _hierarchyTree?['tree'] as List<dynamic>? ?? [];

    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        Row(
          children: [
            Expanded(
              child: SegmentedButton<bool>(
                segments: const [
                  ButtonSegment(value: false, label: Text('Directory')),
                  ButtonSegment(value: true, label: Text('Org Tree')),
                ],
                selected: {_showTree},
                onSelectionChanged: (s) => setState(() => _showTree = s.first),
              ),
            ),
            const SizedBox(width: 8),
            ElevatedButton.icon(
              onPressed: _showCreateUserDialog,
              icon: const Icon(Icons.person_add, size: 16),
              label: const Text('Create'),
            ),
          ],
        ),
        const SizedBox(height: 10),
        if (_showTree) ...[
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              Chip(label: Text('States: ${summary['totalStates'] ?? 0}')),
              Chip(label: Text('Zones: ${summary['totalZones'] ?? 0}')),
              Chip(label: Text('Districts: ${summary['totalDistricts'] ?? 0}')),
              Chip(
                  label: Text(
                      'Coordinators: ${summary['totalCoordinators'] ?? 0}')),
            ],
          ),
          const SizedBox(height: 10),
          ...tree.map((s) {
            final zones = s['zones'] as List<dynamic>? ?? [];
            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ExpansionTile(
                title: Text(
                  '${s['name']} (${s['zonesCount'] ?? zones.length} zones)',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                subtitle: Text(
                  'State Leader: ${s['stateLeader']?['name'] ?? 'Unassigned'}',
                ),
                children: zones.map((z) {
                  final dists = z['districts'] as List<dynamic>? ?? [];
                  return ExpansionTile(
                    title: Text('  ${z['name']}'),
                    subtitle: Text(
                      '  Zonal Leader: ${z['zonalLeader']?['name'] ?? 'Unassigned'}',
                    ),
                    children: dists
                        .map((d) => ListTile(
                              dense: true,
                              title: Text('    ${d['name']}'),
                              trailing:
                                  Text('${d['coordinatorsCount'] ?? 0} coords'),
                            ))
                        .toList(),
                  );
                }).toList(),
              ),
            );
          }),
        ] else ...[
          TextField(
            decoration: const InputDecoration(
              hintText: 'Search name, username, phone...',
              prefixIcon: Icon(Icons.search, size: 18),
              isDense: true,
            ),
            onChanged: (v) {
              _userSearch = v;
              _loadAll();
            },
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: DropdownButtonFormField<String>(
                  initialValue: _userRole,
                  isDense: true,
                  decoration: const InputDecoration(labelText: 'Role'),
                  items: const [
                    DropdownMenuItem(value: 'ALL', child: Text('All')),
                    DropdownMenuItem(
                        value: 'STATE_LEADER', child: Text('State Leader')),
                    DropdownMenuItem(
                        value: 'ZONE_LEADER', child: Text('Zonal Leader')),
                    DropdownMenuItem(
                        value: 'COORDINATOR', child: Text('Coordinator')),
                    DropdownMenuItem(value: 'ADMIN', child: Text('Admin')),
                  ],
                  onChanged: (v) {
                    _userRole = v ?? 'ALL';
                    _loadAll();
                  },
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: DropdownButtonFormField<String>(
                  initialValue: _userStatus,
                  isDense: true,
                  decoration: const InputDecoration(labelText: 'Status'),
                  items: const [
                    DropdownMenuItem(value: 'ALL', child: Text('All')),
                    DropdownMenuItem(value: 'ACTIVE', child: Text('Active')),
                    DropdownMenuItem(
                        value: 'INACTIVE', child: Text('Inactive')),
                  ],
                  onChanged: (v) {
                    _userStatus = v ?? 'ALL';
                    _loadAll();
                  },
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          ..._users.map((u) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              '${u.name} (@${u.username})',
                              style:
                                  const TextStyle(fontWeight: FontWeight.w700),
                            ),
                          ),
                          RoleBadge(role: u.role.value),
                        ],
                      ),
                      Text(
                        '${u.displayState ?? ''} • ${u.displayZone ?? ''} • ${u.displayDistrict ?? ''}',
                        style: TextStyle(
                            fontSize: 12, color: Colors.grey.shade600),
                      ),
                      const SizedBox(height: 6),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            u.isActive ? 'Active' : 'Deactivated',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: u.isActive ? Colors.green : Colors.red,
                            ),
                          ),
                          Row(
                            children: [
                              TextButton(
                                onPressed: () => _showEditUserDialog(u),
                                child: const Text('Edit'),
                              ),
                              TextButton(
                                onPressed: () => _showResetPasswordDialog(u),
                                child: const Text('Reset Pass'),
                              ),
                              if (u.role != UserRole.admin)
                                TextButton(
                                  onPressed: () => _toggleUserStatus(u),
                                  style: TextButton.styleFrom(
                                    foregroundColor:
                                        u.isActive ? Colors.red : Colors.green,
                                  ),
                                  child: Text(
                                      u.isActive ? 'Deactivate' : 'Activate'),
                                ),
                            ],
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              )),
        ],
      ],
    );
  }

  Widget _buildReportsTab() {
    final summary = _workload?['summary'] as Map<String, dynamic>? ?? {};
    final states = _workload?['stateBreakdown'] as List<dynamic>? ?? [];

    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            Chip(label: Text('Forms: ${summary['totalForms'] ?? 0}')),
            Chip(label: Text('Pending: ${summary['pendingForms'] ?? 0}')),
            Chip(label: Text('Pending Calls: ${summary['pendingCalls'] ?? 0}')),
            Chip(label: Text('Locked: ${summary['answeredLocked'] ?? 0}')),
          ],
        ),
        if (states.isNotEmpty) ...[
          const SizedBox(height: 8),
          DropdownButtonFormField<String>(
            initialValue: _geoState,
            decoration: const InputDecoration(labelText: 'Filter by State'),
            items: [
              const DropdownMenuItem(value: 'ALL', child: Text('All States')),
              ...states.map((s) => DropdownMenuItem(
                    value: s['state'].toString(),
                    child: Text(
                        '${s['state']} (${s['totalForms'] ?? 0} forms)'),
                  )),
            ],
            onChanged: (v) {
              _geoState = v ?? 'ALL';
              _geoZone = 'ALL';
              _geoDistrict = 'ALL';
              _geoPart = 'ALL';
              _loadAll();
            },
          ),
          if (_geoZones.isNotEmpty) ...[
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: DropdownButtonFormField<String>(
                    initialValue: _geoZones.contains(_geoZone) ? _geoZone : 'ALL',
                    isDense: true,
                    decoration: const InputDecoration(labelText: 'Zone'),
                    items: [
                      const DropdownMenuItem(
                          value: 'ALL', child: Text('All Zones')),
                      ..._geoZones.map((z) =>
                          DropdownMenuItem(value: z, child: Text(z))),
                    ],
                    onChanged: (v) {
                      _geoZone = v ?? 'ALL';
                      _geoDistrict = 'ALL';
                      _geoPart = 'ALL';
                      _loadAll();
                    },
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: DropdownButtonFormField<String>(
                    initialValue: _geoDistricts.contains(_geoDistrict)
                        ? _geoDistrict
                        : 'ALL',
                    isDense: true,
                    decoration: const InputDecoration(labelText: 'District'),
                    items: [
                      const DropdownMenuItem(
                          value: 'ALL', child: Text('All Districts')),
                      ..._geoDistricts.map((d) =>
                          DropdownMenuItem(value: d, child: Text(d))),
                    ],
                    onChanged: (v) {
                      _geoDistrict = v ?? 'ALL';
                      _loadAll();
                    },
                  ),
                ),
              ],
            ),
          ],
          if (_geoParts.isNotEmpty) ...[
            const SizedBox(height: 8),
            DropdownButtonFormField<String>(
              initialValue: _geoParts.contains(_geoPart) ? _geoPart : 'ALL',
              isDense: true,
              decoration: const InputDecoration(labelText: 'Part / Division'),
              items: [
                const DropdownMenuItem(value: 'ALL', child: Text('All Parts')),
                ..._geoParts
                    .map((p) => DropdownMenuItem(value: p, child: Text(p))),
              ],
              onChanged: (v) {
                _geoPart = v ?? 'ALL';
                _loadAll();
              },
            ),
          ],
        ],
        const SizedBox(height: 12),
        ..._reports.map((r) => Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ListTile(
                title: Text('${r.reportId} • ${r.title}',
                    style: const TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('${r.coordinatorName} • ${r.state ?? ''}'),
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
                    reviewerRole: 'ADMIN',
                    onReviewed: _loadAll,
                  ),
                  child: const Text('Review'),
                ),
              ),
            )),
      ],
    );
  }

  Widget _buildMessagesTab() {
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text('Send Announcement / Message',
                    style:
                        TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: _msgTarget,
                  decoration: const InputDecoration(labelText: 'Target Group'),
                  items: const [
                    DropdownMenuItem(
                        value: 'COORDINATOR', child: Text('All Coordinators')),
                    DropdownMenuItem(
                        value: 'STATE_LEADER',
                        child: Text('All State Leaders')),
                    DropdownMenuItem(value: 'BOTH', child: Text('All Teams')),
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
                  onPressed: () async {
                    if (_msgTitleCtrl.text.trim().isEmpty ||
                        _msgBodyCtrl.text.trim().isEmpty) {
                      return;
                    }
                    await ApiServices.sendNotification(
                      targetGroup: _msgTarget,
                      title: _msgTitleCtrl.text.trim(),
                      message: _msgBodyCtrl.text.trim(),
                    );
                    _msgTitleCtrl.clear();
                    _msgBodyCtrl.clear();
                    _loadAll();
                  },
                  child: const Text('Send Message'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        ..._messages.map((m) => Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ListTile(
                title: Text(m.title,
                    style: const TextStyle(fontWeight: FontWeight.w600)),
                subtitle: Text(m.message),
                trailing: Text(m.isRead ? 'Read' : 'Unread'),
              ),
            )),
      ],
    );
  }

  Widget _buildConfirmationsTab() {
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
                          onPressed: () async {
                            final fb = TextEditingController();
                            await showDialog(
                              context: context,
                              builder: (ctx) => AlertDialog(
                                title: const Text('Review Proposal'),
                                content: TextField(
                                  controller: fb,
                                  decoration: const InputDecoration(
                                      labelText: 'Admin Feedback'),
                                ),
                                actions: [
                                  TextButton(
                                    onPressed: () => Navigator.pop(ctx),
                                    child: const Text('Cancel'),
                                  ),
                                  OutlinedButton(
                                    onPressed: () async {
                                      await ApiServices.reviewConfirmation(
                                        c.id,
                                        status: 'REJECTED',
                                        adminFeedback: fb.text.trim(),
                                      );
                                      if (ctx.mounted) Navigator.pop(ctx);
                                      _loadAll();
                                    },
                                    child: const Text('Reject'),
                                  ),
                                  ElevatedButton(
                                    onPressed: () async {
                                      await ApiServices.reviewConfirmation(
                                        c.id,
                                        status: 'APPROVED',
                                        adminFeedback: fb.text.trim(),
                                      );
                                      if (ctx.mounted) Navigator.pop(ctx);
                                      _loadAll();
                                    },
                                    child: const Text('Approve'),
                                  ),
                                ],
                              ),
                            );
                          },
                          child: const Text('Review'),
                        )
                      : FormStatusBadge(status: c.status),
                ),
              ))
          .toList(),
    );
  }
}

