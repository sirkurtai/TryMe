// The AirPlay receiver of github.com/jqssun/android-airplay-server (GPLv3), fetched and adapted by airplay/fetch.py
plugins { id("com.android.library") }

kotlin { jvmToolchain(21) }

android {
    namespace = "io.github.jqssun.airplay"
    compileSdk { version = release(37) { minorApiLevel = 0 } }
    ndkVersion = "27.0.12077973"
    defaultConfig {
        minSdk = 24
        consumerProguardFiles("upstream/app/proguard-rules.pro")
        externalNativeBuild { cmake {
            arguments += "-DANDROID_STL=c++_shared"
            arguments += "-DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON"
        } }
    }
    buildTypes {
        getByName("debug") { ndk { abiFilters += "x86_64" } }
        getByName("release") { ndk { abiFilters += setOf("armeabi-v7a", "arm64-v8a") } }
    }
    sourceSets { getByName("main") {
        kotlin.directories += "upstream/app/src/main/kotlin"
    } }
    externalNativeBuild { cmake { path = file("upstream/app/src/main/cpp/CMakeLists.txt") } }
    buildFeatures { prefab = true }
    lint { abortOnError = false; checkReleaseBuilds = false }
}

dependencies {
    val media3 = "1.11.1"
    implementation("androidx.core:core-ktx:1.16.0")
    api("androidx.lifecycle:lifecycle-service:2.9.4")
    implementation("androidx.media:media:1.7.0")
    implementation("androidx.media3:media3-exoplayer:$media3")
    implementation("androidx.media3:media3-exoplayer-hls:$media3")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    implementation("com.google.oboe:oboe:1.9.3")
}
