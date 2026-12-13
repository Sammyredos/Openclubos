import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import '../core/theme/editorial_theme.dart';
import '../services/coaching_service.dart';

enum _CoachingStep { clubs, clubPros, bookSlot, checkout, myBookings, proStudio }

class ProCoachingScreen extends StatefulWidget {
  const ProCoachingScreen({super.key});

  @override
  State<ProCoachingScreen> createState() => _ProCoachingScreenState();
}

class _ProCoachingScreenState extends State<ProCoachingScreen> {
  final CoachingService _service = CoachingService.instance;
  final TextEditingController _searchCtrl = TextEditingController();

  _CoachingStep _step = _CoachingStep.clubs;
  bool _loading = true;
  bool _submitting = false;

  List<Map<String, dynamic>> _clubs = [];
  Map<String, dynamic>? _selectedClub;
  List<Map<String, dynamic>> _pros = [];

  Map<String, dynamic>? _selectedPro;
  Map<String, dynamic>? _selectedPackage;
  DateTime _selectedDate = DateTime.now().add(const Duration(days: 1));
  List<Map<String, dynamic>> _slots = [];
  Map<String, dynamic>? _selectedSlot;
  bool _loadingSlots = false;

  List<Map<String, dynamic>> _myBookings = [];
  Map<String, dynamic>? _pendingBooking;
  String _paymentMethod = 'paystack';
  Map<String, dynamic>? _proDashboard;

