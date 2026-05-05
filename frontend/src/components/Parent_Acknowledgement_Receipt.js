import { useParams } from "react-router-dom";
import { useEffect, useState, useRef } from "react";
import axios from "axios";
import html2pdf from "html2pdf.js";
import watermarkLogo from "../assets/necg_logo.png";
import i18n from "../i18n";
import { useTranslation } from "react-i18next";
import VoiceAgent from "../VoiceAgent";

const customTranslations = {
    te: {
        CSE: "సిఎస్‌ఇ",
        NReach: "ఎన్ రీచ్",
        HOD: "హెచ్‌ఓడి",
    },
    hi: {
        CSE: "सीएसई",
        NReach: "एनरीच",
        HOD: "एचओडी",
    },
    ta: {
        CSE: "சி.எஸ்.இ",
        NReach: "என் ரீச்",
        HOD: "எச்.ஓ.டி",
    },
};

const Parent_Acknowledgement_Receipt = () => {
    const { smsId } = useParams();
    const [status, setStatus] = useState("Processing acknowledgment...");
    const [smsData, setSmsData] = useState(null);
    const [loading, setLoading] = useState(true);
    const { t } = useTranslation();
    const receiptRef = useRef();
    const currentLang = i18n.language;
    
    const formatDate = (date) => {
        if (!date) return "N/A";

        return new Date(date).toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    };
    useEffect(() => {
        setStatus(t("ackRecorded"));
    }, [i18n.language]);
    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);
                const [ackRes, recordRes] = await Promise.all([
                    axios.put(`http://localhost:5000/api/sms/ack/${smsId}`),
                    axios.get(`http://localhost:5000/api/sms/record/${smsId}`)
                ]);
                setStatus(t("ackRecorded"));

                if (recordRes.data.success) {
                    const data = recordRes.data.data;
                    setSmsData(data);
                }
                console.log("SMS DATA:", recordRes.data);
                const event = new CustomEvent("smsAcknowledged", { detail: smsId });
                window.dispatchEvent(event);
                } catch (err) {
                console.error("Error in Ack component:", err);
                setStatus(
                    err?.response?.data?.message ||
                    err.message ||
                    "Error processing acknowledgment"
                );
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [smsId]);
    
    const numberToTeluguWords = (num) => {
    const ones = ["", "ఒకటి", "రెండు", "మూడు", "నాలుగు", "ఐదు", "ఆరు", "ఏడు", "ఎనిమిది", "తొమ్మిది"];
    const tens = ["", "", "ఇరవై", "ముప్పై", "నలభై", "యాభై", "అరవై", "డెబ్బై", "ఎనభై", "తొంభై"];

    if (num < 10) return ones[num];
    if (num < 20) return "పది " + ones[num - 10];
    if (num < 100) {
        return tens[Math.floor(num / 10)] + " " + ones[num % 10];
    }

    return num;
};

const transliterationCache = {};

const transliterateToTelugu = async (text) => {
    if (transliterationCache[text]) {
        return transliterationCache[text];
    }

    try {
        const res = await fetch(
            `https://inputtools.google.com/request?text=${encodeURIComponent(text)}&itc=te-t-i0-und&num=1`
        );

        const data = await res.json();

        if (data[0] === "SUCCESS") {
            const result = data[1][0][1][0];
            transliterationCache[text] = result;
            return result;
        }

        return text; // fallback
    } catch (err) {
        console.error("Transliteration error:", err);
        return text;
    }
};

const formatRollTelugu = (roll) => {
    return roll
        .split("")
        .map(ch => {
            if (!isNaN(ch)) return numberToTeluguWords(Number(ch));
            return ch.toLowerCase(); // soften pronunciation
        })
        .join(" ");
};


