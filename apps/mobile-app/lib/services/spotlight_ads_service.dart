import '../core/api/api_client.dart';

class SpotlightAdItem {
  final String id;
  final String eyebrow;
  final String pillText;
  final String title;
  final String subtitle;
  final String ctaLabel;
  final String themeKey;
  final String? logoUrl;
  final String? tournamentId;
  final String? externalUrl;

  SpotlightAdItem({
    required this.id,
    required this.eyebrow,
    required this.pillText,
    required this.title,
    required this.subtitle,
    required this.ctaLabel,
    required this.themeKey,
    this.logoUrl,
    this.tournamentId,
    this.externalUrl,
  });

  factory SpotlightAdItem.fromJson(Map<String, dynamic> json) {
    return SpotlightAdItem(
      id: (json['id'] ?? '').toString(),
      eyebrow: (json['eyebrow'] ?? 'FEATURED TOUR').toString(),
      pillText: (json['pillText'] ?? 'OPEN').toString(),
      title: (json['title'] ?? '').toString(),
      subtitle: (json['subtitle'] ?? '').toString(),
      ctaLabel: (json['ctaLabel'] ?? 'REGISTER NOW').toString(),
      themeKey: (json['themeKey'] ?? 'warm_paper').toString(),
      logoUrl: (json['resolvedLogoUrl'] ?? json['logoUrl'])?.toString(),
      tournamentId: json['tournamentId']?.toString(),
      externalUrl: json['externalUrl']?.toString(),
    );
  }
}

class SpotlightAdsService {
  final ApiClient _apiClient;
  static List<SpotlightAdItem>? _cachedAds;
  static DateTime? _cachedAt;

  SpotlightAdsService([ApiClient? apiClient]) : _apiClient = apiClient ?? ApiClient();

  static List<SpotlightAdItem>? get cachedAds => _cachedAds;

  Future<List<SpotlightAdItem>> getActiveAds({bool force = false}) async {
    if (!force &&
        _cachedAds != null &&
        _cachedAt != null &&
        DateTime.now().difference(_cachedAt!).inSeconds < 60) {
      return _cachedAds!;
    }
    try {
      final res = await _apiClient.dio.get('/spotlight-ads/active');
      final raw = res.data is List ? res.data : (res.data?['items'] ?? []);
      final list = (raw as List)
          .whereType<Map>()
          .map((e) => SpotlightAdItem.fromJson(Map<String, dynamic>.from(e)))
          .toList();
      _cachedAds = list;
      _cachedAt = DateTime.now();
      return list;
    } catch (_) {
      return _cachedAds ?? [];
    }
  }

  Future<void> recordImpression(String id) async {
    if (id.isEmpty) return;
    try {
      await _apiClient.dio.post('/spotlight-ads/$id/impression');
    } catch (_) {}
  }

  Future<void> recordClick(String id) async {
    if (id.isEmpty) return;
    try {
      await _apiClient.dio.post('/spotlight-ads/$id/click');
    } catch (_) {}
  }
}
