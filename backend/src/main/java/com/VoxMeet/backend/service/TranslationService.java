package com.VoxMeet.backend.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;

// This is the ONLY class in the whole app that talks to Sarvam AI. Every
// other part of the system (the WebSocket handler) just calls
// translateAudioChunk() and gets a finished result back — it never needs
// to know these are three separate HTTP calls under the hood. This
// isolation means if Sarvam ever changes their API, only this one file
// needs to change.
//
// NOTE ON FIELD NAMES: Sarvam's exact JSON response field names can change
// between API versions. The parsing below tries the field names documented
// at the time this was written. If a response fails to parse, print
// `rawResponseBody` (left in as a comment below) to see the actual JSON
// shape and adjust the `.path("...")` calls accordingly — this is a normal
// part of integrating with any third-party API, not a bug in your design.
@Service
public class TranslationService {

    private static final String BASE_URL = "https://api.sarvam.ai";

    @Value("${sarvam.api.key}")
    private String apiKey;

    // IMPORTANT: RestTemplate has NO timeout by default — a slow or
    // unresponsive third-party API can hang the calling thread forever.
    // This is almost certainly why the WebSocket call appeared "stuck":
    // there was nothing to time it out. 15s connect / 30s read is
    // generous for STT+Translate+TTS combined while still failing loudly
    // instead of hanging silently.
    private final RestTemplate restTemplate = buildRestTemplate();
    private final ObjectMapper objectMapper = new ObjectMapper();

    private static RestTemplate buildRestTemplate() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(15_000);
        factory.setReadTimeout(30_000);
        return new RestTemplate(factory);
    }

    // --- The full pipeline: audio in one language -> audio in another ---
    public TranslationResult translateAudioChunk(byte[] audioBytes, String sourceLanguageCode, String targetLanguageCode) {
        System.out.println("[TranslationService] Step 1: calling Speech-to-Text...");
        String originalText = speechToText(audioBytes, sourceLanguageCode);
        System.out.println("[TranslationService] Step 1 done. originalText = " + originalText);

        if (originalText == null || originalText.isBlank()) {
            // Nothing was said in this chunk (silence) — nothing to translate.
            return new TranslationResult("", "", null);
        }

        System.out.println("[TranslationService] Step 2: calling Translate...");
        String translatedText = translateText(originalText, sourceLanguageCode, targetLanguageCode);
        System.out.println("[TranslationService] Step 2 done. translatedText = " + translatedText);

        System.out.println("[TranslationService] Step 3: calling Text-to-Speech...");
        String translatedAudioBase64 = textToSpeech(translatedText, targetLanguageCode);
        System.out.println("[TranslationService] Step 3 done. Audio length (base64 chars) = "
                + (translatedAudioBase64 != null ? translatedAudioBase64.length() : 0));

        return new TranslationResult(originalText, translatedText, translatedAudioBase64);
    }

    // --- Step 1: Speech-to-Text (Saaras model) ---
    // Sends the raw audio bytes as a WAV file in a multipart/form-data request.
    private String speechToText(byte[] audioBytes, String languageCode) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.MULTIPART_FORM_DATA);
        headers.set("api-subscription-key", apiKey);

        // ByteArrayResource with a filename is how Spring's RestTemplate
        // sends in-memory bytes as a named file in a multipart request
        // (there's no real file on disk — audio came straight from the
        // browser via the WebSocket).
        ByteArrayResource audioResource = new ByteArrayResource(audioBytes) {
            @Override
            public String getFilename() {
                return "chunk.wav";
            }
        };

        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("file", audioResource);
        body.add("model", "saaras:v3");
        body.add("language_code", languageCode);
        body.add("mode", "transcribe"); // we want text in the ORIGINAL language, not English

        HttpEntity<MultiValueMap<String, Object>> request = new HttpEntity<>(body, headers);

        ResponseEntity<String> response = restTemplate.postForEntity(
                BASE_URL + "/speech-to-text", request, String.class);

        return extractField(response.getBody(), "transcript");
    }

    // --- Step 2: Text Translation (Mayura model) ---
    private String translateText(String text, String sourceLanguageCode, String targetLanguageCode) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("api-subscription-key", apiKey);

        Map<String, Object> body = Map.of(
                "input", text,
                "source_language_code", sourceLanguageCode,
                "target_language_code", targetLanguageCode,
                "model", "mayura:v1"
        );

        HttpEntity<Map<String, Object>> request = new HttpEntity<>(body, headers);

        ResponseEntity<String> response = restTemplate.postForEntity(
                BASE_URL + "/translate", request, String.class);

        // Sarvam's translate response has used field names like
        // "translated_text" in their documented examples — falling back
        // to a couple of alternates in case the exact key differs by
        // API version, rather than crashing outright.
        String result = extractField(response.getBody(), "translated_text");
        if (result == null) result = extractField(response.getBody(), "output");
        return result;
    }

    // --- Step 3: Text-to-Speech (Bulbul model) ---
    // Returns the FIRST audio clip as a base64-encoded WAV string —
    // exactly what the frontend needs to play via an <audio> element or
    // the Web Audio API, no server-side decoding required.
    private String textToSpeech(String text, String targetLanguageCode) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("api-subscription-key", apiKey);

        Map<String, Object> body = Map.of(
                "inputs", List.of(text),
                "target_language_code", targetLanguageCode,
                "model", "bulbul:v3"
        );

        HttpEntity<Map<String, Object>> request = new HttpEntity<>(body, headers);

        ResponseEntity<String> response = restTemplate.postForEntity(
                BASE_URL + "/text-to-speech", request, String.class);

        try {
            JsonNode root = objectMapper.readTree(response.getBody());
            JsonNode audios = root.path("audios");
            if (audios.isArray() && audios.size() > 0) {
                return audios.get(0).asText();
            }
        } catch (Exception e) {
            throw new RuntimeException("Failed to parse Sarvam TTS response: " + response.getBody(), e);
        }

        throw new RuntimeException("Sarvam TTS response had no audio: " + response.getBody());
    }

    // --- Small helper: pull one field out of a raw JSON response string,
    //     without needing a dedicated DTO class for every Sarvam endpoint. ---
    private String extractField(String rawJson, String fieldName) {
        try {
            JsonNode root = objectMapper.readTree(rawJson);
            JsonNode field = root.path(fieldName);
            return field.isMissingNode() ? null : field.asText();
        } catch (Exception e) {
            throw new RuntimeException("Failed to parse Sarvam response: " + rawJson, e);
        }
    }
}
