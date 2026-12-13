import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:google_fonts/google_fonts.dart';
import 'screens/splash_screen.dart';
import 'screens/login_screen.dart';
import 'screens/landing_screen.dart';
import 'screens/registration_screen.dart';
import 'screens/verify_email_screen.dart';
import 'screens/competitor_home_screen.dart';
import 'features/tournaments/screens/tournament_list_screen.dart';
import 'features/tournaments/screens/leaderboard_screen.dart';
import 'features/tournaments/screens/tournament_details_screen.dart';
import 'screens/set_new_password_screen.dart';
import 'screens/play_golf_screen.dart';
import 'screens/my_rounds_screen.dart';
import 'screens/pro_coaching_screen.dart';
import 'screens/tournament_filter_screen.dart';
import 'screens/system_state_screen.dart';
import 'core/api/api_client.dart';
import 'core/storage/secure_token_storage.dart';
import 'services/notification_service.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // 100% self-hosted bundled Fraunces & Inter fonts (zero external Google Fonts API calls)
  GoogleFonts.config.allowRuntimeFetching = false;
  
  // Initialize Hive
  await Hive.initFlutter();
  await Hive.openBox('auth');

  // Initialize Firebase & Push Notification Service
  try {
    await Firebase.initializeApp();
    final notificationService = NotificationService();
    await notificationService.initialize();
  } catch (e) {
    debugPrint('Firebase/Notification init note: $e');
  }
  
  runApp(
    const ProviderScope(
      child: OpenclubApp(),
    ),
  );
}

