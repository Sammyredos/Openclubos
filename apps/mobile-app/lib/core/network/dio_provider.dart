import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../api/api_client.dart';

/// Shared Dio provider backed by [ApiClient] so every feature (including
/// offline/online scoring) uses the resolved `API_URL` + `/api` base URL and
/// reads JWTs from [SecureTokenStorage].
final dioProvider = Provider((ref) {
  return ApiClient().dio;
});
