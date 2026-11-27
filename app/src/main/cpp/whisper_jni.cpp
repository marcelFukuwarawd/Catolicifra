// Ponte JNI entre o app (Kotlin) e o whisper.cpp.
#include <jni.h>
#include <android/asset_manager.h>
#include <android/asset_manager_jni.h>
#include <android/log.h>
#include <atomic>
#include <string>
#include "whisper.h"
#include "ggml-backend.h"

#define TAG "CatolicifraWhisper"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, TAG, __VA_ARGS__)

static std::atomic<bool> g_abort(false);

static size_t asset_read(void *ctx, void *out, size_t n) {
    int r = AAsset_read((AAsset *) ctx, out, n);
    return r > 0 ? (size_t) r : 0;
}
static bool asset_eof(void *ctx) { return AAsset_getRemainingLength64((AAsset *) ctx) <= 0; }
static void asset_close(void *ctx) { AAsset_close((AAsset *) ctx); }

static void log_cb(ggml_log_level level, const char *text, void *) {
    if (level >= GGML_LOG_LEVEL_WARN) __android_log_print(ANDROID_LOG_WARN, TAG, "%s", text);
}

struct ProgressData {
    JNIEnv *env;
    jobject listener;
    jmethodID method;
};

static void progress_cb(struct whisper_context *, struct whisper_state *, int progress, void *ud) {
    auto *d = (ProgressData *) ud;
    if (d && d->listener) d->env->CallVoidMethod(d->listener, d->method, (jint) progress);
}

static bool abort_cb(void *) { return g_abort.load(); }

extern "C" {

JNIEXPORT void JNICALL
Java_com_catolicifra_app_transcribe_WhisperLib_loadBackends(JNIEnv *env, jclass, jstring dir) {
    whisper_log_set(log_cb, nullptr);
    const char *d = env->GetStringUTFChars(dir, nullptr);
    ggml_backend_load_all_from_path(d);
    env->ReleaseStringUTFChars(dir, d);
    for (size_t i = 0; i < ggml_backend_reg_count(); i++) {
        LOGI("backend: %s", ggml_backend_reg_name(ggml_backend_reg_get(i)));
    }
}

JNIEXPORT jstring JNICALL
Java_com_catolicifra_app_transcribe_WhisperLib_systemInfo(JNIEnv *env, jclass) {
    return env->NewStringUTF(whisper_print_system_info());
}

JNIEXPORT jlong JNICALL
Java_com_catolicifra_app_transcribe_WhisperLib_initFromAsset(JNIEnv *env, jclass, jobject assetManager, jstring path) {
    AAssetManager *mgr = AAssetManager_fromJava(env, assetManager);
    const char *p = env->GetStringUTFChars(path, nullptr);
    AAsset *asset = AAssetManager_open(mgr, p, AASSET_MODE_STREAMING);
    env->ReleaseStringUTFChars(path, p);
    if (!asset) return 0;
    whisper_model_loader loader = {asset, asset_read, asset_eof, asset_close};
    whisper_context_params cp = whisper_context_default_params();
    cp.use_gpu = false;
    cp.flash_attn = false;
    return (jlong) whisper_init_with_params(&loader, cp);
}

JNIEXPORT void JNICALL
Java_com_catolicifra_app_transcribe_WhisperLib_free(JNIEnv *, jclass, jlong ctx) {
    if (ctx) whisper_free((struct whisper_context *) ctx);
}

JNIEXPORT void JNICALL
Java_com_catolicifra_app_transcribe_WhisperLib_abort(JNIEnv *, jclass) { g_abort = true; }

/**
 * Transcreve e devolve, em UTF-8, uma palavra por linha: "segmento\tt0\tt1\tpalavra"
 * (tempos em centésimos de segundo). Retorna null se falhar ou for cancelado.
 */
JNIEXPORT jbyteArray JNICALL
Java_com_catolicifra_app_transcribe_WhisperLib_transcribe(JNIEnv *env, jclass, jlong ctxPtr, jfloatArray audio,
                                                          jstring language, jstring prompt, jint threads,
                                                          jobject listener) {
    auto *ctx = (struct whisper_context *) ctxPtr;
    if (!ctx) return nullptr;
    g_abort = false;

    const char *lang = env->GetStringUTFChars(language, nullptr);
    const char *prm = prompt ? env->GetStringUTFChars(prompt, nullptr) : nullptr;

    whisper_full_params p = whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
    p.n_threads = threads;
    p.language = lang;
    p.translate = false;
    p.no_context = false;
    p.print_progress = false;
    p.print_realtime = false;
    p.print_special = false;
    p.print_timestamps = false;
    p.token_timestamps = true;
    p.suppress_blank = true;
    p.suppress_nst = true;
    p.initial_prompt = prm;
    p.greedy.best_of = 2;

    ProgressData pd{env, listener, nullptr};
    if (listener) {
        jclass cls = env->GetObjectClass(listener);
        pd.method = env->GetMethodID(cls, "onProgress", "(I)V");
        p.progress_callback = progress_cb;
        p.progress_callback_user_data = &pd;
    }
    p.abort_callback = abort_cb;
    p.abort_callback_user_data = nullptr;

    jsize n = env->GetArrayLength(audio);
    jfloat *samples = env->GetFloatArrayElements(audio, nullptr);
    int rc = whisper_full(ctx, p, samples, n);
    env->ReleaseFloatArrayElements(audio, samples, JNI_ABORT);
    env->ReleaseStringUTFChars(language, lang);
    if (prm) env->ReleaseStringUTFChars(prompt, prm);
    if (rc != 0 || g_abort) return nullptr;

    const whisper_token eot = whisper_token_eot(ctx);
    std::string out;
    const int nseg = whisper_full_n_segments(ctx);
    for (int s = 0; s < nseg; s++) {
        const int ntok = whisper_full_n_tokens(ctx, s);
        std::string word;
        int64_t w0 = -1, w1 = -1;
        auto flush = [&]() {
            if (!word.empty()) {
                out += std::to_string(s) + "\t" + std::to_string(w0) + "\t" + std::to_string(w1) + "\t" + word + "\n";
            }
            word.clear();
            w0 = w1 = -1;
        };
        for (int t = 0; t < ntok; t++) {
            whisper_token_data td = whisper_full_get_token_data(ctx, s, t);
            if (td.id >= eot) continue; // tokens especiais / timestamps
            std::string txt = whisper_full_get_token_text(ctx, s, t);
            if (txt.empty()) continue;
            if (txt[0] == ' ') {
                flush();
                txt.erase(0, 1);
                if (txt.empty()) continue;
            }
            if (w0 < 0) w0 = td.t0;
            w1 = td.t1;
            word += txt;
        }
        flush();
    }
    jbyteArray arr = env->NewByteArray((jsize) out.size());
    env->SetByteArrayRegion(arr, 0, (jsize) out.size(), (const jbyte *) out.data());
    return arr;
}

} // extern "C"
