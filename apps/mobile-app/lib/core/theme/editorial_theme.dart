import 'dart:convert';
import 'package:flutter/material.dart';
import '../api/api_client.dart';

/// Shared OpenClubOS Mobile Editorial Theme tokens (`.agents/AGENTS.md` Section 7)
class EditorialColors {
  static const Color cream = Color(0xFFF5F1E6);
  static const Color paper = Color(0xFFFFFDF7);
  static const Color forest = Color(0xFF0F3D2E);
  static const Color moss = Color(0xFF1F6B4F);
  static const Color lime = Color(0xFFC9F26B);
  static const Color navy = Color(0xFF0F2046);
  static const Color gold = Color(0xFFE7C45B);
  static const Color danger = Color(0xFFDC2626);
  static const Color dangerSoft = Color(0xFFFEE2E2);

  static Color border([double opacity = 0.10]) => forest.withOpacity(opacity);
}

class EditorialText {
  static TextStyle serif({
    double size = 20,
    FontWeight weight = FontWeight.w700,
    Color color = EditorialColors.forest,
    double? height,
  }) =>
      TextStyle(
        fontFamily: 'Fraunces',
        fontSize: size,
        fontWeight: weight,
        color: color,
        height: height,
        letterSpacing: -0.3,
      );

  static TextStyle sans({
    double size = 14,
    FontWeight weight = FontWeight.w500,
    Color color = EditorialColors.forest,
    double? height,
    double? letterSpacing,
  }) =>
      TextStyle(
        fontFamily: 'Inter',
        fontSize: size,
        fontWeight: weight,
        color: color,
        height: height,
        letterSpacing: letterSpacing,
      );
}

/// Standard lime squircle icon tile (`#c9f26b` bg + `#0f3d2e` icon) per Section 7
class EditorialIconTile extends StatelessWidget {
  final IconData icon;
  final double size;
  final double iconSize;
  final double radius;

  const EditorialIconTile({
    super.key,
    required this.icon,
    this.size = 44,
    this.iconSize = 22,
    this.radius = 14,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: EditorialColors.lime,
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(color: EditorialColors.border(0.10)),
      ),
      child: Icon(icon, size: iconSize, color: EditorialColors.forest),
    );
  }
}

/// Renders a Golf Course / Club logo from either a backend `/api/courses/:id/logo` URL,
/// an external HTTPS URL, or an inline `data:image/...;base64,...` URI with graceful fallback.
class CourseLogoAvatar extends StatelessWidget {
  final String? logoUrl;
  final String name;
  final double size;
  final double radius;

  const CourseLogoAvatar({
    super.key,
    required this.logoUrl,
    required this.name,
    this.size = 46,
    this.radius = 14,
  });

  String _initials(String raw) {
    final parts = raw.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
    if (parts.length >= 2) return '${parts[0][0]}${parts[1][0]}'.toUpperCase();
    if (parts.isNotEmpty && parts[0].length >= 2) return parts[0].substring(0, 2).toUpperCase();
    return 'GC';
  }

  @override
  Widget build(BuildContext context) {
    final resolved = ApiClient.resolveMediaUrl(logoUrl);
    Widget child;

    if (resolved != null && resolved.startsWith('data:image/')) {
      final commaIdx = resolved.indexOf(',');
      if (commaIdx != -1 && !resolved.startsWith('data:image/svg')) {
        try {
          final bytes = base64Decode(resolved.substring(commaIdx + 1));
          child = Image.memory(
            bytes,
            fit: BoxFit.contain,
            errorBuilder: (_, __, ___) => _fallback(),
          );
        } catch (_) {
          child = _fallback();
        }
      } else {
        child = _fallback();
      }
    } else if (resolved != null && (resolved.startsWith('http://') || resolved.startsWith('https://'))) {
      child = Image.network(
        resolved,
        fit: BoxFit.contain,
        errorBuilder: (_, __, ___) => _fallback(),
      );
    } else {
      child = _fallback();
    }

    return Container(
      width: size,
      height: size,
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(color: EditorialColors.border(0.10)),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular((radius - 3).clamp(4, 24).toDouble()),
        child: child,
      ),
    );
  }

  Widget _fallback() {
    return Container(
      color: EditorialColors.lime,
      alignment: Alignment.center,
      child: Text(
        _initials(name),
        style: EditorialText.sans(
          size: size * 0.30,
          weight: FontWeight.w800,
          color: EditorialColors.forest,
        ),
      ),
    );
  }
}

