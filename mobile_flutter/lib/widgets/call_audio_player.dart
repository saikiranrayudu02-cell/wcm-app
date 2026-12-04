import 'dart:io';
import 'package:audioplayers/audioplayers.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import '../config/app_config.dart';
import '../services/api_client.dart';

class CallAudioPlayerWidget extends StatefulWidget {
  final String attemptIdOrRecordingUrl;
  const CallAudioPlayerWidget({
    super.key,
    required this.attemptIdOrRecordingUrl,
  });

  @override
  State<CallAudioPlayerWidget> createState() => _CallAudioPlayerWidgetState();
}

class _CallAudioPlayerWidgetState extends State<CallAudioPlayerWidget> {
  final AudioPlayer _player = AudioPlayer();
  bool _isPlaying = false;
  bool _loading = false;
  Duration _position = Duration.zero;
  Duration _duration = Duration.zero;
  String? _error;

  @override
  void initState() {
    super.initState();
    _player.onPlayerStateChanged.listen((state) {
      if (mounted) {
        setState(() => _isPlaying = state == PlayerState.playing);
      }
    });
    _player.onDurationChanged.listen((d) {
      if (mounted) setState(() => _duration = d);
    });
    _player.onPositionChanged.listen((p) {
      if (mounted) setState(() => _position = p);
    });
  }

  @override
  void dispose() {
    _player.dispose();
    super.dispose();
  }

  Future<void> _togglePlay() async {
    if (_isPlaying) {
      await _player.pause();
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });

    try {
      final raw = widget.attemptIdOrRecordingUrl;
      final url = raw.startsWith('http')
          ? raw
          : '${AppConfig.baseUrl}/api/calls/recording/$raw';

      // Download with session cookie to temp file so authenticated proxy streams cleanly
      final dir = await getTemporaryDirectory();
      final localFile = File('${dir.path}/rec_${raw.hashCode}.mp3');
      if (!await localFile.exists()) {
        final cookieHeader = await ApiClient.instance.getCookieHeader();
        final dio = Dio();
        await dio.download(
          url,
          localFile.path,
          options: Options(headers: {'Cookie': cookieHeader}),
        );
      }
      await _player.play(DeviceFileSource(localFile.path));
    } catch (e) {
      if (mounted) {
        setState(() => _error = 'Audio unavailable');
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _fmt(Duration d) {
    final m = d.inMinutes.remainder(60).toString().padLeft(2, '0');
    final s = d.inSeconds.remainder(60).toString().padLeft(2, '0');
    return '$m:$s';
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.primary.withValues(alpha: 0.07),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          IconButton(
            visualDensity: VisualDensity.compact,
            onPressed: _loading ? null : _togglePlay,
            icon: _loading
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : Icon(_isPlaying ? Icons.pause_circle : Icons.play_circle),
          ),
          if (_error != null)
            Text(_error!, style: const TextStyle(fontSize: 11, color: Colors.red))
          else
            Text(
              '${_fmt(_position)} / ${_fmt(_duration)}',
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
            ),
        ],
      ),
    );
  }
}

