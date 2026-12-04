import 'dart:io';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:url_launcher/url_launcher.dart';
import '../config/app_config.dart';
import '../models/report_model.dart';
import '../services/api_services.dart';

class MediaUploaderWidget extends StatefulWidget {
  final String label;
  final String category; // VERIFICATION_IMAGE, EVALUATION_IMAGE, EVALUATION_VIDEO
  final String recordId;
  final int maxFiles;
  final bool isVideo;
  final bool readOnly;
  final List<MediaItem> items;
  final ValueChanged<List<MediaItem>> onChanged;

  const MediaUploaderWidget({
    super.key,
    required this.label,
    required this.category,
    required this.recordId,
    required this.maxFiles,
    this.isVideo = false,
    this.readOnly = false,
    required this.items,
    required this.onChanged,
  });

  @override
  State<MediaUploaderWidget> createState() => _MediaUploaderWidgetState();
}

class _MediaUploaderWidgetState extends State<MediaUploaderWidget> {
  bool _uploading = false;
  final ImagePicker _picker = ImagePicker();

  Future<void> _pickAndUpload() async {
    if (widget.items.length >= widget.maxFiles) return;
    File? selectedFile;

    if (widget.isVideo) {
      final picked = await _picker.pickVideo(source: ImageSource.gallery);
      if (picked != null) {
        selectedFile = File(picked.path);
      }
    } else {
      final source = await showModalBottomSheet<ImageSource>(
        context: context,
        builder: (ctx) => SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ListTile(
                leading: const Icon(Icons.photo_library),
                title: const Text('Choose from Gallery'),
                onTap: () => Navigator.pop(ctx, ImageSource.gallery),
              ),
              ListTile(
                leading: const Icon(Icons.camera_alt),
                title: const Text('Take Photo'),
                onTap: () => Navigator.pop(ctx, ImageSource.camera),
              ),
            ],
          ),
        ),
      );
      if (source == null) return;
      final picked = await _picker.pickImage(
        source: source,
        imageQuality: 85,
      );
      if (picked != null) {
        selectedFile = File(picked.path);
      }
    }

    if (selectedFile == null) return;

    setState(() => _uploading = true);
    try {
      final uploaded = await ApiServices.uploadMedia(
        file: selectedFile,
        category: widget.category,
        recordId: widget.recordId,
      );
      final updated = [...widget.items, uploaded];
      widget.onChanged(updated);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Upload failed: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _uploading = false);
    }
  }

  Future<void> _removeItem(int index) async {
    final item = widget.items[index];
    final updated = List<MediaItem>.from(widget.items)..removeAt(index);
    widget.onChanged(updated);
    if (item.storagePath.isNotEmpty) {
      try {
        await ApiServices.deleteMedia(item.storagePath);
      } catch (_) {}
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                '${widget.label} (${widget.items.length}/${widget.maxFiles})',
                style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
              ),
            ),
            if (!widget.readOnly && widget.items.length < widget.maxFiles)
              OutlinedButton.icon(
                onPressed: _uploading ? null : _pickAndUpload,
                icon: _uploading
                    ? const SizedBox(
                        width: 14,
                        height: 14,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : Icon(widget.isVideo ? Icons.videocam : Icons.add_a_photo,
                        size: 16),
                label: Text(_uploading
                    ? 'Uploading...'
                    : (widget.isVideo ? 'Upload Video' : 'Add Photo')),
              ),
          ],
        ),
        const SizedBox(height: 8),
        if (widget.items.isEmpty)
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: Colors.grey.shade300),
            ),
            child: Text(
              widget.isVideo ? 'No video uploaded yet' : 'No photos uploaded yet',
              style: TextStyle(color: Colors.grey.shade600, fontSize: 12),
            ),
          )
        else
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: List.generate(widget.items.length, (i) {
              final item = widget.items[i];
              final url = AppConfig.resolveMediaUrl(item.fileUrl);
              return Stack(
                children: [
                  InkWell(
                    onTap: () => _openPreview(context, item, url),
                    child: Container(
                      width: 96,
                      height: 96,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: Colors.grey.shade300),
                        color: Colors.grey.shade100,
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: item.mediaType == 'VIDEO' || widget.isVideo
                          ? Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                const Icon(Icons.play_circle_fill,
                                    size: 32, color: Color(0xFF2563EB)),
                                const SizedBox(height: 4),
                                Padding(
                                  padding:
                                      const EdgeInsets.symmetric(horizontal: 4),
                                  child: Text(
                                    item.fileName,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(fontSize: 10),
                                  ),
                                ),
                              ],
                            )
                          : Image.network(
                              url,
                              fit: BoxFit.cover,
                              errorBuilder: (_, _, _) =>
                                  const Icon(Icons.broken_image),
                            ),
                    ),
                  ),
                  if (!widget.readOnly)
                    Positioned(
                      top: 2,
                      right: 2,
                      child: GestureDetector(
                        onTap: () => _removeItem(i),
                        child: Container(
                          padding: const EdgeInsets.all(3),
                          decoration: const BoxDecoration(
                            color: Colors.black87,
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(Icons.close,
                              size: 14, color: Colors.white),
                        ),
                      ),
                    ),
                ],
              );
            }),
          ),
      ],
    );
  }

  void _openPreview(BuildContext context, MediaItem item, String url) {
    if (item.mediaType == 'VIDEO' || widget.isVideo) {
      launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
      return;
    }
    showDialog(
      context: context,
      builder: (_) => Dialog(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            AppBar(
              title: Text(item.fileName, style: const TextStyle(fontSize: 14)),
              automaticallyImplyLeading: false,
              actions: [
                IconButton(
                  icon: const Icon(Icons.close),
                  onPressed: () => Navigator.pop(context),
                ),
              ],
            ),
            InteractiveViewer(
              child: Image.network(url, fit: BoxFit.contain),
            ),
          ],
        ),
      ),
    );
  }
}

class MediaViewerWidget extends StatelessWidget {
  final List<MediaItem> items;
  const MediaViewerWidget({super.key, required this.items});

  @override
  Widget build(BuildContext context) {
    if (items.isEmpty) {
      return Text(
        'No media attached',
        style: TextStyle(color: Colors.grey.shade600, fontSize: 12),
      );
    }
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: items.map((item) {
        final url = AppConfig.resolveMediaUrl(item.fileUrl);
        final isVideo = item.mediaType.toUpperCase() == 'VIDEO';
        return InkWell(
          onTap: () {
            if (isVideo) {
              launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
            } else {
              showDialog(
                context: context,
                builder: (ctx) => Dialog(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      AppBar(
                        title: Text(item.fileName,
                            style: const TextStyle(fontSize: 14)),
                        automaticallyImplyLeading: false,
                        actions: [
                          IconButton(
                            icon: const Icon(Icons.close),
                            onPressed: () => Navigator.pop(ctx),
                          ),
                        ],
                      ),
                      InteractiveViewer(
                        child: Image.network(url, fit: BoxFit.contain),
                      ),
                    ],
                  ),
                ),
              );
            }
          },
          child: Container(
            width: 84,
            height: 84,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: Colors.grey.shade300),
            ),
            clipBehavior: Clip.antiAlias,
            child: isVideo
                ? const Center(
                    child: Icon(Icons.play_circle_fill,
                        size: 30, color: Color(0xFF2563EB)),
                  )
                : Image.network(
                    url,
                    fit: BoxFit.cover,
                    errorBuilder: (_, _, _) =>
                        const Icon(Icons.broken_image),
                  ),
          ),
        );
      }).toList(),
    );
  }
}