/// Flush editorial confirmation bottom sheet with double-halo lime icon badge
Future<bool?> showEditorialConfirmSheet({
  required BuildContext context,
  required IconData icon,
  required String title,
  required String message,
  required String confirmLabel,
  String cancelLabel = 'Cancel',
  bool destructive = false,
}) {
  return showModalBottomSheet<bool>(
    context: context,
    backgroundColor: Colors.transparent,
    isScrollControlled: true,
    builder: (ctx) {
      return Container(
        decoration: const BoxDecoration(
          color: EditorialColors.paper,
          borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
        ),
        padding: EdgeInsets.fromLTRB(
          24,
          12,
          24,
          MediaQuery.of(ctx).padding.bottom + 24,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: EditorialColors.border(0.18),
                borderRadius: BorderRadius.circular(99),
              ),
            ),
            const SizedBox(height: 22),
            // Double-halo lime icon badge (Section 7 standard)
            Container(
              width: 76,
              height: 76,
              decoration: BoxDecoration(
                color: EditorialColors.lime.withOpacity(0.35),
                borderRadius: BorderRadius.circular(24),
              ),
              alignment: Alignment.center,
              child: Container(
                width: 54,
                height: 54,
                decoration: BoxDecoration(
                  color: EditorialColors.lime,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: EditorialColors.border(0.10)),
                ),
                child: Icon(icon, size: 26, color: EditorialColors.forest),
              ),
            ),
            const SizedBox(height: 18),
            Text(
              title,
              textAlign: TextAlign.center,
              style: EditorialText.serif(size: 20, weight: FontWeight.w700),
            ),
            const SizedBox(height: 8),
            Text(
              message,
              textAlign: TextAlign.center,
              style: EditorialText.sans(
                size: 14,
                weight: FontWeight.w400,
                color: EditorialColors.forest.withOpacity(0.70),
                height: 1.5,
              ),
            ),
            const SizedBox(height: 24),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => Navigator.of(ctx).pop(false),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      side: BorderSide(color: EditorialColors.border(0.18)),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                    ),
                    child: Text(
                      cancelLabel,
                      style: EditorialText.sans(
                        size: 14,
                        weight: FontWeight.w600,
                        color: EditorialColors.forest,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: ElevatedButton(
                    onPressed: () => Navigator.of(ctx).pop(true),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: destructive
                          ? EditorialColors.danger
                          : EditorialColors.forest,
                      foregroundColor: Colors.white,
                      elevation: 0,
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                    ),
                    child: Text(
                      confirmLabel,
                      style: EditorialText.sans(
                        size: 14,
                        weight: FontWeight.w700,
                        color: Colors.white,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      );
    },
  );
}

/// Floating editorial toast matching `mobile-preview`'s dark pill toaster
/// with a lime/rose/amber icon badge.
void showEditorialToast(
  BuildContext context,
  String message, {
  bool isError = false,
  bool isWarning = false,
  Duration duration = const Duration(seconds: 3),
}) {
  final messenger = ScaffoldMessenger.maybeOf(context);
  if (messenger == null) return;
  final badgeBg = isError
      ? EditorialColors.danger
      : (isWarning ? const Color(0xFFD97706) : EditorialColors.lime);
  final iconColor = isError ? Colors.white : EditorialColors.forest;
  final iconData = isError
      ? Icons.error_outline_rounded
      : (isWarning ? Icons.warning_amber_rounded : Icons.check_rounded);

  messenger.hideCurrentSnackBar();
  messenger.showSnackBar(
    SnackBar(
      behavior: SnackBarBehavior.floating,
      backgroundColor: EditorialColors.forest,
      elevation: 8,
      duration: duration,
      margin: const EdgeInsets.fromLTRB(16, 0, 16, 18),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: BorderSide(color: Colors.white.withOpacity(0.10)),
      ),
      content: Row(
        children: [
          Container(
            width: 28,
            height: 28,
            decoration: BoxDecoration(
              color: badgeBg,
              borderRadius: BorderRadius.circular(9),
            ),
            alignment: Alignment.center,
            child: Icon(iconData, size: 17, color: iconColor),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              message,
              style: EditorialText.sans(
                size: 13.5,
                weight: FontWeight.w600,
                color: Colors.white,
                height: 1.3,
              ),
            ),
          ),
        ],
      ),
    ),
  );
}
