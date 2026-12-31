rootProject.name = "meowmeta-backend"

dependencyResolutionManagement {
    repositoriesMode = RepositoriesMode.FAIL_ON_PROJECT_REPOS
    repositories {
        mavenCentral()
    }
}

include("battle-engine", "game-server", "meta-analytics")
