// Flutter source snippets shown in the simulator's code panel (extracted verbatim from page.tsx)
import type { ScreenId } from "./types";

export const DART_CODE_MAP: Record<
  ScreenId,
  { path: string; summary: string; snippet: string }
> = {
    "profile-hub": {
      path: "apps/web-admin/app/mobile-preview/_components/screens/ProfileHubScreen.tsx",
      summary:
        "Editorial Profile & Account Hub screen replacing the bottom-nav Menu tab, with Clubhouse identity card, Edit Profile, Home Golf Club selector, Playing Preferences, Notifications toggle, Privacy, Support & Legal, Delete Account, and Sign Out.",
      snippet: `// Single-Source Capacitor Mobile Screen: ProfileHubScreen.tsx
// Accessible from the 5th bottom navigation tab (Profile).`,
    },
    "saved-tournaments": {
      path: "apps/web-admin/app/mobile-preview/_components/screens/SavedTournamentsScreen.tsx",
      summary:
        "Dedicated Saved Tournaments screen showing PostgreSQL-persisted bookmarked events without All/Ongoing/Completed filter clutter.",
      snippet: `// Single-Source Capacitor Mobile Screen: SavedTournamentsScreen.tsx
// Accessible from Profile -> Social & Activity -> Saved Tournaments.`,
    },
    "player-profile": {
      path: "apps/web-admin/app/mobile-preview/_components/screens/PlayerProfileScreen.tsx",
      summary:
        "Editorial Player Profile screen with deep forest clubhouse hero card, Handicap Index, Overview (Playing Now banner, Current Form 5-bar chart, 2x2 stats, Course Records, About), expandable Rounds with 9-hole score chips, and 2-column Trophies grid.",
      snippet: `// Single-Source Capacitor Mobile Screen: PlayerProfileScreen.tsx
// Accessible from Home avatar, Menu -> My Competitor Profile, Chat header, and Tour Lobby.`,
    },
    splash: {
      path: "apps/mobile-app/lib/screens/splash_screen.dart",
      summary:
        "Official OpenclubOS brand splash screen featuring the emerald golf ball & tee squircle emblem over a luminous green gradient, centralized 2-second system load bar, Precision Management tagline, and active 3-dot loading sequence.",
      snippet: `// Dart & Flutter: splash_screen.dart (Brand Splash & Launch Screen)
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> {
  @override
  void initState() {
    super.initState();
    Future.delayed(const Duration(milliseconds: 2800), () {
      if (mounted) {
        Navigator.of(context).pushReplacementNamed('/landing');
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 124,
                      height: 124,
                      decoration: BoxDecoration(
                        color: const Color(0xFF009A60),
                        borderRadius: BorderRadius.circular(34),
                      ),
                      child: const Center(
                        child: Icon(Icons.golf_course_rounded, color: Colors.white, size: 54),
                      ),
                    ),
                    const SizedBox(height: 24),
                    Text('OPENCLUBOS', style: GoogleFonts.plusJakartaSans(fontSize: 28, fontWeight: FontWeight.w700)),
                    const SizedBox(height: 8),
                    Text('THE ULTIMATE GOLF ECOSYSTEM', style: GoogleFonts.plusJakartaSans(fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 2.2, color: Color(0xFF009A60))),
                    const SizedBox(height: 8),
                    Text('Precision management for the modern golfer and club.', textAlign: TextAlign.center),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}`,
    },
    landing: {
      path: "apps/mobile-app/lib/screens/landing_screen.dart",
      summary:
        "High-conversion mobile landing screen with 3-slide editorial carousel, smooth PageView slide transitions, centered OpenclubOS branding, italic emerald headlines, dynamic pill pagination indicators, and certified SOC2/GDPR badges.",
      snippet: `// Dart & Flutter: landing_screen.dart (Executive Onboarding UI)
class LandingScreen extends StatefulWidget {
  const LandingScreen({super.key});
  @override
  State<LandingScreen> createState() => _LandingScreenState();
}

class _LandingScreenState extends State<LandingScreen> {
  final PageController _pageController = PageController();
  int _currentPage = 0;

  final List<OnboardingSlideData> _slides = const [
    OnboardingSlideData(
      imagePath: 'assets/images/onboarding1.jpg',
      titlePrefix: 'The Modern Operating\\nSystem for ',
      titleHighlight: 'Golf\\nTournaments',
      subtitle:
          'Experience elite tournament management, real-time leaderboards, and automated peer-attested scoring.',
      buttonText: 'Continue',
      isLast: false,
    ),
    OnboardingSlideData(
      imagePath: 'assets/images/onboarding2.jpg',
      titlePrefix: 'Real-Time Leaderboards\\n& ',
      titleHighlight: 'Live Scoring',
      subtitle:
          'Follow the action as it happens. Every stroke, every hole, updated instantly across all devices.',
      buttonText: 'Continue',
      isLast: false,
    ),
    OnboardingSlideData(
      imagePath: 'assets/images/onboarding3.jpg',
      titlePrefix: 'Automated Bookings &\\n',
      titleHighlight: 'Practice Rounds',
      subtitle:
          'Secure your spot. Manage tee times, payments, and practice sessions with seamless automation.',
      buttonText: 'Get Started Free',
      isLast: true,
    ),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      body: Stack(
        children: [
          PageView.builder(
            controller: _pageController,
            onPageChanged: (idx) => setState(() => _currentPage = idx),
            itemCount: _slides.length,
            itemBuilder: (context, idx) => Image.asset(_slides[idx].imagePath, fit: BoxFit.cover),
          ),
          // Top Brand Pill & Bottom Rounded Action Sheet
        ],
      ),
    );
  }
}`,
    },
    scoring: {
      path: "apps/mobile-app/lib/features/scoring/presentation/screens/scoring_screen.dart",
      summary:
        "Full 18-hole scoring screen with stroke stepper, score-to-par badges, fairway tracking, putts & GIR metrics.",
      snippet: `// Dart & Flutter: scoring_screen.dart
class ScoringScreen extends ConsumerStatefulWidget {
  final String tournamentId;
  final String courseId;
  final String? groupId;
  ...
  @override
  Widget build(BuildContext context) {
    final currentHole = _mockHoles[_currentHoleIndex];
    final par = currentHole['par'] as int;
    final scoreDiff = _strokes - par;

    return Scaffold(
      backgroundColor: const Color(0xFF06090E),
      appBar: AppBar(
        title: Column(
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
              decoration: BoxDecoration(
                color: const Color(0xFFF59E0B).withOpacity(0.15),
                borderRadius: BorderRadius.circular(12),
              ),
              child: const Text('TOURNAMENT ROUND 1'),
            ),
            const Text('Championship Course'),
          ],
        ),
      ),
      body: Container(
        decoration: const BoxDecoration(
          gradient: RadialGradient(
            center: Alignment(0, -0.6),
            radius: 1.2,
            colors: [Color(0xFF0F221E), Color(0xFF06090E)],
          ),
        ),
        child: Column(
          children: [
            _buildHoleSelector(),
            _buildStrokesCounter(scoreDiff),
            _buildMetricPills(),
            _buildSaveScoreButton(),
          ],
        ),
      ),
    );
  }
}`,
    },
    attestation: {
      path: "apps/mobile-app/lib/features/scoring/presentation/screens/marker_confirmation_screen.dart",
      summary:
        "USGA Rule 3.3b attestation screen for official score certification by the player's marker.",
      snippet: `// Dart & Flutter: marker_confirmation_screen.dart
class MarkerConfirmationScreen extends ConsumerWidget {
  final String groupId;
  const MarkerConfirmationScreen({super.key, required this.groupId});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final scoresAsync = ref.watch(groupScoresProvider(groupId));
    return Scaffold(
      backgroundColor: const Color(0xFF06090E),
      appBar: AppBar(
        title: const Text('OFFICIAL ATTESTATION', style: TextStyle(letterSpacing: 1.2)),
      ),
      body: Container(
        decoration: const BoxDecoration(
          gradient: RadialGradient(
            center: Alignment(0, -0.6),
            radius: 1.1,
            colors: [Color(0xFF0D1D18), Color(0xFF06090E)],
          ),
        ),
        child: ListView.builder(
          itemCount: userScores.length,
          itemBuilder: (context, index) {
            return _buildPlayerCard(context, ref, userId, playerScores, allConfirmed);
          },
        ),
      ),
    );
  }
}`,
    },
    hub: {
      path: "apps/mobile-app/lib/screens/competitor_home_screen.dart",
      summary:
        "Competitor Profile & Daylight Tournament Hub landing screen with scenic sunset hero, white action bar, dual floating action cards ('Add friends' & '36.0 HCP'), and live tournament events.",
      snippet: `// Dart & Flutter: competitor_home_screen.dart
class CompetitorHomeScreen extends StatefulWidget {
  const CompetitorHomeScreen({super.key});

  @override
  State<CompetitorHomeScreen> createState() => _CompetitorHomeScreenState();
}

class _CompetitorHomeScreenState extends State<CompetitorHomeScreen> {
  final ApiClient _apiClient = ApiClient();
  Map<String, dynamic>? _user;
  List<dynamic> _tournaments = [];
  bool _isLoadingTournaments = true;

  @override
  void initState() {
    super.initState();
    _loadUserData();
    _fetchTournaments();
  }

  Future<void> _loadUserData() async {
    final box = await Hive.openBox('auth');
    final storedUser = box.get('user');
    if (storedUser != null) {
      setState(() => _user = Map<String, dynamic>.from(storedUser));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF4F6F3), // Match web dashboard background
      body: SingleChildScrollView(
        child: Column(
          children: [
            // 1. Scenic Sunset Golf Course Hero + 4 White Action Icons
            _buildScenicHeroHeader(),
            // 2. Dual Floating Action Cards ("Add friends" unbroken & "36.0 HCP")
            _buildFloatingCardsRow(),
            // 3. Daylight Tournament Hub live schedule
            _buildTournamentHubFeed(),
          ],
        ),
      ),
    );
  }
}`,
    },
    leaderboard: {
      path: "apps/mobile-app/lib/features/tournaments/screens/leaderboard_screen.dart",
      summary:
        "Real-time tournament leaderboard screen tracking gross scores and standings.",
      snippet: `// Dart & Flutter: leaderboard_screen.dart
class LeaderboardScreen extends StatelessWidget {
  final String? tournamentId;
  const LeaderboardScreen({super.key, this.tournamentId});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF06090E),
      appBar: AppBar(
        title: const Text('Leaderboard'),
      ),
      body: ...
    );
  }
}`,
    },
    login: {
      path: "apps/mobile-app/lib/screens/login_screen.dart",
      summary:
        "Pixel-perfect Flutter login screen following the executive reference design: centered green squircle badge with official lightbulb emblem, 'Welcome Back' header, Google OAuth action, soft-mint input fields (#f5faf6), inline FORGOT? link, 30-day persistence checkbox, and primary 'Sign In to Portal' action.",
      snippet: `// Dart & Flutter: login_screen.dart (Exact Reference UI)
class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});
  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _emailController = TextEditingController(text: '');
  final _passwordController = TextEditingController(text: '••••••••');
  bool _obscurePassword = true;
  bool _rememberMe = false;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 24.0, vertical: 16.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              // 1. Centered Green Squircle Brand Badge with Lightbulb Symbol
              _buildBrandSquircleBadge(),
              const SizedBox(height: 16),

              // Title & Subtitle
              const Text('Welcome Back', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w900, color: Color(0xFF0F172A))),
              const SizedBox(height: 4),
              const Text('Continue with email', style: TextStyle(fontSize: 13.5, color: Color(0xFF64748B))),
              const SizedBox(height: 20),
              
              // 2. Google OAuth Button
              OutlinedButton(
                onPressed: () {},
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(double.infinity, 48),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                  side: const BorderSide(color: Color(0xFFE2E8F0)),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [_buildGoogleIcon(), const SizedBox(width: 10), const Text('Continue with Google', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500, color: Color(0xFF374151)))],
                ),
              ),
              const SizedBox(height: 16),
              
              // 3. Divider: OR EMAIL LOGIN
              Row(children: [const Expanded(child: Divider()), const Padding(padding: EdgeInsets.symmetric(horizontal: 12), child: Text('OR EMAIL LOGIN', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.bold, letterSpacing: 1.4, color: Color(0xFF8CA0BA)))), const Expanded(child: Divider())]),
              const SizedBox(height: 16),
              
              // 4. Email Address Input (soft-mint container #f5faf6)
              _buildFieldLabel('EMAIL ADDRESS'),
              _buildTextInput(controller: _emailController, icon: Icons.mail_outline, hint: 'player@golfclub.com'),
              const SizedBox(height: 16),
              
              // 5. Password Input with FORGOT? Link
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  _buildFieldLabel('PASSWORD'),
                  GestureDetector(
                    onTap: () => Navigator.of(context).pushNamed('/reset-password'),
                    child: const Text('FORGOT?', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, letterSpacing: 0.8, color: Color(0xFF009A60))),
                  ),
                ],
              ),
              _buildPasswordInput(controller: _passwordController, obscure: _obscurePassword),
              const SizedBox(height: 14),

              // 6. 30-Day Persistence Checkbox
              Row(
                children: [
                  _buildCheckbox(_rememberMe, (v) => setState(() => _rememberMe = v)),
                  const SizedBox(width: 10),
                  const Text('Stay signed in for 30 days', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w500, color: Color(0xFF64748B))),
                ],
              ),
              const SizedBox(height: 20),
              
              // 7. Primary Sign In to Portal Button
              SizedBox(
                width: double.infinity,
                height: 48,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF009A60),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  onPressed: _handleLogin,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Text('Sign In to Portal', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500, color: Colors.white)),
                      const SizedBox(width: 8),
                      Container(padding: const EdgeInsets.all(4), decoration: const BoxDecoration(color: Colors.white24, shape: BoxShape.circle), child: const Icon(Icons.arrow_forward, size: 12, color: Colors.white)),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 28),
              
              // 8. Footer: New to OpenclubOS? Create Player Account
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Text('New to OpenclubOS? ', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                  GestureDetector(
                    onTap: () => Navigator.of(context).pushNamed('/register'),
                    child: const Text('Create Player Account', style: TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: Color(0xFF009A60), decoration: TextDecoration.underline)),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}`,
    },
    verify: {
      path: "apps/mobile-app/lib/screens/verify_email_screen.dart",
      summary:
        "Official 6-digit OTP verification screen with individual baby-blue inputs (#EDF4FE), emerald active focus ring (#009A60), countdown resend timer, and Mailpit email dispatch synchronization.",
      snippet: `// lib/screens/verify_email_screen.dart
import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

class VerifyEmailScreen extends ConsumerStatefulWidget {
  final String email;
  const VerifyEmailScreen({super.key, this.email = ''});
  @override
  ConsumerState<VerifyEmailScreen> createState() => _VerifyEmailScreenState();
}

class _VerifyEmailScreenState extends ConsumerState<VerifyEmailScreen> {
  final List<TextEditingController> _controllers = List.generate(6, (_) => TextEditingController());
  int _resendSeconds = 59;

  @override
  Widget build(BuildContext context) {
    final isCodeComplete = _controllers.every((c) => c.text.isNotEmpty);

    return Scaffold(
      backgroundColor: Colors.white,
      body: Column(
        children: [
          // 1. Icon Badge
          Container(child: Icon(Icons.mark_email_read_outlined, color: Color(0xFF009A60))),
          
          // 2. Title & Description
          Text('Verify Your Email', style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800)),
          Text('We sent a 6-digit security code to \${widget.email}. Enter it below to activate your competitor profile.'),
          
          // 3. 6-Digit PIN Boxes (#EDF4FE fill, #009A60 focus ring)
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: List.generate(6, (index) => _buildOtpBox(index)),
          ),
          
          // 4. Resend Timer Row (Bold countdown & 44px thumb-pressable Resend Code button)
          if (_resendSeconds > 0)
            Text("0:$_resendSeconds", style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold))
          else
            TextButton(onPressed: _handleResend, child: Text("Resend Code", style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold))),
          
          // 5. Action Button (48px, font-medium, disabled until all 6 digits entered)
          SizedBox(
            width: double.infinity,
            height: 48,
            child: ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: Color(0xFF009A60),
                disabledBackgroundColor: Color(0xFF009A60).withOpacity(0.35),
              ),
              onPressed: isCodeComplete ? _handleVerify : null,
              child: Text('Verify & Activate Account', style: TextStyle(fontWeight: FontWeight.w500)),
            ),
          ),
        ],
      ),
    );
  }
}`,
    },
    register: {
      path: "apps/mobile-app/lib/screens/registration_screen.dart",
      summary:
        "Full 4-Step Player Registration Wizard with Unified Soft-Mint form styling (#f5faf6 / #e1efe5), GHIN handicapping & rules attestation.",
      snippet: `// Dart & Flutter: registration_screen.dart
class RegistrationScreen extends ConsumerStatefulWidget {
  const RegistrationScreen({super.key});

  @override
  ConsumerState<RegistrationScreen> createState() => _RegistrationScreenState();
}

class _RegistrationScreenState extends ConsumerState<RegistrationScreen> {
  int _currentStep = 1; // Step 1 to 4

  // Brand Soft-Mint Input Styling Tokens (#f5faf6 / #e1efe5)
  static const Color kInputBg = Color(0xFFF5FAF6);
  static const Color kInputBorder = Color(0xFFE1EFE5);
  static const Color kTournamentEmerald = Color(0xFF009A60);

  // Controllers
  final _firstNameController = TextEditingController(text: '');
  final _lastNameController = TextEditingController(text: '');
  final _emailController = TextEditingController(text: '');
  final _passwordController = TextEditingController(text: '');
  final _confirmPasswordController = TextEditingController(text: '');
  final _handicapController = TextEditingController(text: '');
  final _homeClubController = TextEditingController(text: '');
  final _dobController = TextEditingController(text: '');
  final _phoneController = TextEditingController(text: '');
  final _cityController = TextEditingController(text: '');
  final _stateController = TextEditingController(text: '');

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        child: Column(
          children: [
            // Top Nav & 4-Segment Progress Bar
            _buildHeader(),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
                child: Column(
                  children: [
                    if (_currentStep == 1) _buildStep1Account(),
                    if (_currentStep == 2) _buildStep2GolfProfile(),
                    if (_currentStep == 3) _buildStep3ContactAndAvatar(),
                    if (_currentStep == 4) _buildStep4ReviewAndPledge(),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}`,
    },
    "forgot-password": {
      path: "apps/mobile-app/lib/screens/forgot_password_screen.dart",
      summary:
        "Tournament player forgot password recovery screen matching the brand design with email validation and navigation to check inbox screen.",
      snippet: `// Dart & Flutter: forgot_password_screen.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/auth_service.dart';
import 'check_inbox_screen.dart';

class ForgotPasswordScreen extends ConsumerStatefulWidget {
  final String? initialEmail;
  const ForgotPasswordScreen({super.key, this.initialEmail});

  @override
  ConsumerState<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  final _emailController = TextEditingController(text: '');
  bool _isLoading = false;

  static const Color kGreenInputBg = Color(0xFFF5FAF6);
  static const Color kGreenInputBorder = Color(0xFFE1EFE5);
  static const Color kTournamentEmerald = Color(0xFF009A60);

  Future<void> _handleSendResetLink() async {
    final email = _emailController.text.trim();
    if (email.isEmpty || !email.contains('@')) return;

    setState(() => _isLoading = true);
    try {
      final authService = ref.read(authServiceProvider);
      await authService.forgotPassword(email);
      if (mounted) {
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(builder: (context) => CheckInboxScreen(email: email)),
        );
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        child: Column(
          children: [
            // Unified Top Navigation Bar (Consistent 16dp top & 24dp horizontal gutter)
            Container(
              padding: const EdgeInsets.fromLTRB(24, 16, 24, 12),
              color: Colors.white,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  GestureDetector(
                    onTap: () => Navigator.of(context).pop(),
                    child: Container(
                      width: 36,
                      height: 36,
                      decoration: BoxDecoration(
                        color: Colors.white,
                        shape: BoxShape.circle,
                        border: Border.all(color: const Color(0xFFE5E7EB), width: 1.2),
                      ),
                      child: const Icon(Icons.arrow_back_rounded, size: 18, color: Color(0xFF374151)),
                    ),
                  ),
                  const SizedBox(width: 36),
                ],
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 8),
                child: Column(
                  children: [
              Container(
                width: 76,
                height: 76,
                decoration: BoxDecoration(
                  color: const Color(0xFFEAF7EE),
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: const Color(0xFFC6F0DB)),
                ),
                child: const Icon(Icons.lock_rounded, size: 36, color: kTournamentEmerald),
              ),
              const SizedBox(height: 24),
              const Text('Forgot Password?', style: TextStyle(fontSize: 26, fontWeight: FontWeight.bold)),
              const SizedBox(height: 20),
              TextField(controller: _emailController),
              ElevatedButton(onPressed: _handleSendResetLink, child: const Text('Send Reset Link')),
            ],
          ),
        ),
      ),
    );
  }
}`,
    },
    "check-inbox": {
      path: "apps/mobile-app/lib/screens/check_inbox_screen.dart",
      summary:
        "Check Your Inbox confirmation screen with centered green mail badge, dynamic recipient email, open email app action, and resend countdown timer.",
      snippet: `// Dart & Flutter: check_inbox_screen.dart
import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/auth_service.dart';

class CheckInboxScreen extends ConsumerStatefulWidget {
  final String email;
  const CheckInboxScreen({super.key, required this.email});

  @override
  ConsumerState<CheckInboxScreen> createState() => _CheckInboxScreenState();
}

class _CheckInboxScreenState extends ConsumerState<CheckInboxScreen> {
  int _countdown = 48;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (_countdown > 0) {
        setState(() => _countdown--);
      } else {
        timer.cancel();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        child: Column(
          children: [
            // Unified Top Navigation Bar (Consistent 16dp top & 24dp horizontal gutter)
            Container(
              padding: const EdgeInsets.fromLTRB(24, 16, 24, 12),
              color: Colors.white,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  GestureDetector(
                    onTap: () => Navigator.of(context).pop(),
                    child: Container(
                      width: 36,
                      height: 36,
                      decoration: BoxDecoration(
                        color: Colors.white,
                        shape: BoxShape.circle,
                        border: Border.all(color: const Color(0xFFE5E7EB), width: 1.2),
                      ),
                      child: const Icon(Icons.arrow_back_rounded, size: 18, color: Color(0xFF374151)),
                    ),
                  ),
                  const SizedBox(width: 36),
                ],
              ),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 8),
                child: Column(
                  children: [
              const SizedBox(height: 12),
              // Centered Mint Squircle + Checkmark Badge (Standardized 76x76)
              Center(
                child: SizedBox(
                  width: 76,
                  height: 76,
                  child: Stack(
                    clipBehavior: Clip.none,
                    children: [
                      Container(
                        width: 76,
                        height: 76,
                        decoration: BoxDecoration(
                          color: const Color(0xFFEAF5EE),
                          borderRadius: BorderRadius.circular(24),
                          border: Border.all(color: const Color(0xFFC6F0DB)),
                        ),
                        child: const Icon(Icons.mark_email_read_rounded, size: 36, color: Color(0xFF009A60)),
                      ),
                      Positioned(
                        top: -4,
                        right: -4,
                        child: Container(
                          width: 24,
                          height: 24,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: const Color(0xFF009A60),
                            border: Border.all(color: Colors.white, width: 2),
                          ),
                          child: const Icon(Icons.check_rounded, size: 14, color: Colors.white),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 24),
              const Text(
                'Check Your Inbox',
                style: TextStyle(fontSize: 26, fontWeight: FontWeight.w900, color: Color(0xFF0F172A)),
              ),
              const SizedBox(height: 10),
              Text(
                "We've sent password reset instructions to\\n\${widget.email}.",
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 14, color: Color(0xFF64748B)),
              ),
              const SizedBox(height: 28),
              ElevatedButton(
                onPressed: () {},
                style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF009A60)),
                child: const Text('Open Email App'),
              ),
              const Spacer(),
            ],
          ),
        ),
      ),
    );
  }
}`,
    },
    "reset-password": {
      path: "apps/mobile-app/lib/screens/set_new_password_screen.dart",
      summary:
        "Tournament player password reset screen matching the brand design with 4-segment strength meter, amber warning card, confirmation matching, and password update.",
      snippet: `// Dart & Flutter: set_new_password_screen.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/auth_service.dart';

class SetNewPasswordScreen extends ConsumerStatefulWidget {
  final String? resetToken;
  const SetNewPasswordScreen({super.key, this.resetToken});

  @override
  ConsumerState<SetNewPasswordScreen> createState() => _SetNewPasswordScreenState();
}

class _SetNewPasswordScreenState extends ConsumerState<SetNewPasswordScreen> {
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();
  bool _obscurePassword = true;
  bool _obscureConfirm = true;
  bool _isLoading = false;

  int _calcStrength(String pass) {
    if (pass.isEmpty) return 0;
    int s = 0;
    if (pass.length >= 8) s++;
    if (RegExp(r'[A-Z]').hasMatch(pass) && RegExp(r'[a-z]').hasMatch(pass)) s++;
    if (RegExp(r'[0-9]').hasMatch(pass)) s++;
    if (RegExp(r'[^A-Za-z0-9]').hasMatch(pass)) s++;
    return s;
  }

  @override
  Widget build(BuildContext context) {
    final password = _passwordController.text;
    final confirm = _confirmPasswordController.text;
    final strength = _calcStrength(password);
    final isValid = password.length >= 8 && strength == 4 && password == confirm;

    return Scaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        child: Column(
          children: [
            // Unified Top Navigation Bar (Consistent 16dp top & 24dp horizontal gutter)
            Container(
              padding: const EdgeInsets.fromLTRB(24, 16, 24, 12),
              color: Colors.white,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  GestureDetector(
                    onTap: () => Navigator.of(context).pop(),
                    child: Container(
                      width: 36,
                      height: 36,
                      decoration: BoxDecoration(
                        color: Colors.white,
                        shape: BoxShape.circle,
                        border: Border.all(color: const Color(0xFFE5E7EB), width: 1.2),
                      ),
                      child: const Icon(Icons.arrow_back_rounded, size: 18, color: Color(0xFF374151)),
                    ),
                  ),
                  const SizedBox(width: 36),
                ],
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 8),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
              Center(
                child: Column(
                  children: const [
                    Text('Set New Password', textAlign: TextAlign.center, style: TextStyle(fontSize: 26, fontWeight: FontWeight.w900)),
                    SizedBox(height: 8),
                    Text('Create a strong password to secure your tournament player account. Your new password must be different from previous ones.', textAlign: TextAlign.center, style: TextStyle(fontSize: 13.5, color: Color(0xFF64748B))),
                  ],
                ),
              ),
              const SizedBox(height: 24),
              const Text('Password', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
              TextField(controller: _passwordController, obscureText: _obscurePassword),
              // 4-Segment Strength Indicator
              Row(
                children: List.generate(4, (i) => Expanded(
                  child: Container(
                    height: 3.5,
                    color: i < strength ? const Color(0xFF009A60) : const Color(0xFFE2E8F0),
                  ),
                )),
              ),
              if (password.isNotEmpty && strength < 4)
                Container(
                  color: const Color(0xFFFFFBEB),
                  child: const Text('Password meter is not full.\\nAdd uppercase, number & symbol to proceed.'),
                ),
              const SizedBox(height: 18),
              const Text('Confirm Password', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600)),
              TextField(controller: _confirmPasswordController, obscureText: _obscureConfirm),
              const SizedBox(height: 28),
              ElevatedButton(
                onPressed: isValid ? () {} : null,
                child: const Text('Update Password & Login'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}`,
    },
    "player-scorecard": {
      path: "apps/mobile-app/lib/screens/player_scorecard_screen.dart",
      summary:
        "Official 18-hole player scorecard screen featuring live on-course telemetry, Hole/Par/Yards/Strokes/Diff tabular grid, Front 9 / Back 9 breakdowns, score-to-par formatting (birdies/pars/bogeys), and marker attestation status.",
      snippet: `// Dart & Flutter: player_scorecard_screen.dart (Official Attested Scorecard)
import 'package:flutter/material.dart';

class PlayerScorecardScreen extends StatefulWidget {
  final Map<String, dynamic> competitor;
  const PlayerScorecardScreen({super.key, required this.competitor});

  @override
  State<PlayerScorecardScreen> createState() => _PlayerScorecardScreenState();
}

class _PlayerScorecardScreenState extends State<PlayerScorecardScreen> {
  String _selectedSection = 'all'; // 'all', 'out', 'in'

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF4F6F3),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded, color: Color(0xFF0F172A)),
          onPressed: () => Navigator.of(context).pop(),
        ),
        title: Text(
          widget.competitor['name'] ?? 'Scorecard',
          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: Color(0xFF0F172A)),
        ),
      ),
      body: SingleChildScrollView(
        child: Column(
          children: [
            // 1. On-Course Telemetry Card (Current Hole, Thru, Score, Gross, Flight)
            _buildTelemetryHeroCard(),
            // 2. 18-Hole Official Scorecard Table (Hole, Par, Yards, Strokes, Diff)
            _buildScorecardTable(),
          ],
        ),
      ),
    );
  }
}`,
    },
    "add-friends": {
      path: "apps/mobile-app/lib/screens/add_friends_screen.dart",
      summary:
        "Dedicated player search screen with unified navigation header, soft-mint input bar, and golfer cards with green initial badges and Sent confirmation chips.",
      snippet: `// Dart & Flutter: add_friends_screen.dart
class AddFriendsScreen extends StatelessWidget {
  const AddFriendsScreen({super.key});
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Add Golf Friends')),
      body: const Center(child: Text('Search and connect with players')),
    );
  }
}`,
    },
    "my-friends": {
      path: "apps/mobile-app/lib/screens/my_friends_screen.dart",
      summary:
        "Dedicated golfer network screen displaying connected friends with total count in title, real-time search, sorting controls, and direct messaging actions.",
      snippet: `// Dart & Flutter: my_friends_screen.dart
class MyFriendsScreen extends StatelessWidget {
  final int totalFriends;
  const MyFriendsScreen({super.key, this.totalFriends = 0});
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text('Friends ($totalFriends)')),
      body: const Center(child: Text('Your Connected Golfers')),
    );
  }
}`,
    },
    "sync-contacts": {
      path: "apps/mobile-app/lib/screens/sync_contacts_screen.dart",
      summary:
        "Dedicated contacts onboarding screen matching the brand system with hero soft-mint address book badge, shield status indicator, auto-connect and private sync benefit cards, and interactive permission flow.",
      snippet: `// Dart & Flutter: sync_contacts_screen.dart
class SyncContactsScreen extends StatefulWidget {
  final VoidCallback? onContactsAllowed;
  const SyncContactsScreen({super.key, this.onContactsAllowed});

  @override
  State<SyncContactsScreen> createState() => _SyncContactsScreenState();
}

class _SyncContactsScreenState extends State<SyncContactsScreen> {
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        child: Column(
          children: [
            // Standard Pinned Navigation Bar with 36x36 back pill
            // Hero Contact Badge with Emerald Address Book Icon
            // Title & Subtitle: Sync Your Contacts
            // Benefit Cards: AUTO-CONNECT WITH FRIENDS, SECURE & PRIVATE SYNC
            // Action Buttons: ALLOW ACCESS, MAYBE LATER
          ],
        ),
      ),
    );
  }
}`,
    },
    notifications: {
      path: "apps/mobile-app/lib/screens/notifications_screen.dart",
      summary:
        "Dedicated notifications screen displaying official tournament broadcasts, tee time updates, and verified friend acceptance alerts.",
      snippet: `// Dart & Flutter: notifications_screen.dart
class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({super.key});
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Notifications & Alerts')),
      body: const Center(child: Text('Official tournament communications')),
    );
  }
}`,
    },
    tournaments: {
      path: "apps/mobile-app/lib/screens/competitor_home_screen.dart",
      summary:
        "Tournaments schedule and entries screen featuring category filter pills, featured Ikoyi Open championship hero, available entries listing with fees, and persistent bottom navigation.",
      snippet: `// Dart & Flutter: Tournaments Screen View
class TournamentsView extends StatelessWidget {
  const TournamentsView({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF4F6F3),
      body: CustomScrollView(
        slivers: [
          // Filter Pills: All, Ongoing, Major, Invitational
          // Featured Event Hero Card: Ikoyi Open Championship 2024
          // Available Entries Section Header (34 Found)
          // Tournament Entry Cards: Lagos Amateur Open, IBB Invitational, Corporate Golf Challenge
        ],
      ),
    );
  }
}`,
    },
    "tournament-filter": {
      path: "apps/mobile-app/lib/screens/tournament_filter_screen.dart",
      summary:
        "Dedicated executive tournament filter screen featuring location proximity range slider, searchable host golf club selector with comprehensive club directory, event timeframes, format selection, dual entry fee slider, and handicap range tabs.",
      snippet: `// Dart & Flutter: Tournament Filter Screen
class TournamentFilterScreen extends StatefulWidget {
  const TournamentFilterScreen({super.key});

  @override
  State<TournamentFilterScreen> createState() => _TournamentFilterScreenState();
}

class _TournamentFilterScreenState extends State<TournamentFilterScreen> {
  double _proximityKm = 25;
  String _selectedClub = "All";
  String _selectedWhen = "Anytime";
  String _selectedFormat = "Stroke Play";
  double _maxFee = 250000;
  String _handicapRange = "10 – 18";

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF4F6F3),
      appBar: AppBar(
        title: const Text('Tournament Filter', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
        leading: const CircularBackButton(),
        actions: [
          TextButton(
            onPressed: () {},
            child: const Text('Reset', style: TextStyle(color: Color(0xFF009A60), fontWeight: FontWeight.bold)),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 20),
        children: [
          // Location & Proximity Slider
          // Host Golf Club Searchable Dropdown
          // When Timeline Horizontal Pills
          // Game Format Pills (Stroke Play, Stableford, Match Play, Scramble, Four-Ball)
          // Entry Fee Range (MIN N0, MAX N250,000+)
          // Handicap Range Segmented Pills (0-9, 10-18, 19-28+)
        ],
      ),
      bottomNavigationBar: Container(
        padding: const EdgeInsets.all(16),
        child: ElevatedButton(
          onPressed: () => Navigator.pop(context),
          style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF009A60)),
          child: const Text('Apply Filters'),
        ),
      ),
    );
  }
}`,
    },
    "tournament-details": {
      path: "apps/mobile-app/lib/screens/tournament_details_screen.dart",
      summary:
        "Dedicated executive tournament details screen with full-bleed hero banner, frosted navigation pills, registration status badge, entry fee & format metrics, specs tabs (Overview, Rules, Players, Prizes), schedule cards, and pinned calendar sync & join bar.",
      snippet: `// Dart & Flutter: Tournament Details Screen
class TournamentDetailsScreen extends StatefulWidget {
  final Tournament tournament;
  const TournamentDetailsScreen({super.key, required this.tournament});

  @override
  State<TournamentDetailsScreen> createState() => _TournamentDetailsScreenState();
}

class _TournamentDetailsScreenState extends State<TournamentDetailsScreen> with SingleTickerProviderStateMixin {
  late TabController _tabController;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 4, vsync: this);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: CustomScrollView(
        slivers: [
          // Hero Cover Banner with frosted back, share, bookmark buttons
          // Status Pill: REGISTRATION OPEN
          // Title & Host Club Location
          // Metric Cards: Entry Fee & Playing Format
          // Tab Navigation: OVERVIEW, RULES, PLAYERS, PRIZES
          // Tab Content: Course Specs, Schedule, Organizer
        ],
      ),
      bottomNavigationBar: PinnedJoinActionBar(
        onCalendarTap: () {},
        onJoinTap: () {},
      ),
    );
  }
}`,
    },
    "checkout-summary": {
      path: "apps/mobile-app/lib/features/tournaments/screens/checkout_summary_screen.dart",
      summary:
        "Step 1 of 4 tournament checkout summary screen ('Review your entry') featuring 4-step progress indicator, dark forest tournament hero card, editable player details & division card, fee breakdown with promo code support, rules/refund agreement checkbox, and sticky Proceed to payment CTA.",
      snippet: `// Dart & Flutter: Checkout Summary Screen (Step 1 of 4)
class CheckoutSummaryScreen extends StatefulWidget {
  final Tournament tournament;
  const CheckoutSummaryScreen({super.key, required this.tournament});

  @override
  State<CheckoutSummaryScreen> createState() => _CheckoutSummaryScreenState();
}

class _CheckoutSummaryScreenState extends State<CheckoutSummaryScreen> {
  bool _agreed = false;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5F1E6),
      body: SafeArea(
        child: Column(
          children: [
            // Header: Back button + CHECKOUT eyebrow + 4-step progress bar
            // Dark forest tournament summary card + Player details + Fee breakdown
            // Agreement checkbox + Sticky Proceed to payment button
          ],
        ),
      ),
    );
  }
}`,
    },
    chat: {
      path: "apps/mobile-app/lib/screens/chat_screen.dart",
      summary:
        "Direct Message / Chat screen featuring fixed top header with circular back button, friend avatar with online green indicator dot, message thread with Today date pill and pin placement attachment, and bottom composer input with attachment, send, and voice memo triggers.",
      snippet: `// Dart & Flutter: chat_screen.dart (Direct Messaging Screen)
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class ChatScreen extends StatelessWidget {
  final String friendName;
  final bool isOnline;
  const ChatScreen({super.key, this.friendName = 'Victoria Chen', this.isOnline = false});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF4F6F3),
      appBar: AppBar(
        title: Text(friendName, style: GoogleFonts.plusJakartaSans(fontWeight: FontWeight.w700)),
        backgroundColor: Colors.white,
      ),
      body: Center(child: Text('Chat with \$friendName')),
    );
  }
}`,
    },
    "handicap-tracker": {
      path: "apps/mobile-app/lib/screens/handicap_tracker_screen.dart",
      summary:
        "Official WHS Handicap Tracker screen featuring sticky top header with back and info actions, deep forest green Current HCP Index hero card with Trending Down badge, 3-column stat tiles (Best Round, Average, Counted), interactive Index Trend line chart (3M/6M/1Y), Recent Rounds list with Counted/Excluded pills, and Official Index WHS notice card.",
      snippet: `// Dart & Flutter: handicap_tracker_screen.dart (WHS Handicap Tracker Screen)
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class HandicapTrackerScreen extends StatefulWidget {
  final String handicapIndex;
  const HandicapTrackerScreen({super.key, this.handicapIndex = '12.1'});

  @override
  State<HandicapTrackerScreen> createState() => _HandicapTrackerScreenState();
}

class _HandicapTrackerScreenState extends State<HandicapTrackerScreen> {
  String _selectedPeriod = '3M';

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF4F6F3),
      body: SafeArea(
        child: Column(
          children: [
            // Sticky Header, Hero Card, 3 Stat Tiles, Index Trend Chart, Recent Rounds, WHS Notice
          ],
        ),
      ),
    );
  }
}`,
    },
    offline: {
      path: "apps/mobile-app/lib/screens/system_state_screen.dart",
      summary: "Offline / No Network recovery screen with automatic local score persistence reassurance and Retry Connection CTA.",
      snippet: `// SystemStateScreen(variant: SystemStateVariant.offline)`,
    },
    "not-found": {
      path: "apps/mobile-app/lib/screens/system_state_screen.dart",
      summary: "404 Not Found editorial screen for missing tournament or invite links.",
      snippet: `// SystemStateScreen(variant: SystemStateVariant.notFound)`,
    },
    "error-state": {
      path: "apps/mobile-app/lib/screens/system_state_screen.dart",
      summary: "Unexpected Error recovery screen with Try Again and Back to Home actions.",
      snippet: `// SystemStateScreen(variant: SystemStateVariant.error)`,
    },
    "session-expired": {
      path: "apps/mobile-app/lib/screens/system_state_screen.dart",
      summary: "Session Expired prompt directing the golfer cleanly back to Sign In.",
      snippet: `// SystemStateScreen(variant: SystemStateVariant.sessionExpired)`,
    },
    maintenance: {
      path: "apps/mobile-app/lib/screens/system_state_screen.dart",
      summary: "Scheduled Clubhouse Maintenance (503) screen with status check CTA.",
      snippet: `// SystemStateScreen(variant: SystemStateVariant.maintenance)`,
    },
    "update-required": {
      path: "apps/mobile-app/lib/screens/system_state_screen.dart",
      summary: "Force Update / App Version Outdated screen prompting App Store / Play Store update.",
      snippet: `// SystemStateScreen(variant: SystemStateVariant.updateRequired)`,
    },
    "my-rounds": {
      path: "apps/mobile-app/lib/screens/my_rounds_screen.dart",
      summary: "Editorial My Rounds schedule screen with Upcoming & Completed tabs, featured Next Up hero card (tee time, starting hole, division, Live Scoring / Tee Sheet CTA), remaining scheduled rounds, and completed scorecard history.",
      snippet: `// MyRoundsScreen — Upcoming & Completed tournament rounds`,
    },
    "pro-coaching": {
      path: "apps/mobile-app/lib/screens/pro_coaching_screen.dart",
      summary: "Editorial Pro Coaching & Booking flow: Select Golf Club, Club Professionals directory, Pro Profile & Services Offered, Live Slot Picker, Confirm & Pay via Paystack, Lesson Confirmed receipt, My Lessons, and Verified Pro Coaching Studio.",
      snippet: `// ProCoachingScreen — Book verified club golf professionals`,
    },
    "play-golf": {
      path: "apps/mobile-app/lib/screens/play_golf_screen.dart",
      summary: "Swipeable Play Golf mode picker (Normal Game & Mini Tournament up to 10 players with shareable join code), Course Selection with Golf Club logos, Full 18 / Front 9 / Back 9 Round Setup, Live Lobby, Hole-by-Hole Scorecard, and Mini Leaderboard.",
      snippet: `// PlayGolfScreen — Normal Game & Mini Tournament (Max 10 Players)`,
    },
};
