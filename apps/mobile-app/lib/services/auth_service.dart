import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';
import '../core/api/api_client.dart';
import '../core/storage/secure_token_storage.dart';

final authServiceProvider = Provider((ref) => AuthService());

class AccountLockedException implements Exception {
  final String message;
  final int retryAfterSeconds;
  final String lockedEmail;

  AccountLockedException({
    required this.message,
    required this.retryAfterSeconds,
    required this.lockedEmail,
  });

  @override
  String toString() => message;
}

class AuthService {
  final Dio _dio = Dio(BaseOptions(
    baseUrl: ApiClient.resolveBaseUrl(),
    headers: {
      'Content-Type': 'application/json',
      'x-client-platform': 'mobile',
    },
  ));

  static String formatErrorMessage(dynamic raw, {String fallback = 'Something went wrong. Please try again.'}) {
    if (raw == null) return fallback;
    final String str = raw is List ? raw.join(' ') : raw.toString().replaceAll('Exception: ', '').trim();
    if (str.isEmpty) return fallback;
    final lower = str.toLowerCase();

    if (str == 'INVALID_CREDENTIALS' || lower == 'invalid credentials' || lower == 'invalid email or password' || lower.contains('invalid credentials')) {
      return 'The email or password you entered is incorrect. Please try again.';
    }
    if (str == 'ACCOUNT_SUSPENDED' || lower.contains('account_suspended')) {
      return 'Your account has been suspended. Please contact support.';
    }
    if (str == 'ACCOUNT_EXPIRED' || lower.contains('account_expired')) {
      return 'Your account has expired. Please contact support.';
    }
    if (str == 'ACCOUNT_LOCKED_15_MIN' || lower.contains('account_locked_15_min')) {
      return 'Your account is temporarily locked due to too many failed login attempts.';
    }
    if (str == 'DATABASE_UNAVAILABLE' || lower.contains('database_unavailable')) {
      return 'Backend database is not running. Start Postgres (docker compose) and try again.';
    }
    if (str == 'EMAIL_NOT_VERIFIED' || lower == 'email not verified') {
      return 'Please verify your email address before signing in.';
    }
    if (str == 'TOKEN_REVOKED' || lower.contains('token_revoked')) {
      return 'Your session has been ended. Please login again.';
    }
    if (lower.contains('too many requests') || lower.contains('throttlerexception')) {
      return 'Too many login attempts for this account. Please wait a moment and try again.';
    }
    if (lower.contains('email already exists') || (lower.contains('email') && lower.contains('exist'))) {
      return 'This email is already registered. Please sign in.';
    }
    if (lower.contains('phone number is already registered') || (lower.contains('phone') && lower.contains('exist'))) {
      return 'This phone number is already registered.';
    }
    if (lower == 'invalid verification code') {
      return 'The verification code you entered is incorrect. Please check and try again.';
    }
    if (lower == 'verification code has expired') {
      return 'Your verification code has expired. Please request a new code.';
    }
    if (lower == 'invalid reset token' || lower == 'invalid or expired reset token' || lower == 'reset token has expired') {
      return 'The password reset link is invalid or has expired. Please request a new reset link.';
    }
    if (lower.contains('connection error') || lower.contains('socketexception') || lower.contains('failed host lookup') || lower.contains('connection refused')) {
      return 'Unable to connect to the backend server. Please verify your connection.';
    }
    return str;
  }

