import 'dart:async';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../l10n/translations.dart';
import '../models/report_model.dart';
import '../models/user_model.dart';
import '../providers/app_settings_provider.dart';
import '../providers/auth_provider.dart';
import '../services/api_services.dart';
import '../widgets/notifications_sheet.dart';
import '../widgets/status_badges.dart';
import 'admin/admin_calendar_screen.dart';
import 'admin/admin_calling_center_screen.dart';
import 'admin/admin_completed_verifications_screen.dart';
import 'admin/admin_dashboard_screen.dart';
import 'admin/admin_meetings_screen.dart';
import 'admin/admin_previous_meetings_screen.dart';
import 'coordinator/after_meeting_screen.dart';
import 'coordinator/attendance_screen.dart';
import 'coordinator/confirmations_screen.dart';
import 'coordinator/coordinator_dashboard_screen.dart';
import 'coordinator/received_meetings_screen.dart';
import 'coordinator/verification_wizard_screen.dart';
import 'find_people_screen.dart';
import 'leader/assigned_meetings_screen.dart';
import 'leader/leader_dashboard_screen.dart';
import 'profile_screen.dart';

class _NavTarget {
  final String key;
  final String title;
  final IconData icon;
  final WidgetBuilder builder;

  const _NavTarget({
    required this.key,
    required this.title,
    required this.icon,
    required this.builder,
  });
}

class MainShell extends StatefulWidget {
  const MainShell({super.key});

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  String _activeKey = 'home';
  List<NotificationItem> _notifications = [];
  Timer? _notifTimer;

  @override
  void initState() {
    super.initState();
    _fetchNotifications();
    _notifTimer = Timer.periodic(const Duration(seconds: 60), (_) {
      if (mounted) _fetchNotifications();
    });
  }

  @override
  void dispose() {
    _notifTimer?.cancel();
    super.dispose();
  }

  Future<void> _fetchNotifications() async {
    try {
      final list = await ApiServices.getNotifications();
      if (mounted) setState(() => _notifications = list);
    } catch (_) {}
  }

  List<_NavTarget> _targetsForRole(UserRole role, String lang) {
    switch (role) {
      case UserRole.admin:
        return [
          _NavTarget(
            key: 'home',
            title: AppTranslations.t('Dashboard', lang),
            icon: Icons.dashboard_rounded,
            builder: (_) => const AdminDashboardScreen(initialTab: 0),
          ),
          _NavTarget(
            key: 'calendar',
            title: AppTranslations.t('Calendar', lang),
            icon: Icons.calendar_month,
            builder: (_) => const AdminCalendarScreen(),
          ),
          _NavTarget(
            key: 'meetings',
            title: 'Meeting Management',
            icon: Icons.event_note,
            builder: (_) => const AdminMeetingsScreen(),
          ),
          _NavTarget(
            key: 'reports',
            title: AppTranslations.t('Submitted Reports', lang),
            icon: Icons.assignment_turned_in,
            builder: (_) => const AdminDashboardScreen(initialTab: 1),
          ),
          _NavTarget(
            key: 'calling',
            title: AppTranslations.t('AI Calling Center', lang),
            icon: Icons.phone_in_talk,
            builder: (_) => const AdminCallingCenterScreen(),
          ),
          _NavTarget(
            key: 'verifications',
            title: AppTranslations.t('Completed Verifications', lang),
            icon: Icons.verified,
            builder: (_) => const AdminCompletedVerificationsScreen(),
          ),
          _NavTarget(
            key: 'previous',
            title: AppTranslations.t('Previous Meeting Preview', lang),
            icon: Icons.history_edu,
            builder: (_) => const AdminPreviousMeetingsScreen(),
          ),
          _NavTarget(
            key: 'people',
            title: AppTranslations.t('Find People', lang),
            icon: Icons.people_alt,
            builder: (_) => const FindPeopleScreen(),
          ),
          _NavTarget(
            key: 'profile',
            title: AppTranslations.t('My Profile', lang),
            icon: Icons.person,
            builder: (_) => const ProfileScreen(),
          ),
        ];

      case UserRole.coordinator:
        return [
          _NavTarget(
            key: 'home',
            title: AppTranslations.t('Dashboard', lang),
            icon: Icons.dashboard_rounded,
            builder: (_) => CoordinatorDashboardScreen(
              onOpenReceivedMeetings: () =>
                  setState(() => _activeKey = 'received'),
              onOpenConfirmations: () =>
                  setState(() => _activeKey = 'confirmations'),
            ),
          ),
          _NavTarget(
            key: 'received',
            title: 'Received Meetings',
            icon: Icons.inbox,
            builder: (_) => const ReceivedMeetingsScreen(),
          ),
          _NavTarget(
            key: 'verify',
            title: AppTranslations.t('Verification Sheet', lang),
            icon: Icons.fact_check,
            builder: (_) => const VerificationWizardScreen(),
          ),
          _NavTarget(
            key: 'attendance',
            title: AppTranslations.t('Attendance', lang),
            icon: Icons.how_to_reg,
            builder: (_) => const CoordinatorAttendanceScreen(),
          ),
          _NavTarget(
            key: 'after',
            title: AppTranslations.t('After Meeting', lang),
            icon: Icons.rate_review,
            builder: (_) => const CoordinatorAfterMeetingScreen(),
          ),
          _NavTarget(
            key: 'confirmations',
            title: AppTranslations.t('Confirmations', lang),
            icon: Icons.event_available,
            builder: (_) => const CoordinatorConfirmationsScreen(),
          ),
          _NavTarget(
            key: 'profile',
            title: AppTranslations.t('My Profile', lang),
            icon: Icons.person,
            builder: (_) => const ProfileScreen(),
          ),
        ];

      case UserRole.stateLeader:
      case UserRole.zoneLeader:
        final isState = role == UserRole.stateLeader;
        return [
          _NavTarget(
            key: 'home',
            title: AppTranslations.t('Dashboard', lang),
            icon: Icons.dashboard_rounded,
            builder: (_) => LeaderDashboardScreen(isStateLeader: isState),
          ),
          _NavTarget(
            key: 'assigned',
            title: 'Assigned Meetings',
            icon: Icons.assignment,
            builder: (_) => const LeaderAssignedMeetingsScreen(),
          ),
          _NavTarget(
            key: 'people',
            title: AppTranslations.t('Find People', lang),
            icon: Icons.people_alt,
            builder: (_) => const FindPeopleScreen(),
          ),
          _NavTarget(
            key: 'profile',
            title: AppTranslations.t('My Profile', lang),
            icon: Icons.person,
            builder: (_) => const ProfileScreen(),
          ),
        ];
    }
  }

