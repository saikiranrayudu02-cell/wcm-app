import 'package:flutter/material.dart';
import '../../widgets/calendar_bookings_widget.dart';

class AdminCalendarScreen extends StatelessWidget {
  const AdminCalendarScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return const CalendarBookingsWidget(canEdit: true);
  }
}

