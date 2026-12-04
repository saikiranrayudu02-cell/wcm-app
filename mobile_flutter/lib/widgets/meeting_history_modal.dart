import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../models/report_model.dart';
import 'status_badges.dart';

Future<void> showMeetingHistorySheet(
  BuildContext context,
  MeetingItem meeting,
) async {
  await showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (ctx) => DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.7,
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
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      meeting.organizerName,
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Ref: ${meeting.referenceCode ?? meeting.id}',
                      style: TextStyle(fontSize: 12, color: Colors.grey.shade600),
                    ),
                  ],
                ),
              ),
              MeetingStatusBadge(status: meeting.status),
            ],
          ),
          const SizedBox(height: 12),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Date: ${meeting.meetingDate}'),
                  Text('Territory: ${meeting.state} • ${meeting.district}'),
                  if (meeting.currentAssignee != null)
                    Text(
                      'Current Assignee: ${meeting.currentAssignee!['name']} (${meeting.currentAssignee!['role']})',
                    ),
                  if (meeting.remarks != null && meeting.remarks!.isNotEmpty)
                    Text('Remarks: ${meeting.remarks}'),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          const Text(
            'Assignment Timeline',
            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 10),
          if (meeting.assignmentHistory.isEmpty)
            const Text('No assignment transitions recorded yet.')
          else
            ...meeting.assignmentHistory.map((h) {
              final item = Map<String, dynamic>.from(h as Map);
              final action = item['action']?.toString() ?? 'UPDATED';
              final fromUser = item['fromUser']?['name']?.toString();
              final toUser = item['toUser']?['name']?.toString();
              final note = item['remarks']?.toString();
              final ts = item['createdAt'] != null
                  ? DateTime.tryParse(item['createdAt'].toString())
                  : null;
              return Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Icon(Icons.timeline,
                        size: 20, color: Color(0xFF2563EB)),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            action.replaceAll('_', ' '),
                            style: const TextStyle(
                              fontWeight: FontWeight.w600,
                              fontSize: 13,
                            ),
                          ),
                          if (fromUser != null || toUser != null)
                            Text(
                              '${fromUser ?? 'System'} → ${toUser ?? 'Unassigned'}',
                              style: const TextStyle(fontSize: 12),
                            ),
                          if (note != null && note.isNotEmpty)
                            Text(
                              note,
                              style: TextStyle(
                                fontSize: 12,
                                color: Colors.grey.shade600,
                              ),
                            ),
                          if (ts != null)
                            Text(
                              DateFormat('dd MMM yyyy, hh:mm a')
                                  .format(ts.toLocal()),
                              style: TextStyle(
                                fontSize: 11,
                                color: Colors.grey.shade500,
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              );
            }),
        ],
      ),
    ),
  );
}

