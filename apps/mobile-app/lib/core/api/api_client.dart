import 'dart:io' show Platform;
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart' show kIsWeb, debugPrint;
import 'package:flutter/material.dart';
import '../storage/secure_token_storage.dart';

/// Shared navigator key so 401 session expirations can cleanly route back to /login
final GlobalKey<NavigatorState> appNavigatorKey = GlobalKey<NavigatorState>();

class ApiClient {
  final Dio _dio;
  static bool _handlingUnauthorized = false;

  static String resolveBaseUrl() {
    const envUrl = String.fromEnvironment('API_URL', defaultValue: '');
    if (envUrl.isNotEmpty) {
      final trimmed = envUrl.trim().replaceAll(RegExp(r'/+$'), '');
      return trimmed.endsWith('/api') ? trimmed : '$trimmed/api';
    }
    if (!kIsWeb && Platform.isAndroid) {
      return 'http://10.0.2.2:3001/api';
    }
    return 'http://localhost:3001/api';
  }

  /// Resolves the dynamic application URL without hardcoded domains.
  static String resolveAppUrl() {
    return kIsWeb
        ? Uri.base.origin
        : const String.fromEnvironment('APP_URL', defaultValue: '').isNotEmpty
            ? const String.fromEnvironment('APP_URL')
            : resolveBaseUrl().replaceAll(RegExp(r'/api/?$'), '');
  }

  /// Resolves relative backend media paths (e.g. `/api/courses/:id/logo?v=...`)
  /// into full absolute URLs suitable for Flutter `Image.network`.
  static String? resolveMediaUrl(String? raw) {
    if (raw == null || raw.trim().isEmpty) return null;
    final trimmed = raw.trim();
    if (trimmed.startsWith('http://') ||
        trimmed.startsWith('https://') ||
        trimmed.startsWith('data:')) {
      return trimmed;
    }
    final origin = resolveBaseUrl().replaceAll(RegExp(r'/api/?$'), '');
    if (trimmed.startsWith('/')) {
      return '$origin$trimmed';
    }
    return '$origin/$trimmed';
  }

  ApiClient()
      : _dio = Dio(BaseOptions(
          baseUrl: resolveBaseUrl(),
          connectTimeout: const Duration(seconds: 12),
          receiveTimeout: const Duration(seconds: 15),
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'x-client-platform': 'mobile',
          },
        )) {
    _dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) async {
        try {
          final token = await SecureTokenStorage.readToken();
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
        } catch (e) {
          debugPrint('ApiClient onRequest error reading token: $e');
        }
        return handler.next(options);
      },
      onError: (DioException e, handler) async {
        final status = e.response?.statusCode;
        final path = e.requestOptions.path;
        final isAuthEndpoint = path.contains('/auth/login') ||
            path.contains('/auth/register') ||
            path.contains('/auth/verify-email') ||
            path.contains('/auth/forgot-password') ||
            path.contains('/auth/reset-password');
        if (status == 401 && !isAuthEndpoint && !_handlingUnauthorized) {
          _handlingUnauthorized = true;
          try {
            await SecureTokenStorage.clearAll();
            final nav = appNavigatorKey.currentState;
            if (nav != null) {
              nav.pushNamedAndRemoveUntil('/login', (route) => false);
            }
          } finally {
            Future.delayed(const Duration(seconds: 2), () {
              _handlingUnauthorized = false;
            });
          }
        }
        return handler.next(e);
      },
    ));
  }

  Dio get dio => _dio;
}
