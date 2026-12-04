import 'dart:io';
import 'package:cookie_jar/cookie_jar.dart';
import 'package:dio/dio.dart';
import 'package:dio_cookie_manager/dio_cookie_manager.dart';
import 'package:path_provider/path_provider.dart';
import '../config/app_config.dart';

class ApiException implements Exception {
  final String message;
  final int? statusCode;
  final String? code;
  final List<String> details;
  final Map<String, dynamic>? rawData;

  ApiException(
    this.message, {
    this.statusCode,
    this.code,
    this.details = const [],
    this.rawData,
  });

  @override
  String toString() {
    if (details.isNotEmpty) {
      return '$message: ${details.join(', ')}';
    }
    return message;
  }
}

class ApiClient {
  ApiClient._();
  static final ApiClient instance = ApiClient._();

  Dio? _dio;
  PersistCookieJar? _cookieJar;

  Future<void> init() async {
    if (_dio != null) return;
    final dir = await getApplicationDocumentsDirectory();
    final cookiePath = '${dir.path}/.cookies';
    await Directory(cookiePath).create(recursive: true);
    _cookieJar = PersistCookieJar(storage: FileStorage(cookiePath));

    _dio = Dio(
      BaseOptions(
        baseUrl: AppConfig.baseUrl,
        connectTimeout: const Duration(seconds: 25),
        receiveTimeout: const Duration(seconds: 40),
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        validateStatus: (status) => status != null && status < 500,
      ),
    );

    _dio!.interceptors.add(CookieManager(_cookieJar!));
    _dio!.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          options.baseUrl = AppConfig.baseUrl;
          options.headers['Origin'] = AppConfig.baseUrl;
          options.headers['Referer'] = '${AppConfig.baseUrl}/';
          handler.next(options);
        },
      ),
    );
  }

  void updateBaseUrl(String newUrl) {
    if (_dio != null) {
      _dio!.options.baseUrl = newUrl;
    }
  }

  Future<void> clearCookies() async {
    await _cookieJar?.deleteAll();
  }

  Future<List<Cookie>> getCookiesForBaseUrl() async {
    if (_cookieJar == null) return [];
    return _cookieJar!.loadForRequest(Uri.parse(AppConfig.baseUrl));
  }

  Future<String> getCookieHeader() async {
    final cookies = await getCookiesForBaseUrl();
    return cookies.map((c) => '${c.name}=${c.value}').join('; ');
  }

  Future<dynamic> get(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    await init();
    try {
      final res = await _dio!.get(path, queryParameters: queryParameters);
      return _handleResponse(res);
    } on DioException catch (e) {
      throw _handleDioError(e);
    }
  }

  Future<dynamic> post(
    String path, {
    dynamic data,
    Map<String, dynamic>? queryParameters,
  }) async {
    await init();
    try {
      final res = await _dio!.post(
        path,
        data: data,
        queryParameters: queryParameters,
      );
      return _handleResponse(res);
    } on DioException catch (e) {
      throw _handleDioError(e);
    }
  }

  Future<dynamic> put(
    String path, {
    dynamic data,
  }) async {
    await init();
    try {
      final res = await _dio!.put(path, data: data);
      return _handleResponse(res);
    } on DioException catch (e) {
      throw _handleDioError(e);
    }
  }

  Future<dynamic> patch(
    String path, {
    dynamic data,
  }) async {
    await init();
    try {
      final res = await _dio!.patch(path, data: data);
      return _handleResponse(res);
    } on DioException catch (e) {
      throw _handleDioError(e);
    }
  }

  Future<dynamic> delete(
    String path, {
    dynamic data,
  }) async {
    await init();
    try {
      final res = await _dio!.delete(path, data: data);
      return _handleResponse(res);
    } on DioException catch (e) {
      throw _handleDioError(e);
    }
  }

  Future<dynamic> uploadFile(
    String path, {
    required String filePath,
    required String fileName,
    required Map<String, dynamic> fields,
  }) async {
    await init();
    try {
      final formData = FormData.fromMap({
        ...fields,
        'file': await MultipartFile.fromFile(filePath, filename: fileName),
      });
      final res = await _dio!.post(
        path,
        data: formData,
        options: Options(contentType: 'multipart/form-data'),
      );
      return _handleResponse(res);
    } on DioException catch (e) {
      throw _handleDioError(e);
    }
  }

  dynamic _handleResponse(Response res) {
    final status = res.statusCode ?? 500;
    final data = res.data;

    if (status >= 200 && status < 300) {
      return data;
    }

    if (data is Map<String, dynamic>) {
      final msg = data['error']?.toString() ??
          data['message']?.toString() ??
          'Request failed ($status)';
      final detailsList = (data['details'] is List)
          ? (data['details'] as List).map((e) => e.toString()).toList()
          : <String>[];
      throw ApiException(
        msg,
        statusCode: status,
        code: data['code']?.toString(),
        details: detailsList,
        rawData: data,
      );
    }

    throw ApiException(
      'Server returned status $status',
      statusCode: status,
    );
  }

  ApiException _handleDioError(DioException e) {
    if (e.type == DioExceptionType.connectionTimeout ||
        e.type == DioExceptionType.receiveTimeout) {
      return ApiException('Connection timed out. Check your network or server URL.');
    }
    if (e.type == DioExceptionType.connectionError) {
      return ApiException(
        'Cannot reach server at ${AppConfig.baseUrl}. Verify internet or server URL.',
      );
    }
    if (e.response != null) {
      try {
        _handleResponse(e.response!);
      } on ApiException catch (apiEx) {
        return apiEx;
      }
    }
    return ApiException(e.message ?? 'Network error occurred');
  }
}

