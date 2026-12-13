import 'package:flutter/foundation.dart' show kIsWeb, debugPrint;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:hive_flutter/hive_flutter.dart';

/// Platform-safe encrypted JWT token storage:
/// - iOS: Keychain (first_unlock_this_device)
/// - Android: EncryptedSharedPreferences (AES-256)
/// - Web: Hive fallback (when running Flutter Web preview)
class SecureTokenStorage {
  static const _tokenKey = 'openclubos_access_token';
  static const FlutterSecureStorage _secure = FlutterSecureStorage(
    aOptions: AndroidOptions(encryptedSharedPreferences: true),
    iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock_this_device),
  );

  static Future<void> writeToken(String token) async {
    final trimmed = token.trim();
    if (trimmed.isEmpty) return;
    if (!kIsWeb) {
      try {
        await _secure.write(key: _tokenKey, value: trimmed);
      } catch (e) {
        debugPrint('SecureTokenStorage.writeToken fallback: $e');
      }
    }
    // Keep legacy Hive auth box cleared of plaintext token on native; store only on web
    try {
      final box = await Hive.openBox('auth');
      if (kIsWeb) {
        await box.put('token', trimmed);
      } else {
        await box.delete('token');
        await box.delete('accessToken');
      }
    } catch (_) {}
  }

  static Future<String?> readToken() async {
    if (!kIsWeb) {
      try {
        final secureToken = await _secure.read(key: _tokenKey);
        if (secureToken != null && secureToken.trim().isNotEmpty) {
          return secureToken.trim();
        }
      } catch (e) {
        debugPrint('SecureTokenStorage.readToken error: $e');
      }
    }
    // One-time migration from legacy Hive token if present
    try {
      final box = await Hive.openBox('auth');
      final legacy = (box.get('accessToken') ?? box.get('token'))?.toString();
      if (legacy != null && legacy.trim().isNotEmpty) {
        if (!kIsWeb) {
          await writeToken(legacy.trim());
        }
        return legacy.trim();
      }
    } catch (_) {}
    return null;
  }

  static Future<void> clearAll() async {
    if (!kIsWeb) {
      try {
        await _secure.delete(key: _tokenKey);
      } catch (_) {}
    }
    try {
      final box = await Hive.openBox('auth');
      await box.clear();
    } catch (_) {}
  }
}
