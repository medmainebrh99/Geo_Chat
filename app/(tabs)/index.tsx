import React, { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

type Msg = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

const BASE_URL = process.env.EXPO_PUBLIC_GROQ_BASE_URL ?? "https://api.groq.com/openai/v1";
const GROQ_URL = `${BASE_URL}/chat/completions`;
const MODEL = process.env.EXPO_PUBLIC_GROQ_MODEL ?? "llama-3.1-8b-instant";
const API_KEY = process.env.EXPO_PUBLIC_GROQ_API_KEY;

export default function Index() {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const [messages, setMessages] = useState<Msg[]>([
    { id: "m0", role: "assistant", content: "Salut. Pose ta question de géographie." },
  ]);

  const listRef = useRef<FlatList<Msg>>(null);
  const canSend = useMemo(() => input.trim().length > 0 && !loading, [input, loading]);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;

    if (!API_KEY) {
      setMessages((prev) => [
        ...prev,
        {
          id: cryptoId(),
          role: "assistant",
          content: "Erreur: EXPO_PUBLIC_GROQ_API_KEY manquante dans .env. Redémarre Expo avec: npx expo start -c",
        },
      ]);
      return;
    }

    const userMsg: Msg = { id: cryptoId(), role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const last = [...messages, userMsg].slice(-12);

      const payload = {
        model: MODEL,
        temperature: 0.3,
        messages: [
          {
            role: "system",
            content:
              "Tu es un assistant éducatif de géographie (niveau collège). Réponses courtes, claires et pédagogiques.",
          },
          ...last.map((m) => ({ role: m.role, content: m.content })),
        ],
      };

      const res = await fetch(GROQ_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const raw = await res.text();

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: cryptoId(),
            role: "assistant",
            content: `Erreur Groq (${res.status}): ${raw || "Réponse vide"}`,
          },
        ]);
        return;
      }

      const data = JSON.parse(raw);
      const reply: string = data?.choices?.[0]?.message?.content ?? "(Pas de réponse)";
      setMessages((prev) => [...prev, { id: cryptoId(), role: "assistant", content: reply }]);
    } catch (e: any) {
      setMessages((prev) => [
        ...prev,
        { id: cryptoId(), role: "assistant", content: `Exception: ${String(e)}` },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 10 : 0}
      >
        <View style={styles.header}>
          <Text style={styles.title}>Geo Chatbot</Text>
          <Text style={styles.subTitle}>Groq • {MODEL}</Text>
        </View>

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={[styles.bubble, item.role === "user" ? styles.user : styles.assistant]}>
              <Text style={styles.bubbleText}>{item.content}</Text>
            </View>
          )}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        />

        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder="Écris ton message..."
            placeholderTextColor="#999"
            multiline
          />
          <TouchableOpacity
            style={[styles.sendBtn, !canSend && styles.sendBtnDisabled]}
            onPress={send}
            disabled={!canSend}
          >
            {loading ? <ActivityIndicator /> : <Text style={styles.sendText}>Send</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function cryptoId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#0b0b0b" },
  container: { flex: 1 },
  header: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#222",
  },
  title: { color: "#fff", fontSize: 18, fontWeight: "700" },
  subTitle: { color: "#aaa", marginTop: 2, fontSize: 12 },
  list: { padding: 12, gap: 10 },
  bubble: { padding: 10, borderRadius: 12, maxWidth: "85%" },
  user: { alignSelf: "flex-end", backgroundColor: "#1f3b78" },
  assistant: { alignSelf: "flex-start", backgroundColor: "#222" },
  bubbleText: { color: "#fff", fontSize: 15, lineHeight: 20 },
  inputRow: {
    flexDirection: "row",
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: "#222",
    gap: 10,
    backgroundColor: "#0b0b0b",
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: "#151515",
    color: "#fff",
  },
  sendBtn: {
    width: 80,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: "#2c7",
  },
  sendBtnDisabled: { opacity: 0.5 },
  sendText: { color: "#000", fontWeight: "700" },
});
