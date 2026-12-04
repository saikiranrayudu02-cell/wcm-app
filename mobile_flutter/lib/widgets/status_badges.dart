import 'package:flutter/material.dart';
import '../l10n/translations.dart';

class RoleBadge extends StatelessWidget {
  final String? role;
  const RoleBadge({super.key, required this.role});

  @override
  Widget build(BuildContext context) {
    final label = AppTranslations.formatRoleBadge(role);
    Color bg;
    Color fg;
    switch (role) {
      case 'ADMIN':
        bg = const Color(0xFFFEE2E2);
        fg = const Color(0xFFB91C1C);
        break;
      case 'STATE_LEADER':
        bg = const Color(0xFFEDE9FE);
        fg = const Color(0xFF6D28D9);
        break;
      case 'ZONE_LEADER':
        bg = const Color(0xFFDBEAFE);
        fg = const Color(0xFF1D4ED8);
        break;
      default:
        bg = const Color(0xFFD1FAE5);
        fg = const Color(0xFF047857);
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(6),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: fg,
          fontSize: 10,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.4,
        ),
      ),
    );
  }
}

class FormStatusBadge extends StatelessWidget {
  final String status;
  final String? prefix;

  const FormStatusBadge({super.key, required this.status, this.prefix});

  @override
  Widget build(BuildContext context) {
    final s = status.toUpperCase();
    Color bg;
    Color fg;
    String label;

    switch (s) {
      case 'COMPLETED':
      case 'APPROVED':
      case 'CONFIRMED':
        bg = const Color(0xFFD1FAE5);
        fg = const Color(0xFF065F46);
        label = s == 'COMPLETED' ? 'Approved' : s[0] + s.substring(1).toLowerCase();
        break;
      case 'SUBMITTED':
        bg = const Color(0xFFDBEAFE);
        fg = const Color(0xFF1E40AF);
        label = 'Submitted';
        break;
      case 'FORWARDED_TO_STATE':
        bg = const Color(0xFFEDE9FE);
        fg = const Color(0xFF5B21B6);
        label = 'At State Leader';
        break;
      case 'FORWARDED_TO_ADMIN':
        bg = const Color(0xFFE0E7FF);
        fg = const Color(0xFF3730A3);
        label = 'At Admin';
        break;
      case 'REJECTED':
      case 'CANCELLED':
        bg = const Color(0xFFFEE2E2);
        fg = const Color(0xFF991B1B);
        label = s[0] + s.substring(1).toLowerCase();
        break;
      case 'ON_HOLD':
        bg = const Color(0xFFFEF3C7);
        fg = const Color(0xFF92400E);
        label = 'On Hold';
        break;
      default:
        bg = const Color(0xFFF4F4F5);
        fg = const Color(0xFF52525B);
        label = s.replaceAll('_', ' ');
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(6),
      ),
      child: Text(
        prefix != null ? '$prefix: $label' : label,
        style: TextStyle(
          color: fg,
          fontSize: 11,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}

class MeetingStatusBadge extends StatelessWidget {
  final String status;
  const MeetingStatusBadge({super.key, required this.status});

  @override
  Widget build(BuildContext context) {
    final s = status.toUpperCase();
    Color bg;
    Color fg;
    switch (s) {
      case 'COMPLETED':
        bg = const Color(0xFFD1FAE5);
        fg = const Color(0xFF065F46);
        break;
      case 'IN_PROGRESS':
      case 'SELF_HANDLED_BY_LEADER':
        bg = const Color(0xFFDBEAFE);
        fg = const Color(0xFF1E40AF);
        break;
      case 'FORWARDED_TO_COORDINATOR':
      case 'RECEIVED_BY_COORDINATOR':
        bg = const Color(0xFFEDE9FE);
        fg = const Color(0xFF5B21B6);
        break;
      case 'CANCELLED':
        bg = const Color(0xFFFEE2E2);
        fg = const Color(0xFF991B1B);
        break;
      default:
        bg = const Color(0xFFFEF3C7);
        fg = const Color(0xFF92400E);
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(6),
      ),
      child: Text(
        s.replaceAll('_', ' '),
        style: TextStyle(
          color: fg,
          fontSize: 10,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

