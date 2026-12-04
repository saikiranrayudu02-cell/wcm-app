import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../models/user_model.dart';
import '../providers/auth_provider.dart';
import '../services/api_services.dart';
import '../widgets/status_badges.dart';

class FindPeopleScreen extends StatefulWidget {
  const FindPeopleScreen({super.key});

  @override
  State<FindPeopleScreen> createState() => _FindPeopleScreenState();
}

class _FindPeopleScreenState extends State<FindPeopleScreen> {
  final _searchCtrl = TextEditingController();
  String _roleFilter = 'ALL';
  bool _loading = true;
  List<AppUser> _users = [];
  Timer? _debounce;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final list = await ApiServices.getUsers(
        search: _searchCtrl.text.trim(),
        role: _roleFilter,
      );
      if (mounted) setState(() => _users = list);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to load people: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _onSearchChanged(String _) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 300), _load);
  }

  Future<void> _openCandidateProfile(AppUser user) async {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => _CandidateProfileSheet(user: user),
    );
  }

  @override
  Widget build(BuildContext context) {
    final callerRole = context.watch<AuthProvider>().user?.role;

    final roleOptions = <DropdownMenuItem<String>>[
      const DropdownMenuItem(value: 'ALL', child: Text('All Roles')),
      if (callerRole == UserRole.admin)
        const DropdownMenuItem(
            value: 'STATE_LEADER', child: Text('State Leader')),
      if (callerRole == UserRole.admin || callerRole == UserRole.stateLeader)
        const DropdownMenuItem(value: 'ZONE_LEADER', child: Text('Zonal Leader')),
      const DropdownMenuItem(value: 'COORDINATOR', child: Text('Coordinator')),
      if (callerRole == UserRole.admin)
        const DropdownMenuItem(value: 'ADMIN', child: Text('Admin')),
    ];

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            children: [
              TextField(
                controller: _searchCtrl,
                onChanged: _onSearchChanged,
                decoration: InputDecoration(
                  hintText: 'Search by name, username, or phone...',
                  prefixIcon: const Icon(Icons.search),
                  suffixIcon: _searchCtrl.text.isNotEmpty
                      ? IconButton(
                          icon: const Icon(Icons.clear),
                          onPressed: () {
                            _searchCtrl.clear();
                            _load();
                          },
                        )
                      : null,
                ),
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: _roleFilter,
                decoration: const InputDecoration(labelText: 'Filter by Role'),
                items: roleOptions,
                onChanged: (v) {
                  setState(() => _roleFilter = v ?? 'ALL');
                  _load();
                },
              ),
            ],
          ),
        ),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : RefreshIndicator(
                  onRefresh: _load,
                  child: _users.isEmpty
                      ? ListView(
                          children: const [
                            Padding(
                              padding: EdgeInsets.all(32),
                              child: Center(child: Text('No people found.')),
                            ),
                          ],
                        )
                      : ListView.separated(
                          padding: const EdgeInsets.fromLTRB(14, 0, 14, 16),
                          itemCount: _users.length,
                          separatorBuilder: (_, _) =>
                              const SizedBox(height: 8),
                          itemBuilder: (ctx, i) {
                            final u = _users[i];
                            return Card(
                              child: ListTile(
                                onTap: () => _openCandidateProfile(u),
                                leading: CircleAvatar(
                                  backgroundColor: const Color(0xFF2563EB),
                                  child: Text(
                                    u.name.isNotEmpty
                                        ? u.name[0].toUpperCase()
                                        : 'U',
                                    style: const TextStyle(
                                        color: Colors.white,
                                        fontWeight: FontWeight.w700),
                                  ),
                                ),
                                title: Row(
                                  children: [
                                    Expanded(
                                      child: Text(
                                        u.name,
                                        style: const TextStyle(
                                            fontWeight: FontWeight.w700),
                                      ),
                                    ),
                                    RoleBadge(role: u.role.value),
                                  ],
                                ),
                                subtitle: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text('@${u.username} • ${u.phoneNumber ?? 'No phone'}'),
                                    Text(
                                      '${u.displayState ?? u.state ?? '—'} | ${u.displayZone ?? u.zone ?? '—'} | ${u.reportsCount} reports',
                                      style: TextStyle(
                                          fontSize: 11,
                                          color: Colors.grey.shade600),
                                    ),
                                  ],
                                ),
                                trailing: u.phoneNumber != null &&
                                        u.phoneNumber!.isNotEmpty
                                    ? IconButton(
                                        icon: const Icon(Icons.call,
                                            color: Color(0xFF059669)),
                                        onPressed: () => launchUrl(
                                          Uri.parse('tel:${u.phoneNumber}'),
                                        ),
                                      )
                                    : null,
                              ),
                            );
                          },
                        ),
                ),
        ),
      ],
    );
  }
}

