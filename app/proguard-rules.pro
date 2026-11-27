# PDFBox-Android
-keep class com.tom_roush.** { *; }
-dontwarn com.tom_roush.**
-dontwarn com.gemalto.jp2.**
-dontwarn org.bouncycastle.**
# OkHttp / Jsoup
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn org.jspecify.**
-dontwarn org.conscrypt.**
-dontwarn org.openjsse.**
-dontwarn re2j.**
-dontwarn com.google.re2j.**
# Whisper (JNI chama onProgress pelo nome)
-keep interface com.catolicifra.app.transcribe.WhisperProgress { *; }
-keepclassmembers class * implements com.catolicifra.app.transcribe.WhisperProgress { void onProgress(int); }
-keep class com.catolicifra.app.transcribe.WhisperLib { native <methods>; }
