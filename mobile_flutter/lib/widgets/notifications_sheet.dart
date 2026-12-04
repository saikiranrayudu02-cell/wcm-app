import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../models/report_model.dart';
import '../services/api_services.dart';

Future<void> showNotificationsSheet(
  BuildContext context, {
  required List<NotificationItem> notifications,
  required VoidCallback onUpdated,
}) async {
  await showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (ctx) => _NotificationsSheetContent(
      initialNotifications: notifications,
      onUpdated: onUpdated,
    ),
  );
}

class _NotificationsSheetContent extends StatefulWidget {
  final List<NotificationItem> initialNotifications;
  final VoidCallback onUpdated;

  const _NotificationsSheetContent({
    required this.initialNotifications,
    required this.onUpdated,
  });

  @override
  State<_NotificationsSheetContent> createState() =>
      _NotificationsSheetContentState();
}

class _NotificationsSheetContentState
    extends State<_NotificationsSheetContent> {
  late List<NotificationItem> _items;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _items = List.from(widget.initialNotifications);
  }

  Future<void> _markAllRead() async {
    setState(() => _busy = true);
    try {
      await ApiServices.markNotificationRead('all');
      final fresh = await ApiServices.getNotifications();
      if (mounted) {
        setState(() => _items = fresh);
      }
      widget.onUpdated();
    } catch (_) {}
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _markOneRead(NotificationItem item) async {
    if (item.isRead) return;
    try {
      await ApiServices.markNotificationRead(item.id);
      final fresh = await ApiServices.getNotifications();
      if (mounted) setState(() => _items = fresh);
      widget.onUpdated();
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final unread = _items.where((n) => !n.isRead).length;
    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.72,
      minChildSize: 0.4,
      maxChildSize: 0.92,
      builder: (context, scrollController) => Column(
        children: [
          const SizedBox(height: 8),
          Container(
            width: 40,
            height: 4,
            decoration: BoxDecoration(
              color: Colors.grey.shade400,
              borderRadius: BorderRadius.circular(2),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: Row(
              children: [
                Text(
                  'Notifications ($unread unread)',
                  style: const TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const Spacer(),
                if (unread > 0)
                  TextButton(
                    onPressed: _busy ? null : _markAllRead,
                    child: const Text('Mark all read'),
                  ),
              ],
            ),
          ),
          const Divider(height: 1),
          Expanded(
            child: _items.isEmpty
                ? const Center(child: Text('No notifications yet.'))
                : ListView.separated(
                    controller: scrollController,
                    itemCount: _items.length,
                    separatorBuilder: (_, _) => const Divider(height: 1),
                    itemBuilder: (ctx, idx) {
                      final n = _items[idx];
                      final dateStr = n.createdAt != null
                          ? DateFormat('dd MMM, hh:mm a')
                              .format(n.createdAt!.toLocal())
                          : '';
                      return ListTile(
                        onTap: () => _markOneRead(n),
                        tileColor: n.isRead
                            ? null
                            : Theme.of(context)
                                .colorScheme
                                .primary
                                .withValues(alpha: 0.06),
                        leading: CircleAvatar(
                          backgroundColor: n.isRead
                              ? Colors.grey.shade200
                              : Theme.of(context)
                                  .colorScheme
                                  .primary
                                  .withValues(alpha: 0.15),
                          child: Icon(
                            n.isRead
                                ? Icons.notifications_none
                                : Icons.notifications_active,
                            size: 20,
                            color: n.isRead
                                ? Colors.grey
                                : Theme.of(context).colorScheme.primary,
                          ),
                        ),
                        title: Text(
                          n.title,
                          style: TextStyle(
                            fontWeight:
                                n.isRead ? FontWeight.w500 : FontWeight.w700,
                            fontSize: 14,
                          ),
                        ),
                        subtitle: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const SizedBox(height: 3),
                            Text(n.message, style: const TextStyle(fontSize: 13)),
                            const SizedBox(height: 4),
                            Text(
                              'From: ${n.sender?['username'] ?? 'System'} • $dateStr',
                              style: TextStyle(
                                fontSize: 11,
                                color: Colors.grey.shade600,
                              ),
                            ),
                          ],
                        ),
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }
}

