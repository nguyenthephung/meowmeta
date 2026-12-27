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
    inputs.dir(rootDir.resolveSibling("catalog")).withPropertyName("catalog").withPathSensitivity(PathSensitivity.RELATIVE)
    inputs.file(rootDir.resolveSibling("docs/API_CONTRACT.yaml")).withPropertyName("apiContract").withPathSensitivity(PathSensitivity.RELATIVE)
    val balanceReportDir = layout.buildDirectory.dir("reports/balance")
    systemProperty("meowmeta.balanceReportDir", balanceReportDir.get().asFile.absolutePath)
    outputs.dir(balanceReportDir).withPropertyName("balanceReport")
}
