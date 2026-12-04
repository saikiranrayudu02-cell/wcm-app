import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../l10n/translations.dart';
import '../providers/app_settings_provider.dart';
import '../services/api_services.dart';

class MonthlySummaryWidget extends StatefulWidget {
  final String role;
  const MonthlySummaryWidget({super.key, required this.role});

  @override
  State<MonthlySummaryWidget> createState() => _MonthlySummaryWidgetState();
}

class _MonthlySummaryWidgetState extends State<MonthlySummaryWidget> {
  int _month = DateTime.now().month;
  int _year = DateTime.now().year;
  bool _yearView = false;
  String _search = '';
  bool _loading = true;
  Map<String, dynamic>? _data;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await ApiServices.getMonthlySummary(
        month: _yearView ? null : _month,
        year: _year,
      );
      if (mounted) setState(() => _data = res);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final lang = context.watch<AppSettingsProvider>().lang;
    final summary = _data?['summary'] as Map<String, dynamic>? ?? {};
    final pieData = _data?['pieChartData'] as List<dynamic>? ?? [];
    final barData = _data?['barChartData'] as List<dynamic>? ?? [];
    final List<dynamic> rawMeetings = _data == null
        ? []
        : ((_yearView ? _data!['allYearMeetings'] : _data!['meetings'])
                as List<dynamic>? ??
            []);

