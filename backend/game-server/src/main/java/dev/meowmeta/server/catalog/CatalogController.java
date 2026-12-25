package dev.meowmeta.server.catalog;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
@RestController
class CatalogController {
    private final GameCatalog catalog;
    CatalogController(GameCatalog catalog) {
        this.catalog = catalog;
    }
    @GetMapping("/api/catalog")
    CatalogDocument catalog() {
        return catalog.document();
    }
}
