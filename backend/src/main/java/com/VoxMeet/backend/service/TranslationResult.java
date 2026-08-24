package com.VoxMeet.backend.service;

// Simple holder for the three pieces of data produced by one translation
// pipeline run. Kept as a plain POJO (not an entity) because this is
// transient, per-request data — nothing here is saved to the database.
public class TranslationResult {

    private final String originalText;      // what the speaker actually said (from STT)
    private final String translatedText;     // same meaning, in the listener's language
    private final String translatedAudioBase64; // synthesized speech of the translated text

    public TranslationResult(String originalText, String translatedText, String translatedAudioBase64) {
        this.originalText = originalText;
        this.translatedText = translatedText;
        this.translatedAudioBase64 = translatedAudioBase64;
    }

    public String getOriginalText() {
        return originalText;
    }

    public String getTranslatedText() {
        return translatedText;
    }

    public String getTranslatedAudioBase64() {
        return translatedAudioBase64;
    }
}
