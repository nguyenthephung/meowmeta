plugins {
    alias(libs.plugins.spring.boot)
}

dependencies {
    implementation(platform(libs.spring.boot.dependencies))
    implementation(project(":battle-engine"))
    implementation(libs.spring.boot.starter.webmvc)
    implementation(libs.spring.boot.starter.actuator)
    implementation(libs.spring.boot.starter.kafka)
    implementation(libs.micrometer.registry.prometheus)

    testImplementation(platform(libs.spring.boot.dependencies))
    testImplementation(libs.spring.boot.starter.test)
    testImplementation(libs.spring.boot.testcontainers)
    testImplementation(libs.testcontainers.junit.jupiter)
    testImplementation(libs.testcontainers.kafka)
    testRuntimeOnly(libs.junit.platform.launcher)
}

tasks.test {
    inputs.dir(rootDir.resolveSibling("catalog")).withPropertyName("catalog").withPathSensitivity(PathSensitivity.RELATIVE)
    inputs.dir(rootDir.resolveSibling("docs/events")).withPropertyName("eventFixtures").withPathSensitivity(PathSensitivity.RELATIVE)
}
