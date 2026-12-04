import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../services/api_services.dart';
import 'status_badges.dart';

class CalendarBookingsWidget extends StatefulWidget {
  final bool canEdit;
  const CalendarBookingsWidget({super.key, this.canEdit = true});

  @override
  State<CalendarBookingsWidget> createState() => _CalendarBookingsWidgetState();
}

class _CalendarBookingsWidgetState extends State<CalendarBookingsWidget> {
  DateTime _focusedMonth = DateTime(DateTime.now().year, DateTime.now().month);
  String _viewMode = 'Grid'; // Grid | Week | Agenda
  DateTime _selectedDate = DateTime.now();
  String _statusFilter = 'ALL';
  String _sessionFilter = 'ALL';
  String _search = '';
  bool _loading = true;
  List<Map<String, dynamic>> _bookings = [];

  @override
  void initState() {
    super.initState();
    _loadBookings();
  }

  Future<void> _loadBookings() async {
    setState(() => _loading = true);
    try {
      final monthParam = DateFormat('yyyy-MM').format(_focusedMonth);
      final data = await ApiServices.getBookings(
        month: _viewMode == 'Grid' ? monthParam : null,
        status: _statusFilter,
        session: _sessionFilter,
        search: _search,
      );
      if (mounted) setState(() => _bookings = data);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to load bookings: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _showCreateHoldDialog([DateTime? initialDate]) async {
    final clientCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final cityCtrl = TextEditingController();
    final notesCtrl = TextEditingController();
    final holdReasonCtrl = TextEditingController();
    var selectedDate = initialDate ?? DateTime.now();
    var session = 'Morning';
    var status = 'ON_HOLD';

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setS) => AlertDialog(
          title: const Text('Add Meeting Booking / Hold'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: clientCtrl,
                  decoration: const InputDecoration(labelText: 'Convener / Client Name *'),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: 'Phone Number *'),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: cityCtrl,
                  decoration: const InputDecoration(labelText: 'Meeting City / Location *'),
                ),
                const SizedBox(height: 8),
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Meeting Date'),
                  subtitle: Text(DateFormat('yyyy-MM-dd').format(selectedDate)),
                  trailing: const Icon(Icons.calendar_today),
                  onTap: () async {
                    final picked = await showDatePicker(
                      context: ctx,
                      initialDate: selectedDate,
                      firstDate: DateTime(2024),
                      lastDate: DateTime(2030),
                    );
                    if (picked != null) setS(() => selectedDate = picked);
                  },
                ),
                DropdownButtonFormField<String>(
                  initialValue: session,
                  decoration: const InputDecoration(labelText: 'Session'),
                  items: ['Morning', 'Afternoon', 'Evening']
                      .map((s) => DropdownMenuItem(value: s, child: Text(s)))
                      .toList(),
                  onChanged: (v) => setS(() => session = v ?? 'Morning'),
                ),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: status,
                  decoration: const InputDecoration(labelText: 'Booking Status'),
                  items: const [
                    DropdownMenuItem(value: 'ON_HOLD', child: Text('On Hold')),
                    DropdownMenuItem(value: 'CONFIRMED', child: Text('Confirmed')),
                  ],
                  onChanged: (v) => setS(() => status = v ?? 'ON_HOLD'),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: holdReasonCtrl,
                  decoration: const InputDecoration(labelText: 'Hold Reason / Notes'),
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
                if (clientCtrl.text.trim().isEmpty ||
                    phoneCtrl.text.trim().isEmpty ||
                    cityCtrl.text.trim().isEmpty) {
                  return;
                }
                try {
                  await ApiServices.createBooking({
                    'clientName': clientCtrl.text.trim(),
                    'phoneNumber': phoneCtrl.text.trim(),
                    'meetingCity': cityCtrl.text.trim(),
                    'meetingDateStr': DateFormat('yyyy-MM-dd').format(selectedDate),
                    'meetingSession': session,
                    'status': status,
                    if (holdReasonCtrl.text.trim().isNotEmpty)
                      'holdReason': holdReasonCtrl.text.trim(),
                    if (notesCtrl.text.trim().isNotEmpty)
                      'additionalNotes': notesCtrl.text.trim(),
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
              child: const Text('Save Booking'),
            ),
          ],
        ),
      ),
    );
    if (ok == true) _loadBookings();
  }

  Future<void> _updateBookingAction(String id, String action) async {
    try {
      await ApiServices.updateBooking(id, {'action': action});
      _loadBookings();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Booking updated ($action)')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error: $e')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(14, 10, 14, 6),
          child: Column(
            children: [
              Row(
                children: [
                  IconButton(
                    icon: const Icon(Icons.chevron_left),
                    onPressed: () {
                      setState(() {
                        _focusedMonth = DateTime(
                            _focusedMonth.year, _focusedMonth.month - 1);
                      });
                      _loadBookings();
                    },
                  ),
                  Expanded(
                    child: Text(
                      DateFormat('MMMM yyyy').format(_focusedMonth),
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                          fontSize: 16, fontWeight: FontWeight.w700),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.chevron_right),
                    onPressed: () {
                      setState(() {
                        _focusedMonth = DateTime(
                            _focusedMonth.year, _focusedMonth.month + 1);
                      });
                      _loadBookings();
                    },
                  ),
                  if (widget.canEdit)
                    IconButton.filled(
                      onPressed: () => _showCreateHoldDialog(),
                      icon: const Icon(Icons.add),
                      tooltip: 'Add to Hold',
                    ),
                ],
              ),
              const SizedBox(height: 6),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      decoration: const InputDecoration(
                        hintText: 'Search city, name, phone...',
                        prefixIcon: Icon(Icons.search, size: 18),
                        isDense: true,
                      ),
                      onChanged: (v) {
                        _search = v;
                        _loadBookings();
                      },
                    ),
                  ),
                  const SizedBox(width: 8),
                  SegmentedButton<String>(
                    segments: const [
                      ButtonSegment(value: 'Grid', label: Text('Month')),
                      ButtonSegment(value: 'Week', label: Text('Week')),
                      ButtonSegment(value: 'Agenda', label: Text('List')),
                    ],
                    selected: {_viewMode},
                    onSelectionChanged: (s) {
                      setState(() => _viewMode = s.first);
                      _loadBookings();
                    },
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _statusFilter,
                      isDense: true,
                      decoration: const InputDecoration(labelText: 'Status'),
                      items: const [
                        DropdownMenuItem(value: 'ALL', child: Text('All')),
                        DropdownMenuItem(
                            value: 'CONFIRMED', child: Text('Confirmed')),
                        DropdownMenuItem(
                            value: 'ON_HOLD', child: Text('On Hold')),
                        DropdownMenuItem(
                            value: 'CANCELLED', child: Text('Cancelled')),
                      ],
                      onChanged: (v) {
                        setState(() => _statusFilter = v ?? 'ALL');
                        _loadBookings();
                      },
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _sessionFilter,
                      isDense: true,
                      decoration: const InputDecoration(labelText: 'Session'),
                      items: const [
                        DropdownMenuItem(value: 'ALL', child: Text('All')),
                        DropdownMenuItem(
                            value: 'Morning', child: Text('Morning')),
                        DropdownMenuItem(
                            value: 'Afternoon', child: Text('Afternoon')),
                        DropdownMenuItem(
                            value: 'Evening', child: Text('Evening')),
                      ],
                      onChanged: (v) {
                        setState(() => _sessionFilter = v ?? 'ALL');
                        _loadBookings();
                      },
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : RefreshIndicator(
                  onRefresh: _loadBookings,
                  child: _viewMode == 'Grid'
                      ? _buildMonthGrid()
                      : _viewMode == 'Week'
                          ? _buildWeekView()
                          : _bookings.isEmpty
                              ? ListView(
                                  children: const [
                                    Padding(
                                      padding: EdgeInsets.all(32),
                                      child: Center(
                                        child: Text(
                                            'No bookings found for this filter.'),
                                      ),
                                    ),
                                  ],
                                )
                              : ListView.separated(
                                  padding: const EdgeInsets.all(14),
                                  itemCount: _bookings.length,
                                  separatorBuilder: (_, _) =>
                                      const SizedBox(height: 8),
                                  itemBuilder: (ctx, i) =>
                                      _buildBookingCard(_bookings[i]),
                                ),
                ),
        ),
      ],
    );
  }

  List<Map<String, dynamic>> _bookingsForDay(DateTime day) {
    final key = DateFormat('yyyy-MM-dd').format(day);
    return _bookings
        .where((b) => (b['meetingDateStr']?.toString() ?? '') == key)
        .toList();
  }

  Widget _buildMonthGrid() {
    final firstDay = DateTime(_focusedMonth.year, _focusedMonth.month, 1);
    final daysInMonth =
        DateTime(_focusedMonth.year, _focusedMonth.month + 1, 0).day;
    final startOffset = firstDay.weekday % 7; // Sun=0 .. Sat=6
    final totalCells = startOffset + daysInMonth;

    final selectedBookings = _bookingsForDay(_selectedDate);

    return ListView(
      padding: const EdgeInsets.all(12),
      children: [
        Row(
          children: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
              .map((d) => Expanded(
                    child: Center(
                      child: Text(
                        d,
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: Colors.grey.shade600,
                        ),
                      ),
                    ),
                  ))
              .toList(),
        ),
        const SizedBox(height: 6),
        GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 7,
            childAspectRatio: 0.95,
            crossAxisSpacing: 4,
            mainAxisSpacing: 4,
          ),
          itemCount: totalCells,
          itemBuilder: (ctx, idx) {
            if (idx < startOffset) return const SizedBox.shrink();
            final dayNum = idx - startOffset + 1;
            final date =
                DateTime(_focusedMonth.year, _focusedMonth.month, dayNum);
            final dayBookings = _bookingsForDay(date);
            final isSelected = _selectedDate.year == date.year &&
                _selectedDate.month == date.month &&
                _selectedDate.day == date.day;
            final hasConfirmed =
                dayBookings.any((b) => b['status'] == 'CONFIRMED');
            final hasHold = dayBookings.any((b) => b['status'] == 'ON_HOLD');

            return InkWell(
              onTap: () => setState(() => _selectedDate = date),
              borderRadius: BorderRadius.circular(8),
              child: Container(
                decoration: BoxDecoration(
                  color: isSelected
                      ? const Color(0xFF2563EB).withValues(alpha: 0.14)
                      : null,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(
                    color: isSelected
                        ? const Color(0xFF2563EB)
                        : Colors.grey.shade300,
                  ),
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      '$dayNum',
                      style: TextStyle(
                        fontWeight:
                            isSelected ? FontWeight.w800 : FontWeight.w600,
                        fontSize: 12,
                      ),
                    ),
                    if (dayBookings.isNotEmpty)
                      Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          if (hasConfirmed)
                            Container(
                              width: 6,
                              height: 6,
                              margin: const EdgeInsets.only(top: 3, right: 2),
                              decoration: const BoxDecoration(
                                color: Color(0xFF059669),
                                shape: BoxShape.circle,
                              ),
                            ),
                          if (hasHold)
                            Container(
                              width: 6,
                              height: 6,
                              margin: const EdgeInsets.only(top: 3),
                              decoration: const BoxDecoration(
                                color: Color(0xFFD97706),
                                shape: BoxShape.circle,
                              ),
                            ),
                        ],
                      ),
                  ],
                ),
              ),
            );
          },
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            Expanded(
              child: Text(
                'Bookings on ${DateFormat('dd MMM yyyy').format(_selectedDate)} (${selectedBookings.length})',
                style:
                    const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
              ),
            ),
            if (widget.canEdit)
              TextButton.icon(
                onPressed: () => _showCreateHoldDialog(_selectedDate),
                icon: const Icon(Icons.add, size: 16),
                label: const Text('Add Hold'),
              ),
          ],
        ),
        const SizedBox(height: 6),
        if (selectedBookings.isEmpty)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(16),
              child: Text('No bookings on this date.'),
            ),
          )
        else
          ...selectedBookings.map(_buildBookingCard),
      ],
    );
  }

  Widget _buildWeekView() {
    final startOfWeek = _selectedDate
        .subtract(Duration(days: _selectedDate.weekday % 7));
    final days = List.generate(7, (i) => startOfWeek.add(Duration(days: i)));

    return ListView(
      padding: const EdgeInsets.all(14),
      children: days.map((d) {
        final dayBookings = _bookingsForDay(d);
        return Card(
          margin: const EdgeInsets.only(bottom: 10),
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(
                      DateFormat('EEE, dd MMM').format(d),
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    const Spacer(),
                    if (widget.canEdit)
                      TextButton(
                        onPressed: () => _showCreateHoldDialog(d),
                        child: const Text('+ Hold'),
                      ),
                  ],
                ),
                if (dayBookings.isEmpty)
                  Text('No bookings',
                      style: TextStyle(
                          fontSize: 12, color: Colors.grey.shade600))
                else
                  ...dayBookings.map(_buildBookingCard),
              ],
            ),
          ),
        );
      }).toList(),
    );
  }

  Widget _buildBookingCard(Map<String, dynamic> b) {
    final status = b['status']?.toString() ?? 'ON_HOLD';
    return Card(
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
                    b['clientName']?.toString() ?? 'Booking',
                    style: const TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: 15,
                    ),
                  ),
                ),
                FormStatusBadge(status: status),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              '${b['meetingDateStr'] ?? ''} • ${b['meetingSession'] ?? 'Morning'}',
              style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
            ),
            Text(
              '${b['meetingCity'] ?? ''} • ${b['phoneNumber'] ?? ''}',
              style: TextStyle(fontSize: 12, color: Colors.grey.shade600),
            ),
            if (b['holdReason'] != null &&
                b['holdReason'].toString().isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(
                  'Note: ${b['holdReason']}',
                  style: const TextStyle(fontSize: 12),
                ),
              ),
            if (widget.canEdit && status != 'CANCELLED') ...[
              const SizedBox(height: 8),
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  if (status == 'ON_HOLD')
                    TextButton(
                      onPressed: () =>
                          _updateBookingAction(b['id'].toString(), 'CONFIRM'),
                      child: const Text('Confirm'),
                    ),
                  if (status == 'CONFIRMED')
                    TextButton(
                      onPressed: () =>
                          _updateBookingAction(b['id'].toString(), 'HOLD'),
                      child: const Text('Move to Hold'),
                    ),
                  TextButton(
                    onPressed: () =>
                        _updateBookingAction(b['id'].toString(), 'CANCEL'),
                    style: TextButton.styleFrom(foregroundColor: Colors.red),
                    child: const Text('Cancel'),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}