class _CandidateProfileSheet extends StatefulWidget {
  final AppUser user;
  const _CandidateProfileSheet({required this.user});

  @override
  State<_CandidateProfileSheet> createState() => _CandidateProfileSheetState();
}

class _CandidateProfileSheetState extends State<_CandidateProfileSheet> {
  Map<String, dynamic>? _detail;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final res = await ApiServices.getUserDetail(widget.user.id);
      if (mounted) setState(() => _detail = res);
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    final reports = _detail?['meetingReports'] as List<dynamic>? ?? [];
    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.72,
      maxChildSize: 0.92,
      builder: (_, scrollCtrl) => ListView(
        controller: scrollCtrl,
        padding: const EdgeInsets.all(18),
        children: [
          Center(
            child: Container(
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: Colors.grey.shade400,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              CircleAvatar(
                radius: 28,
                backgroundColor: const Color(0xFF2563EB),
                child: Text(
                  widget.user.name.isNotEmpty
                      ? widget.user.name[0].toUpperCase()
                      : 'U',
                  style: const TextStyle(color: Colors.white, fontSize: 20),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      widget.user.name,
                      style: const TextStyle(
                          fontSize: 18, fontWeight: FontWeight.w700),
                    ),
                    Text('@${widget.user.username}'),
                    const SizedBox(height: 4),
                    RoleBadge(role: widget.user.role.value),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Phone: ${widget.user.phoneNumber ?? '—'}'),
                  Text('Email: ${widget.user.email ?? '—'}'),
                  Text('State: ${widget.user.displayState ?? widget.user.state ?? '—'}'),
                  Text('Zone: ${widget.user.displayZone ?? widget.user.zone ?? '—'}'),
                  Text('Part: ${widget.user.part ?? '—'}'),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              if (widget.user.phoneNumber != null &&
                  widget.user.phoneNumber!.isNotEmpty)
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: () =>
                        launchUrl(Uri.parse('tel:${widget.user.phoneNumber}')),
                    icon: const Icon(Icons.call, size: 16),
                    label: const Text('Call'),
                  ),
                ),
              if (widget.user.email != null && widget.user.email!.isNotEmpty) ...[
                const SizedBox(width: 10),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () =>
                        launchUrl(Uri.parse('mailto:${widget.user.email}')),
                    icon: const Icon(Icons.email_outlined, size: 16),
                    label: const Text('Email'),
                  ),
                ),
              ],
            ],
          ),
          const SizedBox(height: 16),
          Text(
            'Meeting Reports (${reports.length})',
            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 8),
          if (_loading)
            const Center(child: CircularProgressIndicator())
          else if (reports.isEmpty)
            const Text('No reports found.')
          else
            ...reports.map((r) {
              final m = Map<String, dynamic>.from(r as Map);
              return Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  title: Text(m['reportId']?.toString() ?? ''),
                  subtitle: Text(
                    m['attendanceRecord']?['location']?.toString() ?? '',
                  ),
                  trailing: FormStatusBadge(
                      status: m['status']?.toString() ?? 'PENDING'),
                ),
              );
            }),
        ],
      ),
    );
  }
}

