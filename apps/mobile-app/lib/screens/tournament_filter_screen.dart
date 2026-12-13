import 'package:flutter/material.dart';
import '../core/theme/editorial_theme.dart';
import '../services/play_golf_service.dart';

class TournamentFilterResult {
  final String? country;
  final String? courseName;
  final String status; // ALL | UPCOMING | ONGOING
  final String feeType; // ALL | FREE | PAID

  const TournamentFilterResult({
    this.country,
    this.courseName,
    this.status = 'ALL',
    this.feeType = 'ALL',
  });
}

/// Dedicated Discover Tournaments Filter Screen (1-to-1 parity with mobile-preview TournamentFilterScreen)
class TournamentFilterScreen extends StatefulWidget {
  final TournamentFilterResult initial;

  const TournamentFilterScreen({
    super.key,
    this.initial = const TournamentFilterResult(),
  });

  @override
  State<TournamentFilterScreen> createState() => _TournamentFilterScreenState();
}

class _TournamentFilterScreenState extends State<TournamentFilterScreen> {
  String? _country;
  String? _courseName;
  String _status = 'ALL';
  String _feeType = 'ALL';
  List<PlayGolfCourse> _courses = [];

  @override
  void initState() {
    super.initState();
    _country = widget.initial.country;
    _courseName = widget.initial.courseName;
    _status = widget.initial.status;
    _feeType = widget.initial.feeType;
    _courses = PlayGolfService.instance.cachedCourses;
    PlayGolfService.instance.listCourses().then((list) {
      if (mounted) setState(() => _courses = list);
    }).catchError((_) {});
  }

  @override
  Widget build(BuildContext context) {
    final countries = _courses
        .map((c) => (c.country ?? '').trim().toUpperCase())
        .where((c) => c.isNotEmpty)
        .toSet()
        .toList()
      ..sort();

    final filteredCourses = _country == null
        ? _courses
        : _courses.where((c) => (c.country ?? '').toUpperCase() == _country).toList();

    return Scaffold(
      backgroundColor: EditorialColors.cream,
      appBar: AppBar(
        backgroundColor: EditorialColors.cream,
        leading: IconButton(
          icon: const Icon(Icons.close_rounded, size: 22),
          onPressed: () => Navigator.of(context).pop(),
        ),
        title: Text('Filter Tournaments', style: EditorialText.serif(size: 20)),
        actions: [
          TextButton(
            onPressed: () => setState(() {
              _country = null;
              _courseName = null;
              _status = 'ALL';
              _feeType = 'ALL';
            }),
            child: Text('Reset', style: EditorialText.sans(size: 13, weight: FontWeight.w700, color: EditorialColors.moss)),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
        children: [
          Text('STATUS', style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.1)),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: ['ALL', 'UPCOMING', 'ONGOING'].map((s) {
              final active = _status == s;
              return ChoiceChip(
                label: Text(s),
                selected: active,
                selectedColor: EditorialColors.lime,
                onSelected: (_) => setState(() => _status = s),
              );
            }).toList(),
          ),
          const SizedBox(height: 20),
          Text('ENTRY FEE', style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.1)),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: ['ALL', 'FREE', 'PAID'].map((f) {
              final active = _feeType == f;
              return ChoiceChip(
                label: Text(f),
                selected: active,
                selectedColor: EditorialColors.lime,
                onSelected: (_) => setState(() => _feeType = f),
              );
            }).toList(),
          ),
          const SizedBox(height: 20),
          Text('COUNTRY', style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.1)),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              ChoiceChip(
                label: const Text('All Countries'),
                selected: _country == null,
                selectedColor: EditorialColors.lime,
                onSelected: (_) => setState(() {
                  _country = null;
                  _courseName = null;
                }),
              ),
              ...countries.map((cc) => ChoiceChip(
                    label: Text(cc),
                    selected: _country == cc,
                    selectedColor: EditorialColors.lime,
                    onSelected: (_) => setState(() {
                      _country = cc;
                      _courseName = null;
                    }),
                  )),
            ],
          ),
          if (filteredCourses.isNotEmpty) ...[
            const SizedBox(height: 20),
            Text('GOLF COURSE', style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.1)),
            const SizedBox(height: 8),
            DropdownButtonFormField<String?>(
              value: _courseName,
              decoration: InputDecoration(
                filled: true,
                fillColor: EditorialColors.paper,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(16),
                  borderSide: BorderSide(color: EditorialColors.border(0.12)),
                ),
              ),
              items: [
                const DropdownMenuItem<String?>(value: null, child: Text('All Courses')),
                ...filteredCourses.map(
                  (c) => DropdownMenuItem<String?>(
                    value: c.name,
                    child: Text(c.name, overflow: TextOverflow.ellipsis),
                  ),
                ),
              ],
              onChanged: (v) => setState(() => _courseName = v),
            ),
          ],
          const SizedBox(height: 28),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: () => Navigator.of(context).pop(
                TournamentFilterResult(
                  country: _country,
                  courseName: _courseName,
                  status: _status,
                  feeType: _feeType,
                ),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: EditorialColors.forest,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
              ),
              child: Text('Apply Filters', style: EditorialText.sans(size: 15, weight: FontWeight.w700, color: Colors.white)),
            ),
          ),
        ],
      ),
    );
  }
}
