import java.net.URI
import java.security.MessageDigest

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// ---------------------------------------------------------------- modelos do Whisper
// Baixados do Hugging Face na primeira compilação e embutidos no APK (assets/whisper/).
val whisperModelsDir = rootProject.layout.projectDirectory.dir("models-cache/assets")
val whisperModels = mapOf(
    "ggml-base-q5_1.bin" to "422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898",
    "ggml-small-q5_1.bin" to "ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb",
)

fun sha256(f: File): String {
    val md = MessageDigest.getInstance("SHA-256")
    f.inputStream().use { input ->
        val buf = ByteArray(1 shl 20)
        while (true) {
            val n = input.read(buf)
            if (n < 0) break
            md.update(buf, 0, n)
        }
    }
    return md.digest().joinToString("") { "%02x".format(it) }
}

val downloadWhisperModels by tasks.registering {
    outputs.dir(whisperModelsDir)
    doLast {
        val dir = whisperModelsDir.dir("whisper").asFile.apply { mkdirs() }
        for ((name, hash) in whisperModels) {
            val f = File(dir, name)
            if (f.exists() && sha256(f) == hash) continue
            logger.lifecycle("Baixando modelo Whisper $name…")
            val tmp = File(dir, "$name.part")
            URI("https://huggingface.co/ggerganov/whisper.cpp/resolve/main/$name").toURL().openStream().use { input ->
                tmp.outputStream().use { input.copyTo(it, 1 shl 20) }
            }
            check(sha256(tmp) == hash) { "Checksum inválido para $name" }
            tmp.renameTo(f)
        }
    }
}
tasks.named("preBuild") { dependsOn(downloadWhisperModels) }

android {
    namespace = "com.catolicifra.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.catolicifra.app"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
        // celulares Android 64 bits (o Whisper precisa de ARM64 para ter velocidade aceitável)
        ndk { abiFilters += setOf("arm64-v8a") }
        externalNativeBuild {
            cmake {
                arguments += listOf("-DANDROID_STL=c++_shared", "-DCMAKE_BUILD_TYPE=Release")
            }
        }
    }

    ndkVersion = "27.2.12479018"
    externalNativeBuild {
        cmake {
            path = file("src/main/cpp/CMakeLists.txt")
            version = "3.22.1"
        }
    }
    sourceSets["main"].assets.srcDir(whisperModelsDir)
    androidResources {
        noCompress += "bin"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            // Assina com a chave de debug para gerar um APK instalável sem configuração extra.
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    buildFeatures {
        compose = true
    }
    packaging {
        // extrai as .so para que o ggml possa escolher a variante de CPU em tempo de execução
        jniLibs.useLegacyPackaging = true
        resources.excludes += setOf("META-INF/*.md", "META-INF/LICENSE*", "META-INF/NOTICE*", "META-INF/DEPENDENCIES", "org/bouncycastle/pqc/**")
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.10.01")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-play-services:1.9.0")

    // Rede / leitura de páginas de cifra
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("org.jsoup:jsoup:1.18.1")

    // PDF (texto) e OCR (PDF escaneado)
    implementation("com.tom-roush:pdfbox-android:2.0.27.0")
    implementation("com.google.mlkit:text-recognition:16.0.1")

    testImplementation("junit:junit:4.13.2")
}
