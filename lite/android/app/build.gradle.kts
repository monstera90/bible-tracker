plugins {
    id("com.android.application")
}

val ltKeystoreFile: String? = System.getenv("KEYSTORE_FILE")

android {
    namespace = "com.app.lifetracker.lite"
    compileSdk = 36

    defaultConfig {
        // свой идентификатор: ставится рядом с основным приложением
        applicationId = "com.app.lifetracker.lite"
        minSdk = 21
        targetSdk = 36
        versionCode = (project.findProperty("versionCode") as String?)?.toIntOrNull() ?: 1
        versionName = (project.findProperty("versionName") as String?) ?: "0.0.0"
    }

    signingConfigs {
        if (ltKeystoreFile != null) {
            create("release") {
                storeFile = file(ltKeystoreFile)
                storePassword = System.getenv("KEYSTORE_PASSWORD")
                keyAlias = System.getenv("KEY_ALIAS")
                keyPassword = System.getenv("KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        getByName("release") {
            isMinifyEnabled = false
            if (ltKeystoreFile != null) signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    lint {
        checkReleaseBuilds = false
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.core:core-ktx:1.17.0")
    implementation("androidx.activity:activity-ktx:1.11.0")
}
