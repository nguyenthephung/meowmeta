package dev.meowmeta.engine.architecture.violations;

import org.springframework.stub.Component;

public final class FrameworkAwareEngine {

    private final Component component = new Component();

    public Component component() {
        return component;
    }
}