const buildMessageSpeech = async (smsData, lang) => {
    if (!smsData) return "";

    if (lang === "te") {
        const rawName = smsData.name;

        const nameTelugu = await transliterateToTelugu(rawName);
        const attendanceTelugu = numberToTeluguWords(Number(smsData.attendance));
        const rollTelugu = formatRollTelugu(smsData.rollNo);
        console.log("Telugu Name:", nameTelugu);
        return `
            ప్రియమైన తల్లిదండ్రులకు...
            మీ వార్డు ${nameTelugu}...
            రోల్ నంబర్ ${rollTelugu}...

            హాజరు ${attendanceTelugu} శాతం మాత్రమే ఉంది...

            దయచేసి అవసరమైన హాజరు కొనసాగించండి.
            `;
    }

    return i18n.t("messageTemplate", {
        name: smsData.name,
        roll: smsData.rollNo,
        attendance: smsData.attendance,
    });
};
const [speechMessage, setSpeechMessage] = useState("");
const cacheRef = useRef({});
useEffect(() => {
    const prepareSpeech = async () => {
        const cacheKey = `${smsData?.id}_${i18n.language}`;

        if (cacheRef.current[cacheKey]) {
            setSpeechMessage(cacheRef.current[cacheKey]);
            return;
        }

        const msg = await buildMessageSpeech(smsData, i18n.language);
        cacheRef.current[cacheKey] = msg;
        setSpeechMessage(msg);
    };

    if (smsData) {
        prepareSpeech();
    }
}, [smsData, i18n.language]);

    const handleDownloadPDF = async () => {
        const element = receiptRef.current;
        const btn = document.querySelector(".no-print");
        if (btn) btn.style.display = "none";
        try {
            const opt = {
                margin: 0.5,
                filename: `acknowledgment_${smsId}.pdf`,
                image: { type: "jpeg", quality: 0.98 },
                html2canvas: { scale: 2 },
                jsPDF: { unit: "in", format: "a4", orientation: "portrait" },
            };
            await html2pdf().set(opt).from(element).save();
        } catch (err) {
            console.error("PDF Error:", err);
        }
        if (btn) btn.style.display = "block"; // ✅ restore
    };

    if (loading) {
        return (
            <div
                style={{
                    minHeight: "100vh",
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    background: "linear-gradient(135deg, #6366F1, #3B82F6)",
                }}
            >
                <div
                    style={{
                        background: "#fff",
                        padding: "2rem",
                        borderRadius: "12px",
                        boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
                        textAlign: "center",
                    }}
                >
                    <h1
                        style={{
                            fontSize: "1.5rem",
                            fontWeight: "bold",
                            color: "#002147",
                        }}
                    >
                        ⏳ {t("loading")}
                    </h1>
                </div>
            </div>
        );
    }
    

    return (
        <div
            style={{
                minHeight: "100vh",
                padding: "10px",
                background: "linear-gradient(135deg, #6366F1, #3B82F6)",
            }}
        >
            <div
                style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    alignItems: "center",
                    gap: "10px",
                    flexWrap: "wrap",
                    marginBottom: "10px",
                }}
            >
                <VoiceAgent message={speechMessage || "Loading..."} />
                <select
                    onChange={(e) => i18n.changeLanguage(e.target.value)}
                    value={i18n.language}
                    style={{
                        padding: "6px 10px",
                        borderRadius: "6px",
                        border: "1px solid #ccc",
                        minWidth: "120px",
                        marginRight: "50px",
                    }}
                >
                    <option value="en">English</option>
                    <option value="hi">हिन्दी</option>
                    <option value="te">తెలుగు</option>
                    <option value="ta">தமிழ்</option>
                </select>
            </div>

            <div
                style={{
                    maxWidth: "800px",
                    margin: "0 auto",
                    background: "#fff",
                    padding: "1rem",
                    borderRadius: "12px",
                    boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
                }}
                ref={receiptRef}
            >
                <div
                    style={{
                        display: "flex",
                        justifyContent: "center",
                        alignItems: "center",
                        fontSize: "1.6rem",
                        fontWeight: "bold",
                        marginBottom: "1rem",
                        textAlign: "center",
                        background: "#f9f9f9",
                        padding: "10px",
                    }}
                >
                    <img
                        src={watermarkLogo}
                        alt="Logo"
                        style={{ height: "40px", width: "40px", marginRight: "10px" }}
                    />
                    {t("collegeName")}
                </div>

                <h1
                    style={{
                        fontSize: "1.4rem",
                        fontWeight: "bold",
                        color:
                            status.includes("Error") || status.includes("❌")
                                ? "#DC2626"
                                : "#16A34A",
                        marginBottom: "1.5rem",
                        textAlign: "center",
                    }}
                >
                    {status}
                </h1>

                {smsData && (
                    <div
                        style={{
                            marginTop: "1.5rem",
                            border: "1px solid #E5E7EB",
                            borderRadius: "8px",
                            padding: "1.4rem",
                        }}
                    >
                        <h2
                            style={{
                                fontSize: "1.5rem",
                                fontWeight: "bold",
                                color: "#1F2937",
                                marginBottom: "1rem",
                            }}
                        >
                            {t("smsDetails")}
                        </h2>

                        <div
                            style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
                                gap: "1rem",
                            }}
                        >
                            <div>
                                <strong>{t("name")}:</strong> {smsData.name}
                            </div>
                            <div>
                                <strong>{t("rollNumber")}:</strong> {smsData.rollNo}
                            </div>
                            <div>
                                <strong>{t("year")}:</strong> {t(smsData.year)}
                            </div>
                            <div>
                                <strong>{t("section")}:</strong> {t(smsData.section)}
                            </div>
                            <div>
                                <strong>{t("phoneNumber")}:</strong>{" "}
                                {smsData.phoneNumber?.startsWith("+91")
                                    ? `+91 ${smsData.phoneNumber.slice(3)}`
                                    : smsData.phoneNumber}
                            </div>
                            <div>
                                <strong>{t("attendance")}:</strong> {smsData.attendance}%
                            </div>
                            <div>
                                <strong>{t("status")}:</strong>
                                <span
                                    style={{
                                        color: smsData.status === "sent" ? "#16A34A" : "#DC2626",
                                        fontWeight: "600",
                                        marginLeft: "0.5rem",
                                    }}
                                >
                                    {smsData.status === "sent" ? t("statusSent") : t("statusPending")}
                                </span>
                            </div>
                            <div>
                                <strong>{t("acknowledged")}:</strong>{" "}
                                {smsData.seen ? "✅ " + t("yes") : "❌ " + t("no")}
                            </div>
                            <div>
                                <strong>{t("sentDate")}:</strong>{" "}
                                {new Date(smsData.createdAt).toLocaleString()}
                            </div>
                        </div>

                        {smsData.fromDate && smsData.toDate && (
                            <div
                                style={{
                                    marginTop: "1rem",
                                    padding: "1rem",
                                    background: "#F3F4F6",
                                    borderRadius: "6px",
                                }}
                            >
                                <strong>{t("attendancePeriod")}:</strong>{" "}
                                {formatDate(smsData.fromDate)} {t("to")} {formatDate(smsData.toDate)}
                            </div>
                        )}

                        <div
                            style={{
                                marginTop: "1.5rem",
                                padding: "1rem",
                                background: "#F0F9FF",
                                borderRadius: "6px",
                            }}
                        >
                            <strong>{t("messageSent")}:</strong>
                            <p
                                style={{
                                    marginTop: "0.5rem",
                                    color: "#374151",
                                    lineHeight: "1.5",
                                    whiteSpace: "pre-wrap",
                                }}
                            >
                                {t("messageTemplate", {
                                    name: smsData.name,
                                    roll: smsData.rollNo,
                                    attendance: smsData.attendance,
                                })}
                            </p>
                        </div>

                    </div>
                )}

                {smsData && (
                    <div style={{ textAlign: "center", marginTop: "20px" }}>
                        <button
                            onClick={handleDownloadPDF}
                            style={{
                                background: "#002147",
                                color: "#fff",
                                padding: "0.75rem 1.5rem",
                                border: "none",
                                borderRadius: "8px",
                                cursor: "pointer",
                                fontSize: "1rem",
                                fontWeight: "600",
                                boxShadow: "0 4px 10px rgba(0,0,0,0.1)",
                                transition: "background 0.3s",
                            }}
                            onMouseOver={(e) => (e.currentTarget.style.background = "#2563EB")}
                            onMouseOut={(e) => (e.currentTarget.style.background = "#3B82F6")}
                            className = "no-print"
                        >
                            📥 {t("downloadAckReceipt")}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Parent_Acknowledgement_Receipt;
