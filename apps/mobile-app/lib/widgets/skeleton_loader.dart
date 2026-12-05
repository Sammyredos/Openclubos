import 'package:flutter/material.dart';

/// Reusable bone element that pulses gently to indicate loading state
class SkeletonBone extends StatefulWidget {
  final double? width;
  final double? height;
  final BorderRadius? borderRadius;
  final Color? color;
  final EdgeInsetsGeometry? margin;

  const SkeletonBone({
    super.key,
    this.width,
    this.height,
    this.borderRadius,
    this.color,
    this.margin,
  });

  @override
  State<SkeletonBone> createState() => _SkeletonBoneState();
}

class _SkeletonBoneState extends State<SkeletonBone>
    with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  late Animation<double> _animation;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 950),
    )..repeat(reverse: true);
    _animation = Tween<double>(begin: 0.45, end: 0.95).animate(
      CurvedAnimation(parent: _controller, curve: Curves.easeInOut),
    );
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _animation,
      builder: (context, child) {
        return Container(
          width: widget.width,
          height: widget.height,
          margin: widget.margin,
          decoration: BoxDecoration(
            color: (widget.color ?? const Color(0xFFE2EDE5))
                .withOpacity(_animation.value),
            borderRadius: widget.borderRadius ?? BorderRadius.circular(8),
          ),
        );
      },
    );
  }
}

