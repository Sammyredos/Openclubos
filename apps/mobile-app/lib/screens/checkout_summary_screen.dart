import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import '../core/api/api_client.dart';
import '../core/theme/editorial_theme.dart';

/// Official Tournament Entry Fee Checkout screen (1-to-1 parity with mobile-preview CheckoutSummaryScreen)
class CheckoutSummaryScreen extends StatefulWidget {
  final String tournamentId;
  final String tournamentName;
  final String courseName;
  final String? courseLogo;
  final num entryFee;
  final String currency;
  final String? division;

  const CheckoutSummaryScreen({
    super.key,
    required this.tournamentId,
    required this.tournamentName,
    required this.courseName,
    this.courseLogo,
    required this.entryFee,
    this.currency = 'NGN',
    this.division,
  });

  @override
  State<CheckoutSummaryScreen> createState() => _CheckoutSummaryScreenState();
}

class _CheckoutSummaryScreenState extends State<CheckoutSummaryScreen> {
  final ApiClient _api = ApiClient();

  String _gateway = 'paystack'; // paystack | flutterwave
  String _channel = 'transfer'; // transfer | card | ussd
  bool _agreed = true;
  bool _submitting = false;

  Future<void> _submitPayment() async {
    if (!_agreed || _submitting) return;
    setState(() => _submitting = true);
    try {
      await _api.dio.post('/registrations', data: {
        'tournamentId': widget.tournamentId,
        if (widget.division != null && widget.division!.isNotEmpty) 'division': widget.division,
        'paymentProvider': _gateway.toUpperCase(),
        'paymentChannel': _channel.toUpperCase(),
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Registration confirmed for ${widget.tournamentName}!'),
          backgroundColor: EditorialColors.forest,
        ),
      );
      Navigator.of(context).pop(true);
    } catch (e) {
      String msg = 'Could not complete registration checkout.';
      if (e is DioException && e.response?.data is Map && e.response?.data['message'] != null) {
        final raw = e.response!.data['message'];
        msg = raw is List ? raw.join(' ') : raw.toString();
      }
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(msg), backgroundColor: EditorialColors.danger),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isFree = widget.entryFee <= 0;
    return Scaffold(
      backgroundColor: EditorialColors.cream,
      appBar: AppBar(
        backgroundColor: EditorialColors.cream,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 18),
          onPressed: () => Navigator.of(context).pop(false),
        ),
        title: Text('Checkout Summary', style: EditorialText.serif(size: 20)),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
        children: [
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: EditorialColors.forest,
              borderRadius: BorderRadius.circular(24),
            ),
            child: Row(
              children: [
                CourseLogoAvatar(
                  logoUrl: widget.courseLogo,
                  name: widget.courseName,
                  size: 52,
                  radius: 16,
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'TOURNAMENT ENTRY',
                        style: EditorialText.sans(
                          size: 10,
                          weight: FontWeight.w800,
                          color: EditorialColors.lime,
                          letterSpacing: 1.2,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        widget.tournamentName,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: EditorialText.serif(size: 18, color: Colors.white),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        widget.courseName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: EditorialText.sans(size: 12, color: Colors.white.withOpacity(0.75)),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: EditorialColors.paper,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: EditorialColors.border(0.10)),
            ),
            child: Column(
              children: [
                _summaryRow('Entry Fee', isFree ? 'FREE' : '${widget.currency} ${widget.entryFee}'),
                if (widget.division != null && widget.division!.isNotEmpty) ...[
                  const Divider(height: 20),
                  _summaryRow('Division', widget.division!),
                ],
                const Divider(height: 20),
                _summaryRow(
                  'Total Due',
                  isFree ? 'FREE' : '${widget.currency} ${widget.entryFee}',
                  bold: true,
                ),
              ],
            ),
          ),
          if (!isFree) ...[
            const SizedBox(height: 20),
            Text(
              'PAYMENT GATEWAY',
              style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.1),
            ),
            const SizedBox(height: 8),
            _gatewayTile('paystack', 'Paystack', 'Instant Bank Transfer, Card & USSD'),
            const SizedBox(height: 8),
            _gatewayTile('flutterwave', 'Flutterwave', 'African Cards, Mobile Money & Bank'),
            const SizedBox(height: 16),
            Text(
              'PREFERRED CHANNEL',
              style: EditorialText.sans(size: 11, weight: FontWeight.w800, color: EditorialColors.moss, letterSpacing: 1.1),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                _channelChip('transfer', 'Bank Transfer'),
                const SizedBox(width: 8),
                _channelChip('card', 'Card'),
                const SizedBox(width: 8),
                _channelChip('ussd', 'USSD'),
              ],
            ),
          ],
          const SizedBox(height: 16),
          CheckboxListTile(
            contentPadding: EdgeInsets.zero,
            value: _agreed,
            activeColor: EditorialColors.forest,
            onChanged: (v) => setState(() => _agreed = v == true),
            title: Text(
              'I agree to the tournament rules and club refund policy.',
              style: EditorialText.sans(size: 12, color: EditorialColors.forest.withOpacity(0.75)),
            ),
          ),
          const SizedBox(height: 18),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: (_agreed && !_submitting) ? _submitPayment : null,
              style: ElevatedButton.styleFrom(
                backgroundColor: EditorialColors.forest,
                disabledBackgroundColor: EditorialColors.forest.withOpacity(0.28),
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 16),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
              ),
              child: Text(
                _submitting
                    ? 'Processing...'
                    : (isFree ? 'Confirm Free Entry →' : 'Pay ${widget.currency} ${widget.entryFee} →'),
                style: EditorialText.sans(size: 15, weight: FontWeight.w700, color: Colors.white),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _summaryRow(String label, String value, {bool bold = false}) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(
          label,
          style: EditorialText.sans(
            size: 13,
            weight: bold ? FontWeight.w700 : FontWeight.w500,
            color: EditorialColors.forest.withOpacity(bold ? 1 : 0.65),
          ),
        ),
        Text(
          value,
          style: bold
              ? EditorialText.serif(size: 18, color: EditorialColors.forest)
              : EditorialText.sans(size: 14, weight: FontWeight.w700),
        ),
      ],
    );
  }

  Widget _gatewayTile(String key, String title, String subtitle) {
    final active = _gateway == key;
    return InkWell(
      onTap: () => setState(() => _gateway = key),
      borderRadius: BorderRadius.circular(18),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: active ? EditorialColors.lime.withOpacity(0.25) : EditorialColors.paper,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: active ? EditorialColors.forest : EditorialColors.border(0.10)),
        ),
        child: Row(
          children: [
            const EditorialIconTile(icon: Icons.account_balance_wallet_rounded, size: 40, iconSize: 18, radius: 12),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: EditorialText.sans(size: 14, weight: FontWeight.w700)),
                  Text(subtitle, style: EditorialText.sans(size: 12, color: EditorialColors.forest.withOpacity(0.65))),
                ],
              ),
            ),
            if (active) const Icon(Icons.check_circle_rounded, color: EditorialColors.forest),
          ],
        ),
      ),
    );
  }

  Widget _channelChip(String key, String label) {
    final active = _channel == key;
    return Expanded(
      child: InkWell(
        onTap: () => setState(() => _channel = key),
        borderRadius: BorderRadius.circular(14),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 11),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: active ? EditorialColors.forest : EditorialColors.paper,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: active ? EditorialColors.forest : EditorialColors.border(0.10)),
          ),
          child: Text(
            label,
            style: EditorialText.sans(
              size: 12,
              weight: FontWeight.w700,
              color: active ? Colors.white : EditorialColors.forest,
            ),
          ),
        ),
      ),
    );
  }
}
