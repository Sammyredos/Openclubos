import 'package:flutter_test/flutter_test.dart';
import 'package:openclubos_mobile/core/api/api_client.dart';

void main() {
  group('ApiClient URL Resolution', () {
    test('resolveBaseUrl returns valid API base endpoint', () {
      final baseUrl = ApiClient.resolveBaseUrl();
      expect(baseUrl.contains('/api'), isTrue);
    });

    test('resolveAppUrl returns base origin without /api suffix', () {
      final appUrl = ApiClient.resolveAppUrl();
      expect(appUrl.endsWith('/api'), isFalse);
      expect(appUrl.isNotEmpty, isTrue);
    });
  });
}