class OpenclubApp extends StatelessWidget {
  const OpenclubApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      navigatorKey: appNavigatorKey,
      title: 'OpenclubOS',
      debugShowCheckedModeBanner: false,
      scrollBehavior: const MaterialScrollBehavior().copyWith(
        scrollbars: false,
      ),
      theme: ThemeData(
        brightness: Brightness.light,
        fontFamily: 'Inter',
        scaffoldBackgroundColor: const Color(0xFFF5F1E6),
        textTheme: ThemeData.light().textTheme.apply(
              fontFamily: 'Inter',
              bodyColor: const Color(0xFF0F3D2E),
              displayColor: const Color(0xFF0F3D2E),
            ).copyWith(
              displayLarge: const TextStyle(fontFamily: 'Fraunces', fontWeight: FontWeight.w700, color: Color(0xFF0F3D2E)),
              displayMedium: const TextStyle(fontFamily: 'Fraunces', fontWeight: FontWeight.w700, color: Color(0xFF0F3D2E)),
              headlineLarge: const TextStyle(fontFamily: 'Fraunces', fontWeight: FontWeight.w700, color: Color(0xFF0F3D2E)),
              headlineMedium: const TextStyle(fontFamily: 'Fraunces', fontWeight: FontWeight.w700, color: Color(0xFF0F3D2E)),
              titleLarge: const TextStyle(fontFamily: 'Fraunces', fontWeight: FontWeight.w700, color: Color(0xFF0F3D2E)),
            ),
        colorScheme: const ColorScheme.light(
          primary: Color(0xFF0F3D2E),
          secondary: Color(0xFF1F6B4F),
          tertiary: Color(0xFFC9F26B),
          surface: Color(0xFFFFFDF7),
          onPrimary: Colors.white,
          onSurface: Color(0xFF0F3D2E),
        ),
        useMaterial3: true,
        appBarTheme: const AppBarTheme(
          backgroundColor: Color(0xFFF5F1E6),
          foregroundColor: Color(0xFF0F3D2E),
          elevation: 0,
          centerTitle: true,
          titleTextStyle: TextStyle(
            fontFamily: 'Fraunces',
            fontSize: 20,
            fontWeight: FontWeight.w700,
            letterSpacing: -0.2,
            color: Color(0xFF0F3D2E),
          ),
        ),
        snackBarTheme: SnackBarThemeData(
          behavior: SnackBarBehavior.floating,
          backgroundColor: const Color(0xFF0F3D2E),
          contentTextStyle: const TextStyle(
            fontFamily: 'Inter',
            fontSize: 13.5,
            fontWeight: FontWeight.w600,
            color: Colors.white,
          ),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(18),
          ),
          insetPadding: const EdgeInsets.fromLTRB(16, 0, 16, 18),
          elevation: 8,
        ),
        dialogTheme: DialogThemeData(
          backgroundColor: const Color(0xFFFFFDF7),
          surfaceTintColor: Colors.transparent,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(28),
          ),
          titleTextStyle: const TextStyle(
            fontFamily: 'Fraunces',
            fontSize: 20,
            fontWeight: FontWeight.w700,
            color: Color(0xFF0F3D2E),
          ),
          contentTextStyle: const TextStyle(
            fontFamily: 'Inter',
            fontSize: 14,
            color: Color(0xFF5C6B63),
            height: 1.5,
          ),
        ),
        bottomSheetTheme: const BottomSheetThemeData(
          backgroundColor: Color(0xFFFFFDF7),
          surfaceTintColor: Colors.transparent,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
          ),
        ),
      ),
      initialRoute: '/splash',
      onGenerateRoute: (settings) {
        if (settings.name == '/tournaments/details') {
          final tournament = settings.arguments;
          return MaterialPageRoute(
            builder: (context) => TournamentDetailsScreen(tournament: tournament),
          );
        }

        if (settings.name == '/tournaments/leaderboard') {
          final tournamentId = settings.arguments as String?;
          return MaterialPageRoute(
            builder: (context) => LeaderboardScreen(tournamentId: tournamentId),
          );
        }

        // Deep link and route resolution
        final routeUri = Uri.tryParse(settings.name ?? '');
        if (routeUri != null) {
          // Deep link resolution for Tournaments (openclub://tournaments/:id or /tournaments/:id)
          if ((routeUri.scheme == 'openclub' && routeUri.host == 'tournaments') ||
              (routeUri.pathSegments.isNotEmpty && routeUri.pathSegments[0] == 'tournaments' && routeUri.pathSegments.length >= 2)) {
            final tournamentId = routeUri.scheme == 'openclub' && routeUri.host == 'tournaments'
                ? (routeUri.pathSegments.isNotEmpty ? routeUri.pathSegments[0] : (routeUri.queryParameters['id'] ?? ''))
                : (routeUri.pathSegments.length >= 2 ? routeUri.pathSegments[1] : '');
            if (tournamentId.isNotEmpty) {
              return MaterialPageRoute(
                builder: (context) => TournamentDetailsScreen(tournament: tournamentId),
              );
            }
          }

          // Deep link resolution for Reset Password
          if (routeUri.path == '/reset-password' ||
              routeUri.host == 'reset-password' ||
              (routeUri.scheme == 'openclub' && (routeUri.host == 'reset-password' || routeUri.path == '/reset-password'))) {
            final token = routeUri.queryParameters['token'] ?? (settings.arguments as String?);
            return MaterialPageRoute(
              builder: (context) => SetNewPasswordScreen(resetToken: token),
            );
          }
        }

        return null;
      },
      routes: {
        '/splash': (context) => const SplashScreen(),
        '/landing': (context) => const LandingScreen(),
        '/get-started': (context) => const LandingScreen(),
        '/login': (context) => const LoginScreen(),
        '/register': (context) => const RegistrationScreen(),
        '/verify': (context) => const VerifyEmailScreen(),
        '/reset-password': (context) => const SetNewPasswordScreen(),
        '/super-admin/dashboard': (context) => const DashboardScreen(title: 'Super Admin Dashboard'),
        '/admin/dashboard': (context) => const DashboardScreen(title: 'Club Admin Dashboard'),
        '/staff/dashboard': (context) => const DashboardScreen(title: 'Staff Dashboard'),
        '/app/home': (context) => const CompetitorHomeScreen(),
        '/tournaments': (context) => const TournamentListScreen(),
        '/play-golf': (context) => const PlayGolfScreen(),
        '/my-rounds': (context) => const MyRoundsScreen(),
        '/book-pro': (context) => const ProCoachingScreen(),
        '/tournaments/filter': (context) => const TournamentFilterScreen(),
        '/system-state': (context) => const SystemStateScreen(),
        '/app/scoring': (context) => const PlayGolfScreen(),
        '/dashboard': (context) => const DashboardScreen(title: 'Dashboard'),
      },
    );
  }
}

class DashboardScreen extends StatelessWidget {
  final String title;
  const DashboardScreen({super.key, required this.title});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(title),
        backgroundColor: Theme.of(context).colorScheme.inversePrimary,
        actions: [
          IconButton(
            icon: const Icon(Icons.logout),
            onPressed: () async {
              await SecureTokenStorage.clearAll();
              if (context.mounted) {
                Navigator.of(context).pushReplacementNamed('/login');
              }
            },
          ),
        ],
      ),
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.golf_course, size: 64, color: Colors.green),
            const SizedBox(height: 16),
            Text(
              'Welcome to OpenclubOS',
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 8),
            const Text('Industry-grade golf management'),
          ],
        ),
      ),
    );
  }
}