    final meetings = rawMeetings.where((m) {
      if (_search.isEmpty) return true;
      final q = _search.toLowerCase();
      return m.toString().toLowerCase().contains(q);
    }).toList();

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(14),
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  AppTranslations.t('Monthly Summary', lang),
                  style: const TextStyle(
                      fontSize: 18, fontWeight: FontWeight.w700),
                ),
              ),
              SegmentedButton<bool>(
                segments: const [
                  ButtonSegment(value: false, label: Text('Month')),
                  ButtonSegment(value: true, label: Text('Year')),
                ],
                selected: {_yearView},
                onSelectionChanged: (s) {
                  setState(() => _yearView = s.first);
                  _load();
                },
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              if (!_yearView)
                Expanded(
                  child: DropdownButtonFormField<int>(
                    initialValue: _month,
                    decoration: const InputDecoration(labelText: 'Month'),
                    items: List.generate(
                      12,
                      (i) => DropdownMenuItem(
                        value: i + 1,
                        child: Text(_monthName(i + 1)),
                      ),
                    ),
                    onChanged: (v) {
                      if (v != null) {
                        setState(() => _month = v);
                        _load();
                      }
                    },
                  ),
                ),
              if (!_yearView) const SizedBox(width: 10),
              Expanded(
                child: DropdownButtonFormField<int>(
                  initialValue: _year,
                  decoration: const InputDecoration(labelText: 'Year'),
                  items: List.generate(
                    5,
                    (i) {
                      final y = DateTime.now().year - 2 + i;
                      return DropdownMenuItem(value: y, child: Text('$y'));
                    },
                  ),
                  onChanged: (v) {
                    if (v != null) {
                      setState(() => _year = v);
                      _load();
                    }
                  },
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          TextField(
            decoration: const InputDecoration(
              hintText: 'Search meetings or locations...',
              prefixIcon: Icon(Icons.search),
            ),
            onChanged: (v) => setState(() => _search = v),
          ),
          const SizedBox(height: 14),
          if (_loading)
            const Center(
              child: Padding(
                padding: EdgeInsets.all(32),
                child: CircularProgressIndicator(),
              ),
            )
          else if (_error != null)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Text('Error: $_error',
                    style: const TextStyle(color: Colors.red)),
              ),
            )
          else ...[
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 10,
              crossAxisSpacing: 10,
              childAspectRatio: 1.75,
              children: [
                _kpiCard(
                  AppTranslations.t('Total Meetings Conducted', lang),
                  '${summary['totalMeetings'] ?? 0}',
                  Icons.event_available,
                  const Color(0xFF2563EB),
                ),
                _kpiCard(
                  AppTranslations.t('Total Members Attended', lang),
                  '${summary['totalHeadcount'] ?? summary['totalMembersAttended'] ?? 0}',
                  Icons.groups,
                  const Color(0xFF059669),
                ),
                _kpiCard(
                  'Pastors Attended',
                  '${summary['totalPastorsAttended'] ?? 0}',
                  Icons.person_pin,
                  const Color(0xFF7C3AED),
                ),
                _kpiCard(
                  AppTranslations.t('Members Following WCM Ministry', lang),
                  '${summary['totalWcmFollowers'] ?? 0}',
                  Icons.favorite,
                  const Color(0xFFD97706),
                ),
              ],
            ),
            const SizedBox(height: 16),
            if (pieData.isNotEmpty) ...[
              Text(
                AppTranslations.t('Location/Area Meeting Coverage', lang),
                style:
                    const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 8),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    children: pieData.map((p) {
                      final m = Map<String, dynamic>.from(p as Map);
                      final pct = (m['percentage'] as num?)?.toDouble() ?? 0;
                      return Padding(
                        padding: const EdgeInsets.symmetric(vertical: 5),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Expanded(
                                  child: Text(
                                    m['name']?.toString() ?? 'Unknown',
                                    style: const TextStyle(
                                        fontSize: 13,
                                        fontWeight: FontWeight.w500),
                                  ),
                                ),
                                Text(
                                  '${m['count'] ?? 0} (${pct.toStringAsFixed(0)}%)',
                                  style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600),
                                ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            LinearProgressIndicator(
                              value: (pct / 100).clamp(0.0, 1.0),
                              minHeight: 6,
                              borderRadius: BorderRadius.circular(4),
                            ),
                          ],
                        ),
                      );
                    }).toList(),
                  ),
                ),
              ),
              const SizedBox(height: 16),
            ],
            if (barData.isNotEmpty) ...[
              Text(
                AppTranslations.t('Monthly Attendance & Meetings', lang),
                style:
                    const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 8),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    children: barData.map((b) {
                      final m = Map<String, dynamic>.from(b as Map);
                      return ListTile(
                        dense: true,
                        contentPadding: EdgeInsets.zero,
                        title: Text(m['month']?.toString() ?? ''),
                        subtitle: Text(
                          'Meetings: ${m['meetings'] ?? 0} • Members: ${m['members'] ?? 0} • Pastors: ${m['pastors'] ?? 0}',
                        ),
                        trailing: Text(
                          '${m['attendees'] ?? 0} total',
                          style: const TextStyle(fontWeight: FontWeight.w700),
                        ),
                      );
                    }).toList(),
                  ),
                ),
              ),
              const SizedBox(height: 16),
            ],
            Text(
              'Meetings (${meetings.length})',
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 8),
            if (meetings.isEmpty)
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(20),
                  child: Center(
                    child: Text(
                      AppTranslations.t(
                        'No outreach meetings recorded for this month',
                        lang,
                      ),
                    ),
                  ),
                ),
              )
            else
              ...meetings.map((raw) {
                final m = Map<String, dynamic>.from(raw as Map);
                return Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    title: Text(
                      m['title']?.toString() ??
                          m['churchMinistryName']?.toString() ??
                          m['reportId']?.toString() ??
                          'Meeting',
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                    subtitle: Text(
                      '${m['location'] ?? m['stateDistrictCity'] ?? ''} • ${m['date'] ?? m['meetingDates'] ?? ''}',
                    ),
                    trailing: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(
                          '${m['totalAttended'] ?? m['membersAttended'] ?? 0} att.',
                          style: const TextStyle(
                              fontWeight: FontWeight.w700, fontSize: 12),
                        ),
                        Text(
                          '${m['followers'] ?? m['followingWcmMembersCount'] ?? 0} WCM',
                          style: TextStyle(
                              fontSize: 11, color: Colors.grey.shade600),
                        ),
                      ],
                    ),
                  ),
                );
              }),
          ],
        ],
      ),
    );
  }

  Widget _kpiCard(String title, String value, IconData icon, Color color) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Row(
              children: [
                Icon(icon, size: 18, color: color),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600),
                  ),
                ),
              ],
            ),
            Text(
              value,
              style: TextStyle(
                fontSize: 22,
                fontWeight: FontWeight.w800,
                color: color,
              ),
            ),
          ],
        ),
      ),
    );
  }

  String _monthName(int m) {
    const names = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December'
    ];
    return names[m - 1];
  }
}
