plugins {
    `java-library`
}

dependencies {
    implementation(libs.jackson.databind)
    testImplementation(platform(libs.junit.bom))
    testImplementation(libs.junit.jupiter)
    testImplementation(libs.assertj.core)
    testImplementation(libs.archunit)
    testImplementation(libs.jqwik)
    testImplementation(libs.jackson.dataformat.yaml)
    testRuntimeOnly(libs.junit.platform.launcher)
}

tasks.test {
    systemProperty("meowmeta.backendRoot", rootDir.absolutePath)
}