  List<_NavTarget> _bottomTargets(UserRole role, List<_NavTarget> all) {
    if (role == UserRole.admin) {
      return [
        all.firstWhere((t) => t.key == 'calendar'),
        all.firstWhere((t) => t.key == 'meetings'),
        all.firstWhere((t) => t.key == 'reports'),
        all.firstWhere((t) => t.key == 'calling'),
        all.firstWhere((t) => t.key == 'home'),
      ];
    }
    if (role == UserRole.coordinator) {
      return all.take(5).toList();
    }
    return all;
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final settings = context.watch<AppSettingsProvider>();
    final user = auth.user!;
    final targets = _targetsForRole(user.role, settings.lang);
    final current = targets.firstWhere(
      (t) => t.key == _activeKey,
      orElse: () => targets.first,
    );
    final bottomItems = _bottomTargets(user.role, targets);
    final bottomIdx = bottomItems.indexWhere((t) => t.key == current.key);
    final unread = _notifications.where((n) => !n.isRead).length;

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              current.title,
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
            ),
            Text(
              AppTranslations.formatRoleName(user.role.value),
              style: TextStyle(fontSize: 11, color: Colors.grey.shade600),
            ),
          ],
        ),
        actions: [
          PopupMenuButton<String>(
            icon: const Icon(Icons.translate, size: 20),
            tooltip: 'Language',
            onSelected: (l) => settings.setLang(l),
            itemBuilder: (_) => const [
              PopupMenuItem(value: 'en', child: Text('English')),
              PopupMenuItem(value: 'te', child: Text('తెలుగు (Telugu)')),
              PopupMenuItem(value: 'hi', child: Text('हिंदी (Hindi)')),
            ],
          ),
          IconButton(
            icon: Icon(
              settings.themeMode == ThemeMode.dark
                  ? Icons.light_mode
                  : Icons.dark_mode,
              size: 20,
            ),
            onPressed: () => settings.toggleTheme(),
          ),
          Stack(
            alignment: Alignment.center,
            children: [
              IconButton(
                icon: const Icon(Icons.notifications_outlined, size: 22),
                onPressed: () => showNotificationsSheet(
                  context,
                  notifications: _notifications,
                  onUpdated: _fetchNotifications,
                ),
              ),
              if (unread > 0)
                Positioned(
                  right: 8,
                  top: 8,
                  child: Container(
                    padding: const EdgeInsets.all(4),
                    decoration: const BoxDecoration(
                      color: Colors.red,
                      shape: BoxShape.circle,
                    ),
                    child: Text(
                      unread > 9 ? '9+' : '$unread',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 9,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
      drawer: Drawer(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.all(16),
                child: Row(
                  children: [
                    CircleAvatar(
                      radius: 22,
                      backgroundColor: const Color(0xFF2563EB),
                      child: Text(
                        user.name.isNotEmpty ? user.name[0].toUpperCase() : 'U',
                        style: const TextStyle(
                            color: Colors.white, fontWeight: FontWeight.w700),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            user.name,
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                          Text('@${user.username}',
                              style: const TextStyle(fontSize: 12)),
                          const SizedBox(height: 4),
                          RoleBadge(role: user.role.value),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const Divider(height: 1),
              Expanded(
                child: ListView(
                  children: targets.map((t) {
                    final selected = t.key == current.key;
                    return ListTile(
                      selected: selected,
                      leading: Icon(t.icon),
                      title: Text(t.title),
                      onTap: () {
                        setState(() => _activeKey = t.key);
                        Navigator.pop(context);
                      },
                    );
                  }).toList(),
                ),
              ),
              const Divider(height: 1),
              ListTile(
                leading: const Icon(Icons.logout, color: Colors.red),
                title: Text(
                  AppTranslations.t('Logout', settings.lang),
                  style: const TextStyle(color: Colors.red),
                ),
                onTap: () async {
                  Navigator.pop(context);
                  await auth.signOut();
                },
              ),
            ],
          ),
        ),
      ),
      body: current.builder(context),
      bottomNavigationBar: NavigationBar(
        selectedIndex: bottomIdx >= 0 ? bottomIdx : 0,
        onDestinationSelected: (idx) {
          setState(() => _activeKey = bottomItems[idx].key);
        },
        destinations: bottomItems
            .map((t) => NavigationDestination(
                  icon: Icon(t.icon),
                  label: t.title.split(' ').first,
                ))
            .toList(),
      ),
    );
  }
}

