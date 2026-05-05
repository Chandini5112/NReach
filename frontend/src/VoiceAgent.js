import React, { useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Volume2, Square, Loader } from "lucide-react";
import { speechLangMap } from "./i18n";

const BROWSER_SUPPORTED = ["en"];

const GTTS_LANG_MAP = {
    te: "te",
    hi: "hi",
    ta: "ta",
};

const VoiceAgent = ({ message }) => {
    const { i18n } = useTranslation();
    const [state, setState] = useState("idle");
    const utteranceRef = useRef(null);
    const audioRef = useRef(null);

    const stopAll = () => {
        window.speechSynthesis.cancel();
        utteranceRef.current = null;
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.src = "";
            audioRef.current = null;
        }
        setState("idle");
    };

    const handleClick = () => {
        if (state !== "idle") {
            stopAll();
            return;
        }
        if (!message) return;

        const lang = i18n.language;

        if (BROWSER_SUPPORTED.includes(lang)) {
            const voices = window.speechSynthesis.getVoices();
            if (voices.length === 0) {
                setState("loading");
                window.speechSynthesis.onvoiceschanged = () => speakBrowser(lang);
                return;
            }
            speakBrowser(lang);
        } else {
            speakViaProxy(lang);
        }
    };

    const speakBrowser = (lang) => {
        const bcp47 = speechLangMap[lang] || "en-IN";
        const u = new SpeechSynthesisUtterance(message);
        u.lang = bcp47;

        const allVoices = window.speechSynthesis.getVoices();
        const match =
            allVoices.find(v => v.lang === bcp47) ||
            allVoices.find(v => v.lang.startsWith(lang)) ||
            null;
        if (match) u.voice = match;

        u.rate = 0.92;
        u.pitch = 1.0;
        u.onstart = () => setState("playing");
        u.onend   = () => setState("idle");
        u.onerror = () => setState("idle");

        utteranceRef.current = u;
        setState("playing");
        window.speechSynthesis.speak(u);
    };


    const splitText = (text, maxLen = 250) => {  
        if (text.length <= maxLen) return [text];
        
        const chunks = [];
        
        const sentences = text.split(/(?<=[.!?।॥])\s+/);
        let current = "";

        for (const s of sentences) {
            if (s.length > maxLen) {
                // Single sentence too long — split on comma as last resort
                if (current) { chunks.push(current.trim()); current = ""; }
                const parts = s.split(/(?<=,)\s+/);
                let sub = "";
                for (const p of parts) {
                    if ((sub + p).length > maxLen) {
                        if (sub) chunks.push(sub.trim());
                        sub = p;
                    } else {
                        sub += (sub ? " " : "") + p;
                    }
                }
                if (sub) chunks.push(sub.trim());
            } else if ((current + " " + s).length > maxLen) {
                if (current) chunks.push(current.trim());
                current = s;
            } else {
                current += (current ? " " : "") + s;
            }
        }
        if (current) chunks.push(current.trim());
        return chunks.length ? chunks : [text];
    };

    const speakViaProxy = async (lang) => {
        const gttsLang = GTTS_LANG_MAP[lang] || lang;
        const chunks = splitText(message);
        setState("playing");

        for (let i = 0; i < chunks.length; i++) {
            if (audioRef.current === null && i > 0) break;

            const url = `http://localhost:5000/tts-proxy?lang=${gttsLang}&text=${encodeURIComponent(chunks[i])}`;

            await new Promise((resolve) => {
                const audio = new Audio();
                audioRef.current = audio;

                // Increase playback speed (1.0 = normal, 1.25 = faster)
                audio.playbackRate = 1.25;

                audio.oncanplaythrough = () => {
                    audio.playbackRate = 1.25; // set again after load
                    audio.play().catch(resolve);
                };
                audio.onended  = () => { audioRef.current = null; resolve(); };
                audio.onerror  = (e) => {
                    console.error("Audio error on chunk:", chunks[i], e);
                    audioRef.current = null;
                    resolve();
                };

                audio.src = url;
                audio.load();
            });
        }

        setState("idle");
    };

    const bgColor =
        state === "playing" ? "#27ba74" :
        state === "loading" ? "#f59e0b" : "#ff5945";

    const Icon =
        state === "loading" ? Loader :
        state === "playing" ? Square : Volume2;

    return (
        <button
            onClick={handleClick}
            title={
                state === "playing" ? "Stop" :
                state === "loading" ? "Loading voices..." : "Read message aloud"
            }
            style={{
                position: "fixed",
                top: "5px",
                right: "10px",
                width: "40px",
                height: "40px",
                background: bgColor,
                color: "#fff",
                borderRadius: "50%",
                border: "none",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 4px 10px rgba(0,0,0,0.2)",
                transition: "background 0.2s",
            }}
        >
            <Icon size={22} style={state === "loading" ? { animation: "spin 1s linear infinite" } : {}} />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </button>
    );
};

export default VoiceAgent;