import '../core/api/api_client.dart';

class CoachingService {
  static final CoachingService instance = CoachingService._();
  CoachingService._();

  final ApiClient _api = ApiClient();

  List<Map<String, dynamic>>? _cachedClubs;
  DateTime? _clubsCachedAt;

  List<Map<String, dynamic>> get cachedClubs => _cachedClubs ?? const [];

  Future<List<Map<String, dynamic>>> listClubs({String? search, bool force = false}) async {
    final q = search?.trim() ?? '';
    if (q.isEmpty &&
        !force &&
        _cachedClubs != null &&
        _clubsCachedAt != null &&
        DateTime.now().difference(_clubsCachedAt!).inSeconds < 90) {
      return _cachedClubs!;
    }
    final res = await _api.dio.get(
      '/coaching/clubs',
      queryParameters: q.isNotEmpty ? {'search': q} : null,
    );
    final raw = res.data is List ? res.data : (res.data?['items'] ?? []);
    final list = (raw as List)
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    if (q.isEmpty) {
      _cachedClubs = list;
      _clubsCachedAt = DateTime.now();
    }
    return list;
  }

  Future<Map<String, dynamic>> listClubPros(String clubId) async {
    final res = await _api.dio.get('/coaching/clubs/${Uri.encodeComponent(clubId)}/pros');
    return Map<String, dynamic>.from(res.data as Map);
  }

  Future<List<Map<String, dynamic>>> getAvailableSlots({
    required String proId,
    required String dateYmd,
    required String serviceId,
  }) async {
    final res = await _api.dio.get('/coaching/pros/$proId/slots', queryParameters: {
      'date': dateYmd,
      'serviceId': serviceId,
    });
    final raw = res.data is List ? res.data : (res.data?['slots'] ?? []);
    return (raw as List)
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
  }

  Future<Map<String, dynamic>> createBooking({
    required String serviceId,
    required String scheduledStartIso,
    String? notes,
  }) async {
    final res = await _api.dio.post('/coaching/bookings', data: {
      'serviceId': serviceId,
      'scheduledStart': scheduledStartIso,
      if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
    });
    return Map<String, dynamic>.from(res.data as Map);
  }

  Future<List<Map<String, dynamic>>> listMyBookings() async {
    try {
      final res = await _api.dio.get('/coaching/bookings/me');
      final raw = res.data is List ? res.data : (res.data?['items'] ?? []);
      return (raw as List)
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    } catch (_) {
      return [];
    }
  }

  Future<Map<String, dynamic>> rescheduleBooking(
    String bookingId,
    String scheduledStartIso,
  ) async {
    final res = await _api.dio.patch('/coaching/bookings/$bookingId/reschedule', data: {
      'scheduledStart': scheduledStartIso,
    });
    return Map<String, dynamic>.from(res.data as Map);
  }

  Future<Map<String, dynamic>> verifyBookingPayment(
    String bookingId, {
    String? paymentReference,
  }) async {
    final res = await _api.dio.post('/coaching/bookings/$bookingId/verify-payment', data: {
      if (paymentReference != null && paymentReference.isNotEmpty)
        'paymentReference': paymentReference,
    });
    return Map<String, dynamic>.from(res.data as Map);
  }

  Future<Map<String, dynamic>?> getProDashboard() async {
    try {
      final res = await _api.dio.get('/coaching/pro/dashboard');
      return Map<String, dynamic>.from(res.data as Map);
    } catch (_) {
      return null;
    }
  }

  Future<Map<String, dynamic>> createProService({
    required String title,
    required String category,
    required int durationMinutes,
    required num price,
    String currency = 'NGN',
  }) async {
    final res = await _api.dio.post('/coaching/pro/services', data: {
      'title': title.trim(),
      'category': category,
      'durationMinutes': durationMinutes,
      'price': price,
      'currency': currency,
    });
    return Map<String, dynamic>.from(res.data as Map);
  }

  Future<Map<String, dynamic>> requestProPayout({
    required num amount,
    required String bankName,
    required String accountNumber,
    required String accountName,
  }) async {
    final res = await _api.dio.post('/coaching/pro/payouts', data: {
      'amount': amount,
      'bankName': bankName.trim(),
      'accountNumber': accountNumber.trim(),
      'accountName': accountName.trim(),
    });
    return Map<String, dynamic>.from(res.data as Map);
  }
}
