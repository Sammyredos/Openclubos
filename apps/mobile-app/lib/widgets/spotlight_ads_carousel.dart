import 'dart:async';
import 'package:flutter/material.dart';
import '../core/theme/editorial_theme.dart';
import '../services/spotlight_ads_service.dart';

class _SpotlightPalette {
  final Color bg;
  final Color border;
  final Color eyebrow;
  final Color pillBg;
  final Color pillText;
  final Color title;
  final Color subtitle;
  final Color ctaBg;
  final Color ctaText;
  final Color tileBg;

  const _SpotlightPalette({
    required this.bg,
    required this.border,
    required this.eyebrow,
    required this.pillBg,
    required this.pillText,
    required this.title,
    required this.subtitle,
    required this.ctaBg,
    required this.ctaText,
    required this.tileBg,
  });
}

_SpotlightPalette _paletteForTheme(String key) {
  switch (key) {
    case 'clubhouse_forest':
      return const _SpotlightPalette(
        bg: Color(0xFF0F3D2E),
        border: Color(0xFF1F6B4F),
        eyebrow: Color(0xFFC9F26B),
        pillBg: Color(0xFFC9F26B),
        pillText: Color(0xFF0F3D2E),
        title: Color(0xFFFFFDF7),
        subtitle: Color(0xFFDDEEE4),
        ctaBg: Color(0xFFC9F26B),
        ctaText: Color(0xFF0F3D2E),
        tileBg: Color(0xFF1A523F),
      );
    case 'regal_championship':
      return const _SpotlightPalette(
        bg: Color(0xFF0F2046),
        border: Color(0xFF243B6B),
        eyebrow: Color(0xFFE7C45B),
        pillBg: Color(0xFFE7C45B),
        pillText: Color(0xFF0F2046),
        title: Color(0xFFFFFDF7),
        subtitle: Color(0xFFD6E0F5),
        ctaBg: Color(0xFFE7C45B),
        ctaText: Color(0xFF0F2046),
        tileBg: Color(0xFF1A3163),
      );
    case 'heritage_gold':
      return const _SpotlightPalette(
        bg: Color(0xFFFAF3DC),
        border: Color(0xFFE5D29A),
        eyebrow: Color(0xFF7A5A12),
        pillBg: Color(0xFF0F3D2E),
        pillText: Color(0xFFC9F26B),
        title: Color(0xFF0F3D2E),
        subtitle: Color(0xFF9A6B13),
        ctaBg: Color(0xFF0F3D2E),
        ctaText: Colors.white,
        tileBg: Color(0xFFF3E5B8),
      );
    case 'invitational_wine':
      return const _SpotlightPalette(
        bg: Color(0xFF4A1525),
        border: Color(0xFF6B2238),
        eyebrow: Color(0xFFF3D5A5),
        pillBg: Color(0xFFF3D5A5),
        pillText: Color(0xFF4A1525),
        title: Color(0xFFFFFDF7),
        subtitle: Color(0xFFF2D7DF),
        ctaBg: Color(0xFFF3D5A5),
        ctaText: Color(0xFF4A1525),
        tileBg: Color(0xFF612034),
      );
    case 'warm_paper':
    default:
      return _SpotlightPalette(
        bg: EditorialColors.paper,
        border: EditorialColors.border(0.10),
        eyebrow: EditorialColors.forest,
        pillBg: EditorialColors.forest,
        pillText: Colors.white,
        title: EditorialColors.forest,
        subtitle: const Color(0xFFEA580C),
        ctaBg: EditorialColors.forest,
        ctaText: Colors.white,
        tileBg: const Color(0xFFE8F5ED),
      );
  }
}

/// Auto-scrolling & swipeable Home Spotlight Ads carousel (no pagination dots).
/// Falls back cleanly to the default OpenClubOS LIVE Leaderboard card when no campaign is active.
class SpotlightAdsCarousel extends StatefulWidget {
  final List<SpotlightAdItem> ads;
  final VoidCallback onOpenLeaderboard;
  final void Function(SpotlightAdItem ad) onTapAd;

  const SpotlightAdsCarousel({
    super.key,
    required this.ads,
    required this.onOpenLeaderboard,
    required this.onTapAd,
  });

  @override
  State<SpotlightAdsCarousel> createState() => _SpotlightAdsCarouselState();
}

class _SpotlightAdsCarouselState extends State<SpotlightAdsCarousel> {
  final PageController _pageController = PageController();
  Timer? _autoTimer;
  int _currentIndex = 0;

