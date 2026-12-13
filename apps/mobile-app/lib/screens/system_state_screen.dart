import 'package:flutter/material.dart';
import '../core/theme/editorial_theme.dart';

enum SystemStateMode { offline, maintenance, error }

/// Context-aware Offline / Maintenance / Error screen (1-to-1 parity with mobile-preview SystemStateScreen)
class SystemStateScreen extends StatelessWidget {
  final SystemStateMode mode;
  final String? activeRoundLabel;
  final VoidCallback? onContinueOfflineScoring;
  final VoidCallback? onRetry;

  const SystemStateScreen({
    super.key,
    this.mode = SystemStateMode.offline,
    this.activeRoundLabel,
    this.onContinueOfflineScoring,
    this.onRetry,
  });

  @override
  Widget build(BuildContext context) {
    final IconData icon;
    final String title;
    final String body;
    switch (mode) {
      case SystemStateMode.maintenance:
        icon = Icons.build_circle_outlined;
        title = 'Clubhouse Maintenance';
        body = 'OpenClubOS is applying a quick system upgrade. Your rounds and scores are safely backed up.';
        break;
      case SystemStateMode.error:
        icon = Icons.error_outline_rounded;
        title = 'Something Went Wrong';
        body = 'We hit a snag reaching the server. Tap Retry to refresh your screen.';
        break;
      case SystemStateMode.offline:
        icon = Icons.wifi_off_rounded;
        title = 'You Are Offline';
        body = activeRoundLabel != null
            ? 'No internet detected on the course. You can keep scoring "$activeRoundLabel" offline — scores auto-sync as soon as signal returns.'
            : 'No internet connection detected. Check your mobile data or Wi-Fi and tap Retry.';
        break;
    }

    return Scaffold(
      backgroundColor: EditorialColors.cream,
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(28),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              // Double-halo lime icon badge (Section 7 standard)
              Container(
                width: 96,
                height: 96,
                decoration: BoxDecoration(
                  color: EditorialColors.lime.withOpacity(0.35),
                  borderRadius: BorderRadius.circular(28),
                ),
                alignment: Alignment.center,
                child: EditorialIconTile(icon: icon, size: 68, iconSize: 32, radius: 22),
              ),
              const SizedBox(height: 24),
              Text(title, textAlign: TextAlign.center, style: EditorialText.serif(size: 24)),
              const SizedBox(height: 10),
              Text(
                body,
                textAlign: TextAlign.center,
                style: EditorialText.sans(
                  size: 14,
                  color: EditorialColors.forest.withOpacity(0.70),
                  height: 1.55,
                ),
              ),
              const SizedBox(height: 28),
              if (mode == SystemStateMode.offline && onContinueOfflineScoring != null) ...[
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: onContinueOfflineScoring,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: EditorialColors.forest,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
                    ),
                    child: Text(
                      'Continue Offline Scoring →',
                      style: EditorialText.sans(size: 15, weight: FontWeight.w700, color: Colors.white),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
              ],
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: onRetry ?? () => Navigator.of(context).maybePop(),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 15),
                    side: BorderSide(color: EditorialColors.border(0.20)),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
                  ),
                  child: Text(
                    'Retry Connection',
                    style: EditorialText.sans(size: 14, weight: FontWeight.w700, color: EditorialColors.forest),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
