package com.macromate.photos;

import java.nio.file.Path;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** The folder with the files we keep; the photos are in {@code photos/}. */
@ConfigurationProperties("storage")
record StorageProperties(Path path) {}
