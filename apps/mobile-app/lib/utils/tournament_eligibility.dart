import '../core/formatters.dart';

class EligibilityCheckItem {
  final String label;
  final String requirement;
  final String userValue;
  final bool passed;

  const EligibilityCheckItem({
    required this.label,
    required this.requirement,
    required this.userValue,
    required this.passed,
  });
}

class TournamentEligibilityResult {
  final bool eligible;
  final bool isWaitlist;
  final String? reason;
  final String buttonLabel;
  final List<EligibilityCheckItem> checks;

  const TournamentEligibilityResult({
    required this.eligible,
    this.isWaitlist = false,
    this.reason,
    required this.buttonLabel,
    this.checks = const [],
  });

  int get failedCount => checks.where((c) => !c.passed).length;
}

/// Evaluates all tournament eligibility rules against the current player profile
/// before allowing them to proceed to registration / payment.
TournamentEligibilityResult checkTournamentEligibility({
  required Map<String, dynamic> tournament,
  Map<String, dynamic>? user,
}) {
  final List<EligibilityCheckItem> checks = [];
  final List<Map<String, String>> failures = [];

  final visibility = (tournament['visibility'] ?? 'PUBLIC').toString().toUpperCase();
  if (visibility == 'INVITE_ONLY') {
    checks.add(const EligibilityCheckItem(
      label: 'Access',
      requirement: 'Required: Invitation',
      userValue: 'Not invited',
      passed: false,
    ));
    failures.add({
      'reason': 'This tournament is invite-only. Only invited players can register.',
      'buttonLabel': 'Invite Only',
    });
  }

  final status = (tournament['status'] ?? '').toString().toUpperCase();
  final now = DateTime.now();
  final openAtRaw = tournament['registrationOpenAt'];
  final closeAtRaw = tournament['registrationCloseAt'];
  final startDateRaw = tournament['startDate'];
  final openAt = openAtRaw != null ? DateTime.tryParse(openAtRaw.toString()) : null;
  final closeAt = closeAtRaw != null ? DateTime.tryParse(closeAtRaw.toString()) : null;
  final startDate = startDateRaw != null ? DateTime.tryParse(startDateRaw.toString()) : null;

  if (status.isNotEmpty && status != 'REGISTRATION_OPEN') {
    if (status == 'COMPLETED') {
      checks.add(const EligibilityCheckItem(
        label: 'Status',
        requirement: 'Required: Open',
        userValue: 'Completed',
        passed: false,
      ));
      failures.add({
        'reason': 'This tournament has already been completed.',
        'buttonLabel': 'Tournament Completed',
      });
    } else if (status == 'CANCELLED') {
      checks.add(const EligibilityCheckItem(
        label: 'Status',
        requirement: 'Required: Open',
        userValue: 'Cancelled',
        passed: false,
      ));
      failures.add({
        'reason': 'This tournament has been cancelled.',
        'buttonLabel': 'Cancelled',
      });
    } else {
      checks.add(const EligibilityCheckItem(
        label: 'Registration',
        requirement: 'Required: Open',
        userValue: 'Closed',
        passed: false,
      ));
      failures.add({
        'reason': 'Registration is currently closed for this tournament.',
        'buttonLabel': 'Registration Closed',
      });
    }
  } else if (openAt != null && now.isBefore(openAt)) {
    checks.add(const EligibilityCheckItem(
      label: 'Registration',
      requirement: 'Required: Open',
      userValue: 'Not open',
      passed: false,
    ));
    failures.add({
      'reason': 'Registration has not opened yet for this tournament.',
      'buttonLabel': 'Registration Not Open',
    });
  } else if (closeAt != null && now.isAfter(closeAt)) {
    checks.add(const EligibilityCheckItem(
      label: 'Registration',
      requirement: 'Required: Before deadline',
      userValue: 'Closed',
      passed: false,
    ));
    failures.add({
      'reason': 'The registration deadline for this tournament has passed.',
      'buttonLabel': 'Registration Closed',
    });
  } else if (startDate != null && now.isAfter(startDate)) {
    checks.add(const EligibilityCheckItem(
      label: 'Schedule',
      requirement: 'Required: Before start',
      userValue: 'Started',
      passed: false,
    ));
    failures.add({
      'reason': 'Registration is closed because this tournament has already started.',
      'buttonLabel': 'Tournament Started',
    });
  }

  // Player-specific checks (gender, handicap, playerType)
  if (user != null) {
    final userGender = (user['gender'] ?? '').toString().toUpperCase();
    final userGenderDisplay = userGender.isNotEmpty
        ? '${userGender[0]}${userGender.substring(1).toLowerCase()}'
        : 'Unspecified';
    final genderRestriction =
        (tournament['genderRestriction'] ?? 'MIXED').toString().toUpperCase();

    if (genderRestriction == 'MALE_ONLY') {
      final passed = userGender == 'MALE';
      checks.add(EligibilityCheckItem(
        label: 'Gender',
        requirement: 'Required: Male',
        userValue: userGenderDisplay,
        passed: passed,
      ));
      if (!passed) {
        failures.add({
          'reason': 'This tournament is open to male players only.',
          'buttonLabel': 'Male Players Only',
        });
      }
    } else if (genderRestriction == 'FEMALE_ONLY') {
      final passed = userGender == 'FEMALE';
      checks.add(EligibilityCheckItem(
        label: 'Gender',
        requirement: 'Required: Female',
        userValue: userGenderDisplay,
        passed: passed,
      ));
      if (!passed) {
        failures.add({
          'reason': 'This tournament is open to female players only.',
          'buttonLabel': 'Female Players Only',
        });
      }
    }

    final rawPlayerTypes = tournament['playerTypes'];
    if (rawPlayerTypes is List && rawPlayerTypes.isNotEmpty) {
      final userRole = (user['role'] ?? 'PLAYER').toString().toUpperCase();
      final allowed = rawPlayerTypes.map((e) => e.toString().toUpperCase()).toList();
      final isAllowed = allowed.contains(userRole) ||
          allowed.contains('ALL') ||
          (userRole == 'PLAYER' && allowed.contains('MEMBER'));
      final allowedDisplay = rawPlayerTypes.map((e) {
        final s = e.toString().toLowerCase();
        return s.isNotEmpty ? '${s[0].toUpperCase()}${s.substring(1)}' : s;
      }).join(', ');
      final userRoleDisplay = userRole.isNotEmpty
          ? '${userRole[0]}${userRole.substring(1).toLowerCase()}'
          : 'Player';
      checks.add(EligibilityCheckItem(
        label: 'Player type',
        requirement: 'Required: $allowedDisplay',
        userValue: userRoleDisplay,
        passed: isAllowed,
      ));
      if (!isAllowed) {
        failures.add({
          'reason': 'This tournament is only open to ${rawPlayerTypes.join(', ')} players.',
          'buttonLabel': 'Not Eligible',
        });
      }
    }

    final rawHandicap = user['handicap'];
    final num? userHandicap =
        rawHandicap != null ? num.tryParse(rawHandicap.toString()) : null;

    final hasHandicapRestriction = tournament['hasHandicapRestriction'] == true ||
        tournament['hasHandicapRestriction'] == 1 ||
        tournament['hasHandicapRestriction'] == 'true';

    if (hasHandicapRestriction) {
      final minH = tournament['minHandicap'] != null
          ? num.tryParse(tournament['minHandicap'].toString())
          : null;
      final maxH = tournament['maxHandicap'] != null
          ? num.tryParse(tournament['maxHandicap'].toString())
          : null;
      final minStr = minH != null ? formatHandicap(minH) : null;
      final maxStr = maxH != null ? formatHandicap(maxH) : null;
      final userHcpStr = userHandicap != null ? formatHandicap(userHandicap) : null;
      final reqLabel = (minStr != null && maxStr != null)
          ? 'Required: $minStr – $maxStr'
          : maxStr != null
              ? 'Required: $maxStr or lower'
              : minStr != null
                  ? 'Required: $minStr or higher'
                  : 'Required: Verified handicap';

      if (userHandicap == null) {
        checks.add(EligibilityCheckItem(
          label: 'Handicap',
          requirement: reqLabel,
          userValue: 'Not set',
          passed: false,
        ));
        failures.add({
          'reason': 'A handicap index is required in your profile to register for this tournament.',
          'buttonLabel': 'Handicap Required',
        });
      } else if (minH != null && userHandicap < minH) {
        checks.add(EligibilityCheckItem(
          label: 'Handicap',
          requirement: reqLabel,
          userValue: userHcpStr!,
          passed: false,
        ));
        failures.add({
          'reason': 'Your handicap ($userHcpStr) is below the minimum required ($minStr).',
          'buttonLabel': 'Handicap Not Eligible',
        });
      } else if (maxH != null && userHandicap > maxH) {
        checks.add(EligibilityCheckItem(
          label: 'Handicap',
          requirement: reqLabel,
          userValue: userHcpStr!,
          passed: false,
        ));
        failures.add({
          'reason': 'Your handicap ($userHcpStr) exceeds the maximum allowed ($maxStr).',
          'buttonLabel': 'Handicap Not Eligible',
        });
      } else {
        checks.add(EligibilityCheckItem(
          label: 'Handicap',
          requirement: reqLabel,
          userValue: userHcpStr!,
          passed: true,
        ));
      }
    } else {
      final effectiveHandicap = userHandicap ?? 0;
      final num platformMax = userGender == 'MALE'
          ? 28
          : userGender == 'FEMALE'
              ? 36
              : 54;
      if (effectiveHandicap > platformMax) {
        final effStr = formatHandicap(effectiveHandicap);
        final maxStr = formatHandicap(platformMax);
        checks.add(EligibilityCheckItem(
          label: 'Handicap',
          requirement: 'Required: $maxStr or lower',
          userValue: effStr,
          passed: false,
        ));
        failures.add({
          'reason':
              'Your handicap ($effStr) exceeds the platform maximum ($maxStr). Please update your handicap in your profile.',
          'buttonLabel': 'Handicap Exceeds Limit',
        });
      }
    }
  }

  // Capacity & waitlist check
  final maxPlayers = tournament['maxPlayers'] != null
      ? int.tryParse(tournament['maxPlayers'].toString())
      : null;
  int registeredCount = 0;
  if (tournament['_count'] is Map && tournament['_count']['registrations'] != null) {
    registeredCount =
        int.tryParse(tournament['_count']['registrations'].toString()) ?? 0;
  } else if (tournament['registeredCount'] != null) {
    registeredCount =
        int.tryParse(tournament['registeredCount'].toString()) ?? 0;
  }

  final enableWaitlist = tournament['enableWaitlist'] == true ||
      tournament['enableWaitlist'] == 1 ||
      tournament['enableWaitlist'] == 'true';

  if (maxPlayers != null && maxPlayers > 0 && registeredCount >= maxPlayers && !enableWaitlist) {
    checks.add(EligibilityCheckItem(
      label: 'Capacity',
      requirement: 'Max $maxPlayers players',
      userValue: '$registeredCount/$maxPlayers',
      passed: false,
    ));
    failures.add({
      'reason': 'This tournament has reached maximum player capacity.',
      'buttonLabel': 'Tournament Full',
    });
  }

  if (failures.isNotEmpty) {
    return TournamentEligibilityResult(
      eligible: false,
      reason: failures.first['reason'],
      buttonLabel: failures.length > 1 ? 'Not Eligible' : failures.first['buttonLabel']!,
      checks: checks,
    );
  }

  if (maxPlayers != null && maxPlayers > 0 && registeredCount >= maxPlayers && enableWaitlist) {
    return TournamentEligibilityResult(
      eligible: true,
      isWaitlist: true,
      reason: 'This tournament is at full capacity. You will be added to the waitlist.',
      buttonLabel: 'Join Waitlist',
      checks: checks,
    );
  }

  return TournamentEligibilityResult(
    eligible: true,
    buttonLabel: 'Join Tournament',
    checks: checks,
  );
}
