import 'package:flutter/material.dart';
import '../core/storage/secure_token_storage.dart';
import '../core/theme/editorial_theme.dart';

/// Editorial Sagamu Golf Course Landing Screen (1-to-1 parity with mobile-preview)
class LandingScreen extends StatefulWidget {
  const LandingScreen({super.key});

  @override
  State<LandingScreen> createState() => _LandingScreenState();
}

class _LandingScreenState extends State<LandingScreen> {
  bool _checking = true;

  @override
  void initState() {
    super.initState();
    _checkSession();
  }

  Future<void> _checkSession() async {
    try {
      final token = await SecureTokenStorage.readToken();
      if (token != null && token.isNotEmpty && mounted) {
        Navigator.of(context).pushReplacementNamed('/app/home');
        return;
      }
    } catch (_) {}
    if (mounted) setState(() => _checking = false);
  }

  @override
  Widget build(BuildContext context) {
    if (_checking) {
      return const Scaffold(
        backgroundColor: EditorialColors.forest,
        body: Center(
          child: CircularProgressIndicator(color: EditorialColors.lime),
        ),
      );
    }

    return Scaffold(
      backgroundColor: EditorialColors.forest,
      body: Stack(
        fit: StackFit.expand,
        children: [
          Image.asset(
            'assets/images/sagamu_golf_course.jpg',
            fit: BoxFit.cover,
            errorBuilder: (_, __, ___) => Container(color: EditorialColors.forest),
          ),
          Container(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  EditorialColors.forest.withOpacity(0.28),
                  EditorialColors.forest.withOpacity(0.65),
                  EditorialColors.forest.withOpacity(0.96),
                ],
                stops: const [0.0, 0.52, 0.88],
              ),
            ),
          ),
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(24, 20, 24, 28),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const EditorialIconTile(
                        icon: Icons.sports_golf_rounded,
                        size: 42,
                        iconSize: 22,
                        radius: 14,
                      ),
                      const SizedBox(width: 10),
                      Text(
                        'OpenClubOS',
                        style: EditorialText.serif(size: 22, color: Colors.white),
                      ),
                    ],
                  ),
                  const Spacer(),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: EditorialColors.lime,
                      borderRadius: BorderRadius.circular(99),
                    ),
                    child: Text(
                      'CHAMPIONSHIP GOLF OPERATING SYSTEM',
                      style: EditorialText.sans(
                        size: 10,
                        weight: FontWeight.w800,
                        color: EditorialColors.forest,
                        letterSpacing: 1.0,
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    'Play. Compete.\nElevate Your Game.',
                    style: EditorialText.serif(
                      size: 36,
                      color: Colors.white,
                      height: 1.1,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    'Live tournament leaderboards, instant Mini Tours, verified handicaps, and PGA pro coaching across Africa’s finest clubs.',
                    style: EditorialText.sans(
                      size: 14,
                      weight: FontWeight.w400,
                      color: Colors.white.withOpacity(0.82),
                      height: 1.5,
                    ),
                  ),
                  const SizedBox(height: 28),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: () => Navigator.of(context).pushNamed('/register'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: EditorialColors.lime,
                        foregroundColor: EditorialColors.forest,
                        elevation: 0,
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(18),
                        ),
                      ),
                      child: Text(
                        'Get Started →',
                        style: EditorialText.sans(
                          size: 15,
                          weight: FontWeight.w800,
                          color: EditorialColors.forest,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton(
                      onPressed: () => Navigator.of(context).pushNamed('/login'),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: Colors.white,
                        side: BorderSide(color: Colors.white.withOpacity(0.35)),
                        padding: const EdgeInsets.symmetric(vertical: 15),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(18),
                        ),
                      ),
                      child: Text(
                        'Sign In to My Account',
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
            ),
          ),
        ],
      ),
    );
  }
}
