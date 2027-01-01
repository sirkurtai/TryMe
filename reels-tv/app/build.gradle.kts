plugins { id("com.android.application") }

kotlin { jvmToolchain(21) }

val runNumber = (System.getenv("APP_BUILD") ?: System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
val key = file("reelstv.jks")   // not in the public copy of this source

android {
    namespace = "com.reelstv.app"
    compileSdk { version = release(37) { minorApiLevel = 0 } }
    defaultConfig {
        applicationId = "com.reelstv.app"
        minSdk = 24
        targetSdk = 35
        versionCode = runNumber
        versionName = "1.0.$runNumber"
        ndk { abiFilters += setOf("armeabi-v7a", "arm64-v8a") }
    }
    if (key.exists()) signingConfigs {
        create("release") {
            storeFile = key
            storePassword = "reelstv123"
            keyAlias = "reelstv"
            keyPassword = "reelstv123"
        }
    }
    buildTypes {
        // the emulator in CI is x86_64; the release APK stays ARM only
        getByName("debug") {
            ndk { abiFilters.clear(); abiFilters += "x86_64" }
            buildConfigField("String", "UPDATE_URL", "\"http://10.0.2.2:8000/version.json\"")
        }
        getByName("release") {
            isMinifyEnabled = false
            buildConfigField("String", "UPDATE_URL", "\"https://raw.githubusercontent.com/sirkurtai/TryMe/reels-apk/version.json\"")
            signingConfig = signingConfigs.findByName("release")
        }
    }
    buildFeatures { buildConfig = true }
    packaging { jniLibs { useLegacyPackaging = true } }
    lint { abortOnError = false; checkReleaseBuilds = false }
}

dependencies {
    implementation(project(":airplay"))
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
}