/// 1. Player Hub Skeleton Loader matching Competitor Profile & Tournament Hub layout
class HubSkeleton extends StatelessWidget {
  const HubSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5F1E6),
      body: SingleChildScrollView(
        physics: const NeverScrollableScrollPhysics(),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Top Scenic Hero Placeholder
            Container(
              height: 310,
              width: double.infinity,
              color: const Color(0xFF0A2619),
              padding: const EdgeInsets.fromLTRB(16, 44, 16, 24),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Top Action Bar Icons
                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      _buildCircularIconPlaceholder(),
                      const SizedBox(width: 8),
                      _buildCircularIconPlaceholder(),
                      const SizedBox(width: 8),
                      _buildCircularIconPlaceholder(),
                      const SizedBox(width: 8),
                      _buildCircularIconPlaceholder(),
                    ],
                  ),
                  // Avatar & Player Identity Bones
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const SkeletonBone(
                        width: 56,
                        height: 56,
                        borderRadius: BorderRadius.all(Radius.circular(28)),
                        color: Colors.white24,
                      ),
                      const SizedBox(height: 10),
                      const SkeletonBone(
                        width: 110,
                        height: 11,
                        borderRadius: BorderRadius.all(Radius.circular(6)),
                        color: Colors.white24,
                      ),
                      const SizedBox(height: 6),
                      const SkeletonBone(
                        width: 170,
                        height: 22,
                        borderRadius: BorderRadius.all(Radius.circular(8)),
                        color: Colors.white30,
                      ),
                      const SizedBox(height: 10),
                      const SkeletonBone(
                        width: 130,
                        height: 24,
                        borderRadius: BorderRadius.all(Radius.circular(12)),
                        color: Colors.white24,
                      ),
                    ],
                  ),
                ],
              ),
            ),

            // Dual Floating Action Cards
            Transform.translate(
              offset: const Offset(0, -20),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Row(
                  children: [
                    Expanded(child: _buildFloatingActionCardSkeleton()),
                    const SizedBox(width: 10),
                    Expanded(child: _buildFloatingActionCardSkeleton()),
                  ],
                ),
              ),
            ),


            // Friends Playing Now Row Skeleton
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const SkeletonBone(
                    width: 140,
                    height: 14,
                    color: Color(0xFFCBD5E1),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: List.generate(
                      4,
                      (index) => Container(
                        margin: const EdgeInsets.only(right: 12),
                        child: const SkeletonBone(
                          width: 48,
                          height: 48,
                          borderRadius: BorderRadius.all(Radius.circular(24)),
                          color: Color(0xFFE2E8F0),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),

            const SizedBox(height: 20),

            // Featured Tournaments Section Skeleton
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const SkeletonBone(
                    width: 160,
                    height: 14,
                    color: Color(0xFFCBD5E1),
                  ),
                  const SizedBox(height: 10),
                  Container(
                    height: 76,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                      boxShadow: const [
                        BoxShadow(
                          color: Color(0x0D000000),
                          blurRadius: 2,
                          offset: Offset(0, 1),
                        ),
                      ],
                    ),
                    padding: const EdgeInsets.all(12),
                    child: Row(
                      children: [
                        const SkeletonBone(
                          width: 50,
                          height: 50,
                          borderRadius: BorderRadius.all(Radius.circular(12)),
                          color: Color(0xFFE2EDE5),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: const [
                              SkeletonBone(
                                width: 170,
                                height: 14,
                                color: Color(0xFFCBD5E1),
                              ),
                              SizedBox(height: 6),
                              SkeletonBone(
                                width: 120,
                                height: 11,
                                color: Color(0xFFE2E8F0),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),

            const SizedBox(height: 16),

            // Handicap Tracker Card Skeleton
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Container(
                height: 148,
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: const Color(0xFF071326),
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: const Color(0xFF122645)),
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: const [
                        SkeletonBone(
                          width: 40,
                          height: 40,
                          borderRadius: BorderRadius.all(Radius.circular(13)),
                          color: Color(0xFF0C203B),
                        ),
                        SkeletonBone(
                          width: 110,
                          height: 24,
                          borderRadius: BorderRadius.all(Radius.circular(20)),
                          color: Color(0xFF0C203B),
                        ),
                      ],
                    ),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: const [
                        SkeletonBone(
                          width: 150,
                          height: 16,
                          color: Color(0xFF183B66),
                        ),
                        SizedBox(height: 6),
                        SkeletonBone(
                          width: 240,
                          height: 11,
                          color: Color(0xFF122645),
                        ),
                      ],
                    ),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: const [
                        SkeletonBone(
                          width: 100,
                          height: 12,
                          color: Color(0x4D38BDF8),
                        ),
                        SkeletonBone(
                          width: 32,
                          height: 32,
                          borderRadius: BorderRadius.all(Radius.circular(16)),
                          color: Color(0xFF0F2442),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),

            const SizedBox(height: 24),
          ],
        ),
      ),
    );
  }

  static Widget _buildCircularIconPlaceholder() {
    return const SkeletonBone(
      width: 36,
      height: 36,
      borderRadius: BorderRadius.all(Radius.circular(18)),
      color: Colors.white24,
    );
  }

  static Widget _buildFloatingActionCardSkeleton() {
    return Container(
      height: 68,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: const [
          BoxShadow(
            color: Color(0x0D000000),
            blurRadius: 2,
            offset: Offset(0, 1),
          ),
        ],
      ),
      padding: const EdgeInsets.symmetric(horizontal: 12),
      child: Row(
        children: [
          const SkeletonBone(
            width: 32,
            height: 32,
            borderRadius: BorderRadius.all(Radius.circular(16)),
            color: Color(0xFFE2EDE5),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: const [
                SkeletonBone(
                  width: 55,
                  height: 14,
                  color: Color(0xFFCBD5E1),
                ),
                SizedBox(height: 4),
                SkeletonBone(
                  width: 75,
                  height: 9,
                  color: Color(0xFFE2E8F0),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// 2. Tournaments Screen Skeleton Loader
class TournamentsSkeleton extends StatelessWidget {
  const TournamentsSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5F1E6),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        centerTitle: true,
        leading: Container(
          margin: const EdgeInsets.all(8),
          child: const SkeletonBone(
            width: 36,
            height: 36,
            borderRadius: BorderRadius.all(Radius.circular(18)),
            color: Color(0xFFE2E8F0),
          ),
        ),
        title: const SkeletonBone(
          width: 120,
          height: 18,
          borderRadius: BorderRadius.all(Radius.circular(6)),
          color: Color(0xFFCBD5E1),
        ),
        actions: [
          Container(
            margin: const EdgeInsets.only(right: 16),
            child: const SkeletonBone(
              width: 36,
              height: 36,
              borderRadius: BorderRadius.all(Radius.circular(18)),
              color: Color(0xFFE2EDE5),
            ),
          ),
        ],
      ),
      body: SingleChildScrollView(
        physics: const NeverScrollableScrollPhysics(),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Search Input Placeholder
            Container(
              color: Colors.white,
              padding: const EdgeInsets.fromLTRB(24, 4, 24, 14),
              child: Container(
                height: 48,
                decoration: BoxDecoration(
                  color: const Color(0xFFF5F1E6),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: const Color(0xFFE5DFD0)),
                ),
                padding: const EdgeInsets.symmetric(horizontal: 14),
                child: Row(
                  children: const [
                    SkeletonBone(
                      width: 18,
                      height: 18,
                      borderRadius: BorderRadius.all(Radius.circular(9)),
                      color: Color(0xFFCBD5E1),
                    ),
                    SizedBox(width: 10),
                    SkeletonBone(
                      width: 130,
                      height: 12,
                      color: Color(0xFFCBD5E1),
                    ),
                  ],
                ),
              ),
            ),

            // Category Filter Pills
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              child: Row(
                children: List.generate(
                  4,
                  (index) => Container(
                    margin: const EdgeInsets.only(right: 8),
                    child: SkeletonBone(
                      width: index == 0 ? 54 : 78,
                      height: 32,
                      borderRadius: const BorderRadius.all(Radius.circular(16)),
                      color: index == 0 ? Colors.white : const Color(0xFFE2E8F0),
                    ),
                  ),
                ),
              ),
            ),

            // Discover Tournament Cards
            ...List.generate(
              2,
              (index) => Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                child: Container(
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(24),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                    boxShadow: const [
                      BoxShadow(
                        color: Color(0x0A000000),
                        blurRadius: 4,
                        offset: Offset(0, 2),
                      ),
                    ],
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Top Scenic Image Skeleton Area
                      Container(
                        height: 180,
                        decoration: const BoxDecoration(
                          color: Color(0xFFE2EDE5),
                          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
                        ),
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            // Top Row: Category Badge & 2 Action Buttons
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                const SkeletonBone(
                                  width: 80,
                                  height: 24,
                                  borderRadius: BorderRadius.all(Radius.circular(8)),
                                  color: Color(0xFFE5DFD0),
                                ),
                                Row(
                                  children: const [
                                    SkeletonBone(
                                      width: 36,
                                      height: 36,
                                      borderRadius: BorderRadius.all(Radius.circular(18)),
                                      color: Color(0xFFF1F5F9),
                                    ),
                                    SizedBox(width: 8),
                                    SkeletonBone(
                                      width: 36,
                                      height: 36,
                                      borderRadius: BorderRadius.all(Radius.circular(18)),
                                      color: Color(0xFFF1F5F9),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                            // Bottom Title and Date on Image
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: const [
                                SkeletonBone(
                                  width: 220,
                                  height: 16,
                                  color: Color(0xFFF1F5F9),
                                ),
                                SizedBox(height: 6),
                                SkeletonBone(
                                  width: 110,
                                  height: 12,
                                  color: Color(0xFFE2E8F0),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),

                      // Middle Row: Club Squircle Logo, Venue & Fee
                      Padding(
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Row(
                              children: [
                                const SkeletonBone(
                                  width: 48,
                                  height: 48,
                                  borderRadius: BorderRadius.all(Radius.circular(16)),
                                  color: Color(0xFFF1F5F9),
                                ),
                                const SizedBox(width: 12),
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: const [
                                    SkeletonBone(
                                      width: 130,
                                      height: 14,
                                      color: Color(0xFFCBD5E1),
                                    ),
                                    SizedBox(height: 5),
                                    SkeletonBone(
                                      width: 90,
                                      height: 11,
                                      color: Color(0xFFE2E8F0),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: const [
                                SkeletonBone(
                                  width: 70,
                                  height: 16,
                                  color: Color(0xFFE5DFD0),
                                ),
                                SizedBox(height: 4),
                                SkeletonBone(
                                  width: 45,
                                  height: 9,
                                  color: Color(0xFFCBD5E1),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),

                      // Bottom 3-Pillar Spec Display (DURATION, FORMAT, HANDICAP)
                      Container(
                        decoration: const BoxDecoration(
                          border: Border(
                            top: BorderSide(color: Color(0xFFF1F5F9)),
                          ),
                        ),
                        padding: const EdgeInsets.symmetric(vertical: 12),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                children: const [
                                  SkeletonBone(width: 50, height: 9, color: Color(0xFFCBD5E1)),
                                  SizedBox(height: 5),
                                  SkeletonBone(width: 45, height: 13, color: Color(0xFFCBD5E1)),
                                ],
                              ),
                            ),
                            Container(width: 1, height: 24, color: const Color(0xFFF1F5F9)),
                            Expanded(
                              child: Column(
                                children: const [
                                  SkeletonBone(width: 45, height: 9, color: Color(0xFFCBD5E1)),
                                  SizedBox(height: 5),
                                  SkeletonBone(width: 60, height: 13, color: Color(0xFFCBD5E1)),
                                ],
                              ),
                            ),
                            Container(width: 1, height: 24, color: const Color(0xFFF1F5F9)),
                            Expanded(
                              child: Column(
                                children: const [
                                  SkeletonBone(width: 55, height: 9, color: Color(0xFFCBD5E1)),
                                  SizedBox(height: 5),
                                  SkeletonBone(width: 48, height: 13, color: Color(0xFFE5DFD0)),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// 3. Authentication Screens Skeleton Loader
class AuthSkeleton extends StatelessWidget {
  final bool showBackButton;
  const AuthSkeleton({super.key, this.showBackButton = false});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5F1E6),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              // Top Back Button Row (Only rendered when showBackButton is true)
              if (showBackButton) ...[
                Align(
                  alignment: Alignment.centerLeft,
                  child: const SkeletonBone(
                    width: 40,
                    height: 40,
                    borderRadius: BorderRadius.all(Radius.circular(20)),
                    color: Colors.white,
                  ),
                ),
                const SizedBox(height: 16),
              ],

              // Squircle Brand Badge (76x76 geometry)
              Container(
                width: 76,
                height: 76,
                decoration: BoxDecoration(
                  color: const Color(0xFFC9F26B),
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: const Color(0xFFE5DFD0)),
                  boxShadow: const [
                    BoxShadow(
                      color: Color(0x0A000000),
                      blurRadius: 4,
                      offset: Offset(0, 1),
                    ),
                  ],
                ),
                alignment: Alignment.center,
                child: const SkeletonBone(
                  width: 32,
                  height: 32,
                  borderRadius: BorderRadius.all(Radius.circular(16)),
                  color: Color(0xFF1F6B4F),
                ),
              ),
              const SizedBox(height: 24),

              // Title and Subtitle Bones
              const SkeletonBone(
                width: 180,
                height: 24,
                borderRadius: BorderRadius.all(Radius.circular(8)),
                color: Color(0xFFCBD5E1),
              ),
              const SizedBox(height: 8),
              const SkeletonBone(
                width: 130,
                height: 13,
                borderRadius: BorderRadius.all(Radius.circular(6)),
                color: Color(0xFFE2E8F0),
              ),
              const SizedBox(height: 28),

              // Inputs & Buttons
              Container(
                height: 48,
                decoration: BoxDecoration(
                  color: const Color(0xFFF5F1E6),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: const Color(0xFFE5DFD0)),
                ),
              ),
              const SizedBox(height: 16),
              Container(
                height: 48,
                decoration: BoxDecoration(
                  color: const Color(0xFFF5F1E6),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: const Color(0xFFE5DFD0)),
                ),
              ),
              const SizedBox(height: 24),

              // Primary Action Button Skeleton (48px height)
              Container(
                height: 48,
                width: double.infinity,
                decoration: BoxDecoration(
                  color: const Color(0xFF1F6B4F).withOpacity(0.3),
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// 4. Tournament Details Screen Skeleton Loader
class TournamentDetailsSkeleton extends StatelessWidget {
  const TournamentDetailsSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5F1E6),
      body: Column(
        children: [
          Expanded(
            child: SingleChildScrollView(
              physics: const NeverScrollableScrollPhysics(),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Top Hero Cover Banner (Height: 330)
                  Container(
                    height: 330,
                    width: double.infinity,
                    color: const Color(0xFF052417),
                    child: SafeArea(
                      bottom: false,
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            // Top Bar: Back Button & Actions
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                const SkeletonBone(
                                  width: 40,
                                  height: 40,
                                  borderRadius: BorderRadius.all(Radius.circular(20)),
                                  color: Colors.white24,
                                ),
                                Row(
                                  children: const [
                                    SkeletonBone(
                                      width: 40,
                                      height: 40,
                                      borderRadius: BorderRadius.all(Radius.circular(20)),
                                      color: Colors.white24,
                                    ),
                                    SizedBox(width: 8),
                                    SkeletonBone(
                                      width: 40,
                                      height: 40,
                                      borderRadius: BorderRadius.all(Radius.circular(20)),
                                      color: Colors.white24,
                                    ),
                                  ],
                                ),
                              ],
                            ),
                            const Spacer(),
                            // Division Badge Bone
                            const SkeletonBone(
                              width: 100,
                              height: 22,
                              borderRadius: BorderRadius.all(Radius.circular(8)),
                              color: Color(0xFF1F6B4F),
                            ),
                            const SizedBox(height: 10),
                            // Title Bone
                            const SkeletonBone(
                              width: 260,
                              height: 24,
                              borderRadius: BorderRadius.all(Radius.circular(6)),
                              color: Color(0xFFF1F5F9),
                            ),
                            const SizedBox(height: 8),
                            // Date Bone
                            const SkeletonBone(
                              width: 120,
                              height: 14,
                              borderRadius: BorderRadius.all(Radius.circular(4)),
                              color: Color(0xFFCBD5E1),
                            ),
                            const SizedBox(height: 36),
                          ],
                        ),
                      ),
                    ),
                  ),

                  // Floating Spec Card (overlapping hero banner)
                  Transform.translate(
                    offset: const Offset(0, -28),
                    child: Container(
                      margin: const EdgeInsets.symmetric(horizontal: 16),
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(24),
                        border: Border.all(color: const Color(0xFFF1F5F9)),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withOpacity(0.04),
                            blurRadius: 6,
                            offset: const Offset(0, 2),
                          ),
                        ],
                      ),
                      child: Column(
                        children: [
                          // Top 3-Spec Row (DURATION, FORMAT, HANDICAP)
                          Row(
                            children: [
                              Expanded(
                                child: Column(
                                  children: const [
                                    SkeletonBone(width: 50, height: 9, color: Color(0xFFCBD5E1)),
                                    SizedBox(height: 6),
                                    SkeletonBone(width: 48, height: 14, color: Color(0xFFCBD5E1)),
                                  ],
                                ),
                              ),
                              Container(width: 1, height: 28, color: const Color(0xFFF1F5F9)),
                              Expanded(
                                child: Column(
                                  children: const [
                                    SkeletonBone(width: 45, height: 9, color: Color(0xFFCBD5E1)),
                                    SizedBox(height: 6),
                                    SkeletonBone(width: 65, height: 14, color: Color(0xFFCBD5E1)),
                                  ],
                                ),
                              ),
                              Container(width: 1, height: 28, color: const Color(0xFFF1F5F9)),
                              Expanded(
                                child: Column(
                                  children: const [
                                    SkeletonBone(width: 55, height: 9, color: Color(0xFFCBD5E1)),
                                    SizedBox(height: 6),
                                    SkeletonBone(width: 52, height: 14, color: Color(0xFFE5DFD0)),
                                  ],
                                ),
                              ),
                            ],
                          ),

                          const SizedBox(height: 14),
                          Container(height: 1, color: const Color(0xFFF1F5F9)),
                          const SizedBox(height: 14),

                          // Bottom Row: Club & Entry Fee
                          Row(
                            children: [
                              // Club Squircle + Name
                              Expanded(
                                child: Row(
                                  children: [
                                    const SkeletonBone(
                                      width: 44,
                                      height: 44,
                                      borderRadius: BorderRadius.all(Radius.circular(16)),
                                      color: Color(0xFFF5F1E6),
                                    ),
                                    const SizedBox(width: 10),
                                    Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: const [
                                        SkeletonBone(width: 32, height: 8, color: Color(0xFFCBD5E1)),
                                        SizedBox(height: 5),
                                        SkeletonBone(width: 80, height: 13, color: Color(0xFF0F3D2E)),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                              // Entry Fee Squircle + Amount
                              Expanded(
                                child: Row(
                                  children: [
                                    const SkeletonBone(
                                      width: 44,
                                      height: 44,
                                      borderRadius: BorderRadius.all(Radius.circular(16)),
                                      color: Color(0xFFF5F1E6),
                                    ),
                                    const SizedBox(width: 10),
                                    Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: const [
                                        SkeletonBone(width: 55, height: 8, color: Color(0xFFCBD5E1)),
                                        SizedBox(height: 5),
                                        SkeletonBone(width: 65, height: 14, color: Color(0xFF1F6B4F)),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),

                  // About Tournament Section
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Container(
                              width: 6,
                              height: 20,
                              decoration: BoxDecoration(
                                color: const Color(0xFF1F6B4F),
                                borderRadius: BorderRadius.circular(3),
                              ),
                            ),
                            const SizedBox(width: 8),
                            const SkeletonBone(
                              width: 150,
                              height: 18,
                              borderRadius: BorderRadius.all(Radius.circular(4)),
                              color: Color(0xFF0F3D2E),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        const SkeletonBone(
                          width: double.infinity,
                          height: 12,
                          color: Color(0xFFCBD5E1),
                        ),
                        const SizedBox(height: 6),
                        const SkeletonBone(
                          width: double.infinity,
                          height: 12,
                          color: Color(0xFFCBD5E1),
                        ),
                        const SizedBox(height: 6),
                        const SkeletonBone(
                          width: 220,
                          height: 12,
                          color: Color(0xFFCBD5E1),
                        ),
                        const SizedBox(height: 16),
                        // Feature Pills
                        Row(
                          children: const [
                            SkeletonBone(
                              width: 110,
                              height: 28,
                              borderRadius: BorderRadius.all(Radius.circular(14)),
                              color: Color(0xFFF5F1E6),
                            ),
                            SizedBox(width: 8),
                            SkeletonBone(
                              width: 95,
                              height: 28,
                              borderRadius: BorderRadius.all(Radius.circular(14)),
                              color: Color(0xFFF5F1E6),
                            ),
                            SizedBox(width: 8),
                            SkeletonBone(
                              width: 85,
                              height: 28,
                              borderRadius: BorderRadius.all(Radius.circular(14)),
                              color: Color(0xFFF5F1E6),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 32),
                ],
              ),
            ),
          ),

          // Pinned Bottom Action Button Bar
          Container(
            padding: const EdgeInsets.all(16),
            decoration: const BoxDecoration(
              color: Colors.white,
              border: Border(top: BorderSide(color: Color(0xFFF1F5F9))),
            ),
            child: SafeArea(
              top: false,
              child: Container(
                height: 48,
                width: double.infinity,
                decoration: BoxDecoration(
                  color: const Color(0xFF1F6B4F).withOpacity(0.35),
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// 8. HANDICAP TRACKER SCREEN SKELETON
class HandicapTrackerSkeleton extends StatelessWidget {
  const HandicapTrackerSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5F1E6),
      body: SafeArea(
        child: Column(
          children: [
            // Sticky Header Bone
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
              decoration: const BoxDecoration(
                color: Colors.white,
                border: Border(bottom: BorderSide(color: Color(0xFFF1F5F9))),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: const [
                  SkeletonBone(
                    width: 40,
                    height: 40,
                    borderRadius: BorderRadius.all(Radius.circular(14)),
                  ),
                  SkeletonBone(width: 140, height: 18),
                  SkeletonBone(
                    width: 40,
                    height: 40,
                    borderRadius: BorderRadius.all(Radius.circular(14)),
                  ),
                ],
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                physics: const NeverScrollableScrollPhysics(),
                padding: const EdgeInsets.all(16),
                child: Column(
                  children: [
                    // Hero Card Bone
                    Container(
                      height: 184,
                      padding: const EdgeInsets.all(24),
                      decoration: BoxDecoration(
                        color: const Color(0xFF002B24),
                        borderRadius: BorderRadius.circular(28),
                      ),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: const [
                              SkeletonBone(
                                width: 90,
                                height: 22,
                                color: Color(0x3300C853),
                              ),
                              SkeletonBone(
                                width: 110,
                                height: 28,
                                borderRadius: BorderRadius.all(Radius.circular(20)),
                                color: Color(0x2600C853),
                              ),
                            ],
                          ),
                          const SkeletonBone(
                            width: 130,
                            height: 48,
                            color: Color(0x40FFFFFF),
                          ),
                          const SkeletonBone(
                            width: 210,
                            height: 12,
                            color: Color(0x26FFFFFF),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 20),
                    // 3 Stat Tiles Bones
                    Row(
                      children: List.generate(3, (i) {
                        return Expanded(
                          child: Padding(
                            padding: EdgeInsets.only(left: i == 0 ? 0 : 12),
                            child: Container(
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(color: const Color(0xFFE2E8F0)),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: const [
                                  SkeletonBone(width: 54, height: 10),
                                  SizedBox(height: 14),
                                  SkeletonBone(width: 44, height: 22),
                                  SizedBox(height: 8),
                                  SkeletonBone(width: 36, height: 10),
                                ],
                              ),
                            ),
                          ),
                        );
                      }),
                    ),
                    const SizedBox(height: 20),
                    // Index Trend Chart Bone
                    Container(
                      padding: const EdgeInsets.all(20),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: const Color(0xFFE2E8F0)),
                      ),
                      child: Column(
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: const [
                              SkeletonBone(width: 100, height: 18),
                              SkeletonBone(
                                width: 110,
                                height: 28,
                                borderRadius: BorderRadius.all(Radius.circular(12)),
                              ),
                            ],
                          ),
                          const SizedBox(height: 20),
                          const SkeletonBone(
                            width: double.infinity,
                            height: 120,
                            borderRadius: BorderRadius.all(Radius.circular(12)),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