  @override
  void initState() {
    super.initState();
    _restartAutoScroll();
  }

  @override
  void didUpdateWidget(covariant SpotlightAdsCarousel oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.ads.length != widget.ads.length) {
      _currentIndex = 0;
      _restartAutoScroll();
    }
  }

  void _restartAutoScroll() {
    _autoTimer?.cancel();
    if (widget.ads.length <= 1) return;
    _autoTimer = Timer.periodic(const Duration(seconds: 5), (_) {
      if (!mounted || !_pageController.hasClients) return;
      final next = (_currentIndex + 1) % widget.ads.length;
      _pageController.animateToPage(
        next,
        duration: const Duration(milliseconds: 420),
        curve: Curves.easeOutCubic,
      );
    });
  }

  @override
  void dispose() {
    _autoTimer?.cancel();
    _pageController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (widget.ads.isEmpty) {
      return _buildDefaultLiveCard();
    }
    return SizedBox(
      height: 162,
      child: PageView.builder(
        controller: _pageController,
        itemCount: widget.ads.length,
        onPageChanged: (idx) => setState(() => _currentIndex = idx),
        itemBuilder: (context, idx) => _buildAdCard(widget.ads[idx]),
      ),
    );
  }

  Widget _buildDefaultLiveCard() {
    return GestureDetector(
      onTap: widget.onOpenLeaderboard,
      child: Container(
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          color: EditorialColors.paper,
          borderRadius: BorderRadius.circular(24),
          border: Border.all(color: EditorialColors.border(0.10)),
        ),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text(
                        'OPENCLUBOS',
                        style: EditorialText.sans(
                          size: 11,
                          weight: FontWeight.w800,
                          letterSpacing: 1.2,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: EditorialColors.forest,
                          borderRadius: BorderRadius.circular(99),
                        ),
                        child: Text(
                          'LIVE',
                          style: EditorialText.sans(
                            size: 10,
                            weight: FontWeight.w800,
                            color: Colors.white,
                            letterSpacing: 0.8,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Score. Track. Win.',
                    style: EditorialText.serif(size: 22, height: 1.15),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Live Leaderboard',
                    style: EditorialText.sans(
                      size: 13,
                      weight: FontWeight.w600,
                      color: const Color(0xFFEA580C),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
                    decoration: BoxDecoration(
                      color: EditorialColors.forest,
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Text(
                      'LEADERBOARD',
                      style: EditorialText.sans(
                        size: 11,
                        weight: FontWeight.w800,
                        color: Colors.white,
                        letterSpacing: 0.8,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            const EditorialIconTile(
              icon: Icons.leaderboard_rounded,
              size: 76,
              iconSize: 34,
              radius: 22,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildAdCard(SpotlightAdItem ad) {
    final p = _paletteForTheme(ad.themeKey);
    return GestureDetector(
      onTap: () => widget.onTapAd(ad),
      child: Container(
        margin: const EdgeInsets.symmetric(horizontal: 2),
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          color: p.bg,
          borderRadius: BorderRadius.circular(24),
          border: Border.all(color: p.border),
        ),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Row(
                    children: [
                      Flexible(
                        child: Text(
                          ad.eyebrow.toUpperCase(),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: EditorialText.sans(
                            size: 10,
                            weight: FontWeight.w800,
                            color: p.eyebrow,
                            letterSpacing: 1.1,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: p.pillBg,
                          borderRadius: BorderRadius.circular(99),
                        ),
                        child: Text(
                          ad.pillText.toUpperCase(),
                          style: EditorialText.sans(
                            size: 9,
                            weight: FontWeight.w800,
                            color: p.pillText,
                            letterSpacing: 0.7,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    ad.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: EditorialText.serif(size: 20, color: p.title, height: 1.15),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    ad.subtitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: EditorialText.sans(
                      size: 12,
                      weight: FontWeight.w600,
                      color: p.subtitle,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                    decoration: BoxDecoration(
                      color: p.ctaBg,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      ad.ctaLabel.toUpperCase(),
                      style: EditorialText.sans(
                        size: 11,
                        weight: FontWeight.w800,
                        color: p.ctaText,
                        letterSpacing: 0.8,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            Container(
              width: 76,
              height: 76,
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: p.tileBg,
                borderRadius: BorderRadius.circular(20),
              ),
              child: CourseLogoAvatar(
                logoUrl: ad.logoUrl,
                name: ad.title,
                size: 60,
                radius: 14,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