  @override
  void initState() {
    super.initState();
    if (_service.cachedClubs.isNotEmpty) {
      _clubs = _service.cachedClubs;
      _loading = false;
    }
    _loadClubs();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadClubs([String? query]) async {
    try {
      final list = await _service.listClubs(search: query);
      if (!mounted) return;
      setState(() {
        _clubs = list;
        _loading = false;
      });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openClub(Map<String, dynamic> club) async {
    setState(() {
      _selectedClub = club;
      _step = _CoachingStep.clubPros;
      _loading = true;
    });
    try {
      final data = await _service.listClubPros(club['id'].toString());
      if (!mounted) return;
      final prosRaw = data['pros'] is List ? data['pros'] as List : const [];
      setState(() {
        _pros = prosRaw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
        _loading = false;
      });
    } catch (_) {
      if (mounted) {
        setState(() {
          _pros = [];
          _loading = false;
        });
      }
    }
  }

  Future<void> _openSlotPicker(Map<String, dynamic> pro, Map<String, dynamic> pkg) async {
    setState(() {
      _selectedPro = pro;
      _selectedPackage = pkg;
      _selectedSlot = null;
      _step = _CoachingStep.bookSlot;
    });
    await _loadSlotsForDate(_selectedDate);
  }

  Future<void> _loadSlotsForDate(DateTime dt) async {
    if (_selectedPro == null || _selectedPackage == null) return;
    setState(() {
      _selectedDate = dt;
      _selectedSlot = null;
      _loadingSlots = true;
    });
    final ymd = '${dt.year.toString().padLeft(4, '0')}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')}';
    try {
      final slots = await _service.getAvailableSlots(
        proId: _selectedPro!['id'].toString(),
        dateYmd: ymd,
        serviceId: _selectedPackage!['id'].toString(),
      );
      if (!mounted) return;
      setState(() {
        _slots = slots;
        _loadingSlots = false;
      });
    } catch (_) {
      if (mounted) {
        setState(() {
          _slots = [];
          _loadingSlots = false;
        });
      }
    }
  }

  Future<void> _confirmBooking() async {
    if (_selectedPro == null || _selectedPackage == null || _selectedSlot == null || _submitting) return;
    final ok = await showEditorialConfirmSheet(
      context: context,
      icon: Icons.calendar_month_rounded,
      title: 'Confirm Coaching Session?',
      message: 'Book "${_selectedPackage!['title']}" with ${_selectedPro!['firstName']} ${_selectedPro!['lastName']}.',
      confirmLabel: 'Confirm Booking',
    );
    if (ok != true) return;

    setState(() => _submitting = true);
    try {
      final startIso = (_selectedSlot!['start'] ?? _selectedSlot!['startTime'] ?? '').toString();
      final created = await _service.createBooking(
        serviceId: _selectedPackage!['id'].toString(),
        scheduledStartIso: startIso,
      );
      if (!mounted) return;
      setState(() {
        _pendingBooking = created;
        _step = _CoachingStep.checkout;
      });
    } catch (e) {
      String msg = 'Could not complete booking';
      if (e is DioException && e.response?.data is Map && e.response?.data['message'] != null) {
        msg = e.response!.data['message'].toString();
      }
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(msg), backgroundColor: EditorialColors.danger),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _openMyBookings() async {
    setState(() {
      _step = _CoachingStep.myBookings;
      _loading = true;
    });
    final list = await _service.listMyBookings();
    if (!mounted) return;
    setState(() {
      _myBookings = list;
      _loading = false;
    });
  }

  Future<void> _openProStudio() async {
    setState(() {
      _step = _CoachingStep.proStudio;
      _loading = true;
    });
    final dash = await _service.getProDashboard();
    if (!mounted) return;
    setState(() {
      _proDashboard = dash;
      _loading = false;
    });
  }

  Future<void> _completePayment() async {
    if (_pendingBooking == null || _submitting) return;
    setState(() => _submitting = true);
    try {
      await _service.verifyBookingPayment(
        _pendingBooking!['id'].toString(),
        paymentReference: 'FLUTTER_${_paymentMethod.toUpperCase()}_${DateTime.now().millisecondsSinceEpoch}',
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Payment confirmed! Session booked.')),
      );
      await _openMyBookings();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not verify payment'), backgroundColor: EditorialColors.danger),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: EditorialColors.cream,
      appBar: AppBar(
        backgroundColor: EditorialColors.cream,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 18),
          onPressed: () {
            if (_step == _CoachingStep.checkout) {
              setState(() => _step = _CoachingStep.bookSlot);
            } else if (_step == _CoachingStep.bookSlot) {
              setState(() => _step = _CoachingStep.clubPros);
            } else if (_step == _CoachingStep.clubPros ||
                _step == _CoachingStep.myBookings ||
                _step == _CoachingStep.proStudio) {
              setState(() => _step = _CoachingStep.clubs);
            } else {
              Navigator.of(context).pop();
            }
          },
        ),
        title: Text(_titleForStep(), style: EditorialText.serif(size: 20)),
        actions: [
          if (_step == _CoachingStep.clubs) ...[
            TextButton(
              onPressed: _openProStudio,
              child: Text('Pro Studio', style: EditorialText.sans(size: 12, weight: FontWeight.w700, color: EditorialColors.forest)),
            ),
            TextButton(
              onPressed: _openMyBookings,
              child: Text('Bookings', style: EditorialText.sans(size: 12, weight: FontWeight.w700, color: EditorialColors.moss)),
            ),
          ],
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator(color: EditorialColors.forest))
          : _buildBody(),
    );
  }

  String _titleForStep() {
    switch (_step) {
      case _CoachingStep.clubs:
        return 'Book a Pro';
      case _CoachingStep.clubPros:
        return (_selectedClub?['name'] ?? 'Club Pros').toString();
      case _CoachingStep.bookSlot:
        return 'Select Time Slot';
      case _CoachingStep.checkout:
        return 'Checkout';
      case _CoachingStep.myBookings:
        return 'My Pro Bookings';
      case _CoachingStep.proStudio:
        return 'Pro Studio';
    }
  }

  Widget _buildBody() {
    switch (_step) {
      case _CoachingStep.clubs:
        return _buildClubsList();
      case _CoachingStep.clubPros:
        return _buildClubPros();
      case _CoachingStep.bookSlot:
        return _buildSlotPicker();
      case _CoachingStep.checkout:
        return _buildCheckout();
      case _CoachingStep.myBookings:
        return _buildMyBookings();
      case _CoachingStep.proStudio:
        return _buildProStudio();
    }
  }

  Widget _buildClubsList() {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 4, 20, 12),
          child: TextField(
            controller: _searchCtrl,
            onChanged: (v) => _loadClubs(v),
            decoration: InputDecoration(
              hintText: 'Search all ${_clubs.length} golf courses...',
              prefixIcon: const Icon(Icons.search_rounded, color: EditorialColors.moss),
              filled: true,
              fillColor: EditorialColors.paper,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(16),
                borderSide: BorderSide(color: EditorialColors.border(0.12)),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(16),
                borderSide: BorderSide(color: EditorialColors.border(0.12)),
              ),
            ),
          ),
        ),
        Expanded(
          child: ListView.separated(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 32),
            itemCount: _clubs.length,
            separatorBuilder: (_, __) => const SizedBox(height: 10),
            itemBuilder: (_, i) {
              final c = _clubs[i];
              final prosCount = (c['verifiedProsCount'] is num) ? (c['verifiedProsCount'] as num).toInt() : 0;
              return InkWell(
                onTap: () => _openClub(c),
                borderRadius: BorderRadius.circular(20),
                child: Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: EditorialColors.paper,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: EditorialColors.border(0.10)),
                  ),
                  child: Row(
                    children: [
                      CourseLogoAvatar(logoUrl: c['logo']?.toString(), name: (c['name'] ?? 'Club').toString(), size: 46),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              (c['name'] ?? '').toString(),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: EditorialText.sans(size: 15, weight: FontWeight.w700),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              (c['location'] ?? '').toString(),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: EditorialText.sans(size: 12, color: EditorialColors.forest.withOpacity(0.65)),
                            ),
                          ],
                        ),
                      ),
                      if (prosCount > 0)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(
                            color: EditorialColors.lime,
                            borderRadius: BorderRadius.circular(99),
                          ),
                          child: Text(
                            '$prosCount ${prosCount == 1 ? 'Pro' : 'Pros'}',
                            style: EditorialText.sans(size: 11, weight: FontWeight.w800),
                          ),
                        )
                      else
                        const Icon(Icons.chevron_right_rounded, color: EditorialColors.forest),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }

  Widget _buildClubPros() {
    if (_pros.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const EditorialIconTile(icon: Icons.school_rounded, size: 76, iconSize: 34, radius: 24),
              const SizedBox(height: 16),
              Text('No Verified Pros Yet', style: EditorialText.serif(size: 20)),
              const SizedBox(height: 8),
              Text(
                'Verified PGA teaching professionals at this club will appear here as soon as they publish their sessions.',
                textAlign: TextAlign.center,
                style: EditorialText.sans(size: 13, color: EditorialColors.forest.withOpacity(0.65), height: 1.5),
              ),
            ],
          ),
        ),
      );
    }

    return ListView.separated(
      padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
      itemCount: _pros.length,
      separatorBuilder: (_, __) => const SizedBox(height: 12),
      itemBuilder: (_, i) {
        final pro = _pros[i];
        final services = (pro['coachingServices'] is List ? pro['coachingServices'] as List : const [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
        return Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: EditorialColors.paper,
            borderRadius: BorderRadius.circular(22),
            border: Border.all(color: EditorialColors.border(0.10)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const EditorialIconTile(icon: Icons.verified_user_rounded, size: 46, iconSize: 22),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${pro['firstName'] ?? ''} ${pro['lastName'] ?? ''}'.trim(),
                          style: EditorialText.serif(size: 18),
                        ),
                        Text(
                          (pro['proBio'] ?? 'Verified Teaching Professional').toString(),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: EditorialText.sans(size: 12, color: EditorialColors.moss),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              if (services.isNotEmpty) ...[
                const SizedBox(height: 14),
                ...services.map((pkg) => Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: EditorialColors.border(0.08)),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text((pkg['title'] ?? 'Coaching Session').toString(), style: EditorialText.sans(size: 14, weight: FontWeight.w700)),
                                Text('${pkg['durationMinutes'] ?? 60} mins · ${pkg['currency'] ?? 'NGN'} ${pkg['price'] ?? 0}', style: EditorialText.sans(size: 12, color: EditorialColors.moss)),
                              ],
                            ),
                          ),
                          ElevatedButton(
                            onPressed: () => _openSlotPicker(pro, pkg),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: EditorialColors.forest,
                              foregroundColor: Colors.white,
                              elevation: 0,
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                            ),
                            child: Text('Book', style: EditorialText.sans(size: 12, weight: FontWeight.w700, color: Colors.white)),
                          ),
                        ],
                      ),
                    )),
              ],
            ],
          ),
        );
      },
    );
  }

  Widget _buildSlotPicker() {
    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
      children: [
        OutlinedButton.icon(
          onPressed: () async {
            final picked = await showDatePicker(
              context: context,
              initialDate: _selectedDate,
              firstDate: DateTime.now(),
              lastDate: DateTime.now().add(const Duration(days: 90)),
            );
            if (picked != null) await _loadSlotsForDate(picked);
          },
          icon: const Icon(Icons.calendar_today_rounded, size: 16),
          label: Text('Date: ${_selectedDate.day}/${_selectedDate.month}/${_selectedDate.year}'),
        ),
        const SizedBox(height: 16),
        if (_loadingSlots)
          const Center(child: Padding(padding: EdgeInsets.all(24), child: CircularProgressIndicator(color: EditorialColors.forest)))
        else if (_slots.isEmpty)
          Text(
            'No available slots on this date. Pick another day.',
            textAlign: TextAlign.center,
            style: EditorialText.sans(size: 13, color: EditorialColors.forest.withOpacity(0.65)),
          )
        else
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: _slots.map((slot) {
              final label = (slot['label'] ?? slot['time'] ?? slot['start'] ?? '').toString();
              final active = _selectedSlot == slot;
              return ChoiceChip(
                label: Text(label),
                selected: active,
                selectedColor: EditorialColors.lime,
                onSelected: (_) => setState(() => _selectedSlot = slot),
              );
            }).toList(),
          ),
        const SizedBox(height: 24),
        SizedBox(
          width: double.infinity,
          child: ElevatedButton(
            onPressed: (_selectedSlot != null && !_submitting) ? _confirmBooking : null,
            style: ElevatedButton.styleFrom(
              backgroundColor: EditorialColors.forest,
              disabledBackgroundColor: EditorialColors.forest.withOpacity(0.28),
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
            ),
            child: Text(
              _submitting ? 'Booking...' : 'Confirm Coaching Booking →',
              style: EditorialText.sans(size: 15, weight: FontWeight.w700, color: Colors.white),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildCheckout() {
    final pkg = _selectedPackage ?? const {};
    final pro = _selectedPro ?? const {};
    final price = pkg['price'] ?? _pendingBooking?['grossAmount'] ?? 0;
    final currency = (pkg['currency'] ?? _pendingBooking?['currency'] ?? 'NGN').toString();
    final methods = const [
      ('paystack', 'Paystack', 'Cards, Bank Transfer & USSD'),
      ('flutterwave', 'Flutterwave', 'Instant African Card & Bank'),
    ];

    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
      children: [
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: EditorialColors.forest,
            borderRadius: BorderRadius.circular(24),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('BOOKING SUMMARY', style: EditorialText.sans(size: 10, weight: FontWeight.w800, color: EditorialColors.lime, letterSpacing: 1.2)),
              const SizedBox(height: 8),
              Text((pkg['title'] ?? 'Coaching Session').toString(), style: EditorialText.serif(size: 20, color: Colors.white)),
              const SizedBox(height: 4),
              Text(
                '${pro['firstName'] ?? ''} ${pro['lastName'] ?? ''} · ${pkg['durationMinutes'] ?? 60} mins',
                style: EditorialText.sans(size: 13, color: Colors.white.withOpacity(0.78)),
              ),
              const SizedBox(height: 12),
              Text('$currency $price', style: EditorialText.serif(size: 26, color: EditorialColors.lime)),
            ],
          ),
        ),
        const SizedBox(height: 18),
        Text('PAYMENT METHOD', style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.1)),
        const SizedBox(height: 8),
        ...methods.map((m) {
          final active = _paymentMethod == m.$1;
          return Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: InkWell(
              onTap: () => setState(() => _paymentMethod = m.$1),
              borderRadius: BorderRadius.circular(18),
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: active ? EditorialColors.lime.withOpacity(0.25) : EditorialColors.paper,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: active ? EditorialColors.forest : EditorialColors.border(0.10)),
                ),
                child: Row(
                  children: [
                    const EditorialIconTile(icon: Icons.credit_card_rounded, size: 40, iconSize: 18, radius: 12),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(m.$2, style: EditorialText.sans(size: 14, weight: FontWeight.w700)),
                          Text(m.$3, style: EditorialText.sans(size: 12, color: EditorialColors.forest.withOpacity(0.65))),
                        ],
                      ),
                    ),
                    if (active) const Icon(Icons.check_circle_rounded, color: EditorialColors.forest),
                  ],
                ),
              ),
            ),
          );
        }),
        const SizedBox(height: 20),
        SizedBox(
          width: double.infinity,
          child: ElevatedButton(
            onPressed: _submitting ? null : _completePayment,
            style: ElevatedButton.styleFrom(
              backgroundColor: EditorialColors.forest,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
            ),
            child: Text(
              _submitting ? 'Verifying Payment...' : 'Pay $currency $price →',
              style: EditorialText.sans(size: 15, weight: FontWeight.w700, color: Colors.white),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildProStudio() {
    if (_proDashboard == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const EditorialIconTile(icon: Icons.verified_user_rounded, size: 76, iconSize: 34, radius: 24),
              const SizedBox(height: 16),
              Text('Verified Pro Studio', style: EditorialText.serif(size: 20)),
              const SizedBox(height: 8),
              Text(
                'This workspace is available to verified PGA Teaching Professionals to manage packages, bookings, and payouts.',
                textAlign: TextAlign.center,
                style: EditorialText.sans(size: 13, color: EditorialColors.forest.withOpacity(0.65), height: 1.5),
              ),
            ],
          ),
        ),
      );
    }

    final wallet = _proDashboard!['wallet'] is Map ? _proDashboard!['wallet'] as Map : const {};
    final services = (_proDashboard!['services'] is List ? _proDashboard!['services'] as List : const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final bookings = (_proDashboard!['bookings'] is List ? _proDashboard!['bookings'] as List : const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();

    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
      children: [
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: EditorialColors.forest,
            borderRadius: BorderRadius.circular(24),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('PRO WALLET BALANCE', style: EditorialText.sans(size: 10, weight: FontWeight.w800, color: EditorialColors.lime, letterSpacing: 1.2)),
              const SizedBox(height: 6),
              Text('NGN ${wallet['availableBalance'] ?? wallet['netEarned'] ?? 0}', style: EditorialText.serif(size: 28, color: Colors.white)),
              const SizedBox(height: 4),
              Text(
                '${services.length} Active Packages · ${bookings.length} Sessions',
                style: EditorialText.sans(size: 12, color: Colors.white.withOpacity(0.75)),
              ),
            ],
          ),
        ),
        const SizedBox(height: 18),
        Text('YOUR COACHING PACKAGES (${services.length})', style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.1)),
        const SizedBox(height: 8),
        ...services.map((s) => Container(
              margin: const EdgeInsets.only(bottom: 8),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: EditorialColors.paper,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: EditorialColors.border(0.10)),
              ),
              child: Row(
                children: [
                  const EditorialIconTile(icon: Icons.school_rounded, size: 40, iconSize: 18, radius: 12),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text((s['title'] ?? '').toString(), style: EditorialText.sans(size: 14, weight: FontWeight.w700)),
                        Text('${s['durationMinutes'] ?? 60} mins · ${s['currency'] ?? 'NGN'} ${s['price'] ?? 0}', style: EditorialText.sans(size: 12, color: EditorialColors.moss)),
                      ],
                    ),
                  ),
                ],
              ),
            )),
      ],
    );
  }

  Widget _buildMyBookings() {
    if (_myBookings.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const EditorialIconTile(icon: Icons.event_note_rounded, size: 76, iconSize: 34, radius: 24),
              const SizedBox(height: 16),
              Text('No Coaching Bookings Yet', style: EditorialText.serif(size: 20)),
            ],
          ),
        ),
      );
    }

    return ListView.separated(
      padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
      itemCount: _myBookings.length,
      separatorBuilder: (_, __) => const SizedBox(height: 10),
      itemBuilder: (_, i) {
        final b = _myBookings[i];
        final pro = b['pro'] is Map ? b['pro'] as Map : const {};
        final svc = b['service'] is Map ? b['service'] as Map : const {};
        final status = (b['status'] ?? 'PENDING').toString();
        return Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: EditorialColors.paper,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: EditorialColors.border(0.10)),
          ),
          child: Row(
            children: [
              const EditorialIconTile(icon: Icons.sports_golf_rounded, size: 44, iconSize: 20),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text((svc['title'] ?? 'Coaching Session').toString(), style: EditorialText.sans(size: 14, weight: FontWeight.w700)),
                    Text(
                      '${pro['firstName'] ?? ''} ${pro['lastName'] ?? ''} · $status',
                      style: EditorialText.sans(size: 12, color: EditorialColors.moss),
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: EditorialColors.lime,
                  borderRadius: BorderRadius.circular(99),
                ),
                child: Text(status, style: EditorialText.sans(size: 10, weight: FontWeight.w800)),
              ),
            ],
          ),
        );
      },
    );
  }
}