  Future<Map<String, dynamic>> login(String email, String password) async {
    try {
      final response = await _dio.post('/auth/login', data: {
        'email': email,
        'password': password,
        'clientPlatform': 'mobile',
      });

      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = response.data;
        final user = data['user'];
        final role = user?['role'];

        // Strict Role Gate: Exclusively registered players can log in via the mobile application
        if (role != 'PLAYER') {
          throw Exception(
            'Access restricted: This application is designated for player accounts only. Please sign in with an authorized player account.',
          );
        }

        final token = data['accessToken']?.toString();
        if (token != null && token.isNotEmpty) {
          await SecureTokenStorage.writeToken(token);
        }

        // Store user profile metadata in Hive
        final box = await Hive.openBox('auth');
        await box.put('user', user);

        return data;
      } else {
        throw Exception('The email or password you entered is incorrect. Please try again.');
      }
    } on DioException catch (e) {
      final data = e.response?.data;
      final rawMessage = data is Map ? data['message'] : null;
      if (rawMessage == 'ACCOUNT_LOCKED_15_MIN' || (data is Map && data['retryAfterSeconds'] != null)) {
        final int retrySecs = (data is Map && data['retryAfterSeconds'] is num)
            ? (data['retryAfterSeconds'] as num).toInt()
            : 60;
        final String targetEmail = (data is Map && data['lockedEmail'] is String)
            ? (data['lockedEmail'] as String).trim().toLowerCase()
            : email.trim().toLowerCase();
        final mins = retrySecs ~/ 60;
        final secs = (retrySecs % 60).toString().padLeft(2, '0');
        throw AccountLockedException(
          message: 'This account ($targetEmail) is temporarily locked for $mins:$secs due to too many failed login attempts. Other accounts can still sign in.',
          retryAfterSeconds: retrySecs,
          lockedEmail: targetEmail,
        );
      }
      throw Exception(formatErrorMessage(rawMessage, fallback: 'Unable to connect to the backend server. Please verify your connection.'));
    }
  }

  Future<void> logout() async {
    await SecureTokenStorage.clearAll();
  }

  Future<bool> isAuthenticated() async {
    final token = await SecureTokenStorage.readToken();
    return token != null && token.isNotEmpty;
  }

  Future<Map<String, dynamic>?> getUser() async {
    final box = await Hive.openBox('auth');
    return box.get('user');
  }

  Future<Map<String, dynamic>> verifyEmail(String token, {String? email}) async {
    try {
      final payload = <String, dynamic>{
        'token': token.trim(),
      };
      if (email != null && email.trim().isNotEmpty) {
        payload['email'] = email.trim().toLowerCase();
      }
      final response = await _dio.post('/auth/verify-email', data: payload);
      if (response.statusCode != 200 && response.statusCode != 201) {
        throw Exception(formatErrorMessage(response.data?['message'], fallback: 'Failed to verify email.'));
      }
      final data = response.data;
      if (data is Map<String, dynamic>) {
        final user = data['user'];
        final tokenStr = data['accessToken'] ?? data['token'];
        if (tokenStr != null && tokenStr.toString().isNotEmpty) {
          await SecureTokenStorage.writeToken(tokenStr.toString());
        }
        if (user != null) {
          final box = await Hive.openBox('auth');
          await box.put('user', user);
        }
        return data;
      }
      return {};
    } on DioException catch (e) {
      final rawMessage = e.response?.data is Map ? e.response?.data['message'] : null;
      throw Exception(formatErrorMessage(rawMessage, fallback: 'Unable to verify code. Please check your connection and try again.'));
    }
  }

  Future<String?> resendVerification(String email) async {
    try {
      final response = await _dio.post('/auth/resend-verification', data: {
        'email': email.trim(),
      });
      if (response.statusCode != 200 && response.statusCode != 201) {
        throw Exception(formatErrorMessage(response.data?['message'], fallback: 'Failed to resend verification code.'));
      }
      return response.data?['otpCode']?.toString();
    } on DioException catch (e) {
      final rawMessage = e.response?.data is Map ? e.response?.data['message'] : null;
      throw Exception(formatErrorMessage(rawMessage, fallback: 'Failed to resend verification code. Please try again.'));
    }
  }

  Future<Map<String, dynamic>> validatePlayer({String? email, String? phone}) async {
    try {
      final response = await _dio.post('/auth/validate-player', data: {
        if (email != null) 'email': email.trim(),
        if (phone != null) 'phone': phone.trim(),
      });
      return Map<String, dynamic>.from(response.data);
    } catch (_) {
      return {'available': true};
    }
  }

  Future<Map<String, dynamic>> registerPlayer(Map<String, dynamic> playerData) async {
    try {
      final response = await _dio.post('/auth/register', data: {
        ...playerData,
        'clientPlatform': 'mobile',
      });
      if (response.statusCode == 200 || response.statusCode == 201) {
        return response.data;
      } else {
        throw Exception(formatErrorMessage(response.data?['message'], fallback: 'Registration failed. Please check your details.'));
      }
    } on DioException catch (e) {
      final rawMessage = e.response?.data is Map ? e.response?.data['message'] : null;
      throw Exception(formatErrorMessage(rawMessage, fallback: 'Registration failed. Please check your details and try again.'));
    }
  }

  Future<Map<String, dynamic>> forgotPassword(String email) async {
    try {
      final response = await _dio.post(
        '/auth/forgot-password',
        data: {
          'email': email.trim(),
          'platform': 'mobile',
        },
        options: Options(
          headers: {
            'x-platform': 'mobile',
            'x-client-platform': 'mobile',
          },
        ),
      );
      if (response.statusCode == 200 || response.statusCode == 201) {
        return Map<String, dynamic>.from(response.data);
      } else {
        throw Exception(formatErrorMessage(response.data?['message'], fallback: 'Failed to send reset link. Please try again.'));
      }
    } on DioException catch (e) {
      final rawMessage = e.response?.data is Map ? e.response?.data['message'] : null;
      throw Exception(formatErrorMessage(rawMessage, fallback: 'Failed to send reset link. Please try again.'));
    }
  }

  Future<void> resetPassword(String token, String newPassword) async {
    try {
      final response = await _dio.post(
        '/auth/reset-password',
        data: {
          'token': token.trim(),
          'newPassword': newPassword,
          'platform': 'mobile',
        },
        options: Options(
          headers: {
            'x-platform': 'mobile',
            'x-client-platform': 'mobile',
          },
        ),
      );
      if (response.statusCode != 200 && response.statusCode != 201) {
        throw Exception(formatErrorMessage(response.data?['message'], fallback: 'Failed to reset password. The link might be invalid or expired.'));
      }
    } on DioException catch (e) {
      final rawMessage = e.response?.data is Map ? e.response?.data['message'] : null;
      throw Exception(formatErrorMessage(rawMessage, fallback: 'Failed to reset password. The link might be invalid or expired.'));
    }
  }
}
